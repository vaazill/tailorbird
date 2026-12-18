import { FormEvent, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { db, img, inr, SELECT, Product, Variant } from './lib'
import { AdminOrders } from './AdminOrders'

export function Login() {
  const go = useNavigate()
  const [msg, setMsg] = useState('')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const { error } = await db.auth.signInWithPassword({ email: String(f.get('email')), password: String(f.get('password')) })
    if (error) return setMsg(error.message)
    const { data } = await db.rpc('is_admin')
    if (!data) { await db.auth.signOut(); return setMsg('This account does not have admin access.') }
    go('/admin/dashboard')
  }
  return <form onSubmit={submit} className="max-w-sm mx-auto px-6 py-24 space-y-5">
    <h1 className="font-display text-3xl">TAILORBIRD admin</h1>
    <input name="email" type="email" placeholder="Email" required />
    <input name="password" type="password" placeholder="Password" required />
    <button className="btn w-full">Sign in</button><p role="alert">{msg}</p>
  </form>
}

type Pic = { url: string; path?: string; file?: File }
export function Dashboard() {
  const go = useNavigate()
  const [ok, setOk] = useState(false)
  const [items, setItems] = useState<Product[]>([])
  const [cats, setCats] = useState<{ id: string; name: string; image_path?: string | null; position?: number; active?: boolean }[]>([])
  const [edit, setEdit] = useState<Product | 'new' | null>(null)
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<'products' | 'orders' | 'categories' | 'collections' | 'store'>('products')
  const load = () => db.from('products').select(SELECT).order('created_at', { ascending: false }).then(r => setItems((r.data ?? []) as unknown as Product[]))
  useEffect(() => {
    db.rpc('is_admin').then(({ data }) => {
      if (!data) return go('/admin/login')
      setOk(true); load()
      db.from('categories').select('id,name,image_path,position,active').order('position').then(r => setCats(r.data ?? []))
    })
  }, [])
  async function toggle(p: Product) {
    const { error } = await db.from('products').update({ status: p.status === 'draft' ? 'published' : 'draft' }).eq('id', p.id)
    if (error) alert(error.message); load()
  }
  async function remove(p: Product) {
    if (!confirm(`Delete ${p.name}?`)) return
    const { error } = await db.from('products').delete().eq('id', p.id)
    if (error) alert(error.message)
    else if (p.product_images.length) await db.storage.from('products').remove(p.product_images.map(i => i.path))
    load()
  }
  if (!ok) return <p className="p-10">Checking access…</p>
  if (edit) return <Editor p={edit === 'new' ? null : edit} cats={cats} done={() => { setEdit(null); load() }} />
  const nav = <p className="flex flex-wrap gap-6 underline"><button onClick={() => setTab('products')}>Products</button><button onClick={() => setTab('categories')}>Categories</button><button onClick={() => setTab('collections')}>Collections</button><button onClick={() => setTab('orders')}>Orders</button><button onClick={() => setTab('store')}>Store settings</button></p>
  if (tab === 'categories') return <main className="max-w-4xl mx-auto p-5 space-y-6"><div className="flex justify-between"><h1 className="font-display text-3xl">Categories</h1><button onClick={async () => { await db.auth.signOut(); go('/admin/login') }}>Sign out</button></div>{nav}<CategoryManager onChanged={() => db.from('categories').select('id,name,image_path,position,active').order('position').then(r => setCats(r.data ?? []))} /></main>
  if (tab === 'collections') return <main className="max-w-4xl mx-auto p-5 space-y-6"><div className="flex justify-between"><h1 className="font-display text-3xl">Collections</h1><button onClick={async () => { await db.auth.signOut(); go('/admin/login') }}>Sign out</button></div>{nav}<CollectionManager products={items} /></main>
  if (tab === 'store') return <main className="max-w-4xl mx-auto p-5 space-y-6"><div className="flex justify-between"><h1 className="font-display text-3xl">Store settings</h1><button onClick={async () => { await db.auth.signOut(); go('/admin/login') }}>Sign out</button></div>{nav}<StoreSettings cats={cats} /></main>
  if (tab === 'orders') return <main className="max-w-4xl mx-auto p-5 space-y-6"><div className="flex justify-between"><h1 className="font-display text-3xl">Orders</h1><button onClick={async () => { await db.auth.signOut(); go('/admin/login') }}>Sign out</button></div>{nav}<AdminOrders /></main>
  const low = items.filter(p => p.product_variants.some(v => v.stock <= 3))
  return <main className="max-w-4xl mx-auto p-5 space-y-6">
    <div className="flex justify-between"><h1 className="font-display text-3xl">Products</h1>
      <button onClick={async () => { await db.auth.signOut(); go('/admin/login') }}>Sign out</button></div>
    {nav}
    <p>{items.length} products, {low.length} with low stock (3 or fewer in a size)</p>
    <button className="btn" onClick={() => setEdit('new')}>Add product</button>
    <input placeholder="Search name or SKU" value={q} onChange={e => setQ(e.target.value)} />
    {!items.length && <p>No products yet. Add your first one.</p>}
    {items.filter(p => `${p.name} ${p.sku}`.toLowerCase().includes(q.toLowerCase())).map(p => <div key={p.id} className="border-b border-black/10 pb-4">
      <p>{p.name} ({p.sku}) {inr(p.sale_price ?? p.price)}</p>
      <p className="text-sm">{p.status}, {p.product_variants.reduce((s, v) => s + v.stock, 0)} in stock</p>
      <div className="flex gap-6 underline mt-2"><button onClick={() => setEdit(p)}>Edit</button>
        <button onClick={() => toggle(p)}>{p.status === 'draft' ? 'Publish' : 'Unpublish'}</button>
        <button onClick={() => remove(p)}>Delete</button></div>
    </div>)}
  </main>
}

type HomeSectionKey = 'hero' | 'categories' | 'featured' | 'new_arrivals' | 'best_sellers' | 'editorial' | 'instagram'
type HomeSection = { active: boolean; heading: string; text: string; button: string; link: string; image_path: string | null }
type HomeConfig = Record<HomeSectionKey, HomeSection>
const HOME_DEFAULTS: HomeConfig = {
  hero: { active: true, heading: 'Cut with intention.', text: '', button: 'Shop now', link: '/?v=new', image_path: null },
  categories: { active: true, heading: 'Shop by category', text: '', button: '', link: '', image_path: null },
  featured: { active: true, heading: 'Featured collections', text: 'Discover the edit.', button: 'Explore', link: '/?v=clothing', image_path: null },
  new_arrivals: { active: true, heading: 'New arrivals', text: 'The latest pieces from Tailorbird.', button: 'Shop new arrivals', link: '/?v=new', image_path: null },
  best_sellers: { active: false, heading: 'Best sellers', text: '', button: 'Shop now', link: '/?v=clothing', image_path: null },
  editorial: { active: false, heading: 'The Tailorbird edit', text: 'A considered approach to everyday dressing.', button: 'Discover more', link: '/?v=clothing', image_path: null },
  instagram: { active: false, heading: 'Follow Tailorbird', text: 'See what we are wearing.', button: 'Visit Instagram', link: 'https://instagram.com/', image_path: null }
}
const HOME_LABELS: Record<HomeSectionKey, string> = { hero: 'Hero banner', categories: 'Shop by categories', featured: 'Featured collections', new_arrivals: 'New arrivals', best_sellers: 'Best sellers', editorial: 'Editorial / style', instagram: 'Social / Instagram' }
function StoreSettings({ cats }: { cats: { id: string; name: string }[] }) {
  const [banner, setBanner] = useState<{ image_path: string | null; active: boolean } | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [home, setHome] = useState<HomeConfig>(HOME_DEFAULTS)
  const [homeFiles, setHomeFiles] = useState<Partial<Record<HomeSectionKey, File>>>({})
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    db.from('store_settings').select('sale_banner_path,sale_banner_active,homepage_sections').eq('id', 1).maybeSingle().then(({ data, error }) => {
      if (error) setMsg(error.message)
      setBanner(data ? { image_path: data.sale_banner_path, active: data.sale_banner_active } : { image_path: null, active: false })
      if (data?.homepage_sections) setHome({ ...HOME_DEFAULTS, ...data.homepage_sections })
    })
  }, [])
  async function saveBanner() {
    setBusy(true); setMsg('')
    try {
      let path = banner?.image_path ?? null
      if (file) {
        const ext = file.name.split('.').pop() || 'jpg'
        const next = `sale/${crypto.randomUUID()}.${ext}`
        const { error } = await db.storage.from('store-banners').upload(next, file, { contentType: file.type })
        if (error) throw error
        path = next
      }
      const { error } = await db.from('store_settings').upsert({ id: 1, sale_banner_path: path, sale_banner_active: banner?.active ?? false })
      if (error) throw error
      if (file && banner?.image_path) await db.storage.from('store-banners').remove([banner.image_path])
      setBanner({ image_path: path, active: banner?.active ?? false }); setFile(null); setMsg('Sale banner saved.')
    } catch (e) { setMsg((e as Error).message) } finally { setBusy(false) }
  }
  function updateHome(key: HomeSectionKey, patch: Partial<HomeSection>) { setHome(current => ({ ...current, [key]: { ...current[key], ...patch } })) }
  async function saveHome() {
    setBusy(true); setMsg('')
    const uploaded: string[] = []
    try {
      const next = { ...home }
      for (const [key, imageFile] of Object.entries(homeFiles) as [HomeSectionKey, File][]) {
        const ext = imageFile.name.split('.').pop()?.toLowerCase() || 'jpg'
        const path = `homepage/${key}/${crypto.randomUUID()}.${ext}`
        const { error } = await db.storage.from('store-banners').upload(path, imageFile, { contentType: imageFile.type })
        if (error) throw error
        uploaded.push(path); next[key] = { ...next[key], image_path: path }
      }
      const { error } = await db.from('store_settings').upsert({ id: 1, homepage_sections: next })
      if (error) throw error
      setHome(next); setHomeFiles({}); setMsg('Homepage settings saved.')
    } catch (e) {
      if (uploaded.length) await db.storage.from('store-banners').remove(uploaded)
      setMsg((e as Error).message)
    } finally { setBusy(false) }
  }
  return <section className="space-y-10">
    <div className="space-y-3"><h2 className="font-display text-2xl">Sale banner</h2><p className="text-sm opacity-70">Upload an image and choose whether it appears on the homepage.</p>
      {banner?.image_path && <img src={db.storage.from('store-banners').getPublicUrl(banner.image_path).data.publicUrl} className="w-full max-h-64 object-cover" alt="Sale banner" />}
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setFile(e.target.files?.[0] ?? null)} />
      <label className="flex items-center gap-2"><input type="checkbox" checked={banner?.active ?? false} onChange={e => setBanner(b => ({ image_path: b?.image_path ?? null, active: e.target.checked }))} />Show sale banner</label>
      <button className="btn" disabled={busy || !banner} onClick={saveBanner}>{busy ? 'Saving…' : 'Save banner'}</button>
    </div>
    <div className="space-y-4 border-t border-black/10 pt-8"><div><h2 className="font-display text-2xl">Homepage sections</h2><p className="text-sm opacity-70">Edit the fixed sections on the homepage. Turn sections on or off, change text and replace images.</p></div>
      {(Object.keys(HOME_LABELS) as HomeSectionKey[]).map(key => <article key={key} className="border border-black/15 p-4 space-y-3">
        <div className="flex items-center justify-between gap-3"><h3 className="font-medium">{HOME_LABELS[key]}</h3><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={home[key].active} onChange={e => updateHome(key, { active: e.target.checked })}/>Enabled</label></div>
        <input aria-label={`${HOME_LABELS[key]} heading`} placeholder="Heading" value={home[key].heading} onChange={e => updateHome(key, { heading: e.target.value })}/>
        <textarea aria-label={`${HOME_LABELS[key]} text`} rows={2} placeholder="Supporting text (optional)" value={home[key].text} onChange={e => updateHome(key, { text: e.target.value })}/>
        {key !== 'categories' && <><input placeholder="Button label (optional)" value={home[key].button} onChange={e => updateHome(key, { button: e.target.value })}/><input placeholder="Button link (e.g. /?v=new)" value={home[key].link} onChange={e => updateHome(key, { link: e.target.value })}/><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setHomeFiles(current => ({ ...current, [key]: e.target.files?.[0] }))}/>
          {homeFiles[key] ? <p className="text-xs">New image selected: {homeFiles[key]?.name}</p> : home[key].image_path ? <img src={db.storage.from('store-banners').getPublicUrl(home[key].image_path).data.publicUrl} alt="Section preview" className="w-full max-h-48 object-cover"/> : null}</>}
      </article>)}
      <button className="btn" disabled={busy} onClick={saveHome}>{busy ? 'Saving…' : 'Save homepage settings'}</button>
    </div>
    <FilterManager cats={cats} />
    {msg && <p role="status" className="text-sm">{msg}</p>}
  </section>
}

type FilterGroup = { id: string; category_id: string; name: string; position: number; filter_options: { id: string; label: string; position: number }[] }
function FilterManager({ cats }: { cats: { id: string; name: string }[] }) {
  const [groups, setGroups] = useState<FilterGroup[]>([])
  const [categoryId, setCategoryId] = useState(cats[0]?.id ?? '')
  const [groupName, setGroupName] = useState('')
  const [optionDraft, setOptionDraft] = useState<Record<string,string>>({})
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  async function load() {
    const { data, error } = await db.from('category_filter_groups').select('id,category_id,name,position,category_filter_options(id,label,position)').order('position')
    if (error) setMsg(error.message)
    else setGroups((data ?? []).map((g: any) => ({ ...g, filter_options: [...(g.category_filter_options ?? [])].sort((a: any,b: any) => a.position-b.position) })))
  }
  useEffect(() => { load() }, [])
  useEffect(() => { if (!categoryId && cats[0]) setCategoryId(cats[0].id) }, [cats])
  async function addGroup() {
    if (!groupName.trim() || !categoryId) return
    setBusy(true); setMsg('')
    const { error } = await db.from('category_filter_groups').insert({ category_id: categoryId, name: groupName.trim(), position: groups.filter(g => g.category_id === categoryId).length })
    if (error) setMsg(error.message); else { setGroupName(''); await load() }
    setBusy(false)
  }
  async function renameGroup(g: FilterGroup) {
    const name = prompt('Filter group name', g.name)?.trim()
    if (!name || name === g.name) return
    const { error } = await db.from('category_filter_groups').update({ name }).eq('id', g.id)
    if (error) setMsg(error.message); else load()
  }
  async function deleteGroup(g: FilterGroup) {
    if (!confirm(`Delete “${g.name}” and its options?`)) return
    const { error } = await db.from('category_filter_groups').delete().eq('id', g.id)
    if (error) setMsg(error.message); else load()
  }
  async function addOption(g: FilterGroup) {
    const label = (optionDraft[g.id] ?? '').trim(); if (!label) return
    const { error } = await db.from('category_filter_options').insert({ group_id: g.id, label, position: g.filter_options.length })
    if (error) setMsg(error.message); else { setOptionDraft(v => ({ ...v, [g.id]: '' })); load() }
  }
  async function editOption(o: FilterGroup['filter_options'][number]) {
    const label = prompt('Option name', o.label)?.trim()
    if (!label || label === o.label) return
    const { error } = await db.from('category_filter_options').update({ label }).eq('id', o.id)
    if (error) setMsg(error.message); else load()
  }
  async function deleteOption(o: FilterGroup['filter_options'][number]) {
    if (!confirm(`Delete option “${o.label}”?`)) return
    const { error } = await db.from('category_filter_options').delete().eq('id', o.id)
    if (error) setMsg(error.message); else load()
  }
  return <section className="space-y-4"><div><h2 className="font-display text-2xl">Category-specific filters</h2><p className="text-sm opacity-70">Create filter groups and options customers can use when browsing each category.</p></div>
    <select value={categoryId} onChange={e => setCategoryId(e.target.value)}>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
    <div className="flex gap-2"><input placeholder="New filter group (e.g. Design)" value={groupName} onChange={e => setGroupName(e.target.value)} /><button className="btn" disabled={busy || !groupName.trim()} onClick={addGroup}>Add group</button></div>
    {groups.filter(g => g.category_id === categoryId).map(g => <article key={g.id} className="border border-black/15 p-4 space-y-3"><div className="flex flex-wrap justify-between gap-3"><h3 className="font-medium">{g.name}</h3><div className="flex gap-4 text-sm underline"><button onClick={() => renameGroup(g)}>Rename</button><button onClick={() => deleteGroup(g)}>Delete</button></div></div>
      <div className="flex flex-wrap gap-2">{g.filter_options.map(o => <span key={o.id} className="border border-black/20 px-3 py-1 text-sm">{o.label} <button className="ml-2 underline" onClick={() => editOption(o)}>Edit</button> <button className="ml-1 underline" onClick={() => deleteOption(o)}>×</button></span>)}</div>
      <div className="flex gap-2"><input placeholder={`Add ${g.name.toLowerCase()} option`} value={optionDraft[g.id] ?? ''} onChange={e => setOptionDraft(v => ({ ...v, [g.id]: e.target.value }))} /><button className="underline" onClick={() => addOption(g)}>Add option</button></div>
    </article>)}
    {!groups.some(g => g.category_id === categoryId) && <p className="text-sm opacity-60">No filters for this category yet.</p>}{msg && <p role="alert" className="text-sm">{msg}</p>}
  </section>
}

type CollectionRow = { id: string; title: string; slug: string; description: string; image_path: string | null; active: boolean; position: number; product_ids?: string[] }
function CollectionManager({ products }: { products: Product[] }) {
  const [rows, setRows] = useState<CollectionRow[]>([])
  const [editing, setEditing] = useState<CollectionRow | null>(null)
  const [title, setTitle] = useState(''); const [description, setDescription] = useState('')
  const [position, setPosition] = useState(0); const [active, setActive] = useState(true)
  const [image, setImage] = useState<File | null>(null); const [selected, setSelected] = useState<string[]>([])
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('')
  async function load() {
    const { data, error } = await db.from('collections').select('id,title,slug,description,image_path,active,position,collection_products(product_id)').order('position').order('title')
    if (error) setMsg(error.message); else setRows((data ?? []).map((r: any) => ({ ...r, product_ids: (r.collection_products ?? []).map((x: any) => x.product_id) })))
  }
  useEffect(() => { load() }, [])
  function reset() { setEditing(null); setTitle(''); setDescription(''); setPosition(rows.length); setActive(true); setImage(null); setSelected([]); setMsg('') }
  function start(c: CollectionRow) { setEditing(c); setTitle(c.title); setDescription(c.description ?? ''); setPosition(c.position); setActive(c.active); setImage(null); setSelected(c.product_ids ?? []); setMsg('') }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!title.trim()) return
    setBusy(true); setMsg(''); let uploaded: string | null = null
    try {
      const id = editing?.id ?? crypto.randomUUID()
      const slug = title.trim().toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      let image_path = editing?.image_path ?? null
      if (image) { const ext = image.name.split('.').pop()?.toLowerCase() || 'jpg'; uploaded = `collections/${id}/${crypto.randomUUID()}.${ext}`; const { error } = await db.storage.from('store-banners').upload(uploaded, image, { contentType: image.type }); if (error) throw error; image_path = uploaded }
      const payload = { title: title.trim(), slug, description: description.trim(), image_path, active, position: Math.max(0, position) }
      const result = editing ? await db.from('collections').update(payload).eq('id', id) : await db.from('collections').insert({ id, ...payload })
      if (result.error) throw result.error
      const { error: clearError } = await db.from('collection_products').delete().eq('collection_id', id); if (clearError) throw clearError
      if (selected.length) { const { error } = await db.from('collection_products').insert(selected.map(product_id => ({ collection_id: id, product_id }))); if (error) throw error }
      if (image && editing?.image_path) await db.storage.from('store-banners').remove([editing.image_path])
      await load(); reset(); setMsg('Collection saved.')
    } catch (e) { if (uploaded) await db.storage.from('store-banners').remove([uploaded]); setMsg((e as Error).message) }
    finally { setBusy(false) }
  }
  async function remove(c: CollectionRow) { if (!confirm(`Delete collection “${c.title}”?`)) return; const { error } = await db.from('collections').delete().eq('id', c.id); if (error) setMsg(error.message); else { if (c.image_path) await db.storage.from('store-banners').remove([c.image_path]); await load() } }
  const publicImage = (path: string | null) => path ? db.storage.from('store-banners').getPublicUrl(path).data.publicUrl : ''
  return <section className="space-y-6"><div className="flex justify-between items-center"><div><h2 className="font-display text-2xl">Manage collections</h2><p className="text-sm opacity-70">Create curated edits and choose which products appear in each one.</p></div><button className="btn" onClick={reset}>Add collection</button></div>
    <form onSubmit={save} className="border border-black/15 p-4 space-y-3"><h3 className="font-medium">{editing ? 'Edit collection' : 'New collection'}</h3>
      <input placeholder="Collection title (e.g. Linen Edit)" value={title} onChange={e => setTitle(e.target.value)} required />
      <textarea placeholder="Short description (optional)" rows={2} value={description} onChange={e => setDescription(e.target.value)} />
      <label className="block text-sm">Cover image<input className="mt-2" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setImage(e.target.files?.[0] ?? null)} /></label>
      {editing?.image_path && !image && <img src={publicImage(editing.image_path)} alt={editing.title} className="w-full max-h-56 object-cover" />}
      <div className="grid grid-cols-2 gap-4"><label className="text-sm">Display order<input type="number" min="0" value={position} onChange={e => setPosition(Number(e.target.value))} /></label><label className="flex items-center gap-2 pt-6"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} />Visible in store</label></div>
      <div><p className="font-medium mb-2">Products in this collection</p><div className="max-h-56 overflow-auto border border-black/10 p-3 space-y-2">{products.filter(p => p.status === 'published').map(p => <label key={p.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selected.includes(p.id)} onChange={e => setSelected(v => e.target.checked ? [...v,p.id] : v.filter(id => id !== p.id))} />{p.name}</label>)}</div></div>
      <div className="flex gap-3"><button className="btn" disabled={busy || !title.trim()}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Create collection'}</button>{editing && <button type="button" className="underline" onClick={reset}>Cancel</button>}</div>{msg && <p role="status" className="text-sm">{msg}</p>}
    </form>
    <div className="space-y-3">{rows.map(c => <article key={c.id} className="flex gap-3 items-center border-b border-black/10 pb-3">{c.image_path ? <img src={publicImage(c.image_path)} className="w-20 h-20 object-cover" alt=""/> : <div className="w-20 h-20 bg-black/5"/>}<div className="flex-1"><p className="font-medium">{c.title}</p><p className="text-xs opacity-60">{c.product_ids?.length ?? 0} products · {c.active ? 'Visible' : 'Hidden'}</p></div><div className="flex gap-3 text-sm underline"><button onClick={() => start(c)}>Edit</button><button onClick={() => remove(c)}>Delete</button></div></article>)}</div>
  </section>
}

type Category = { id: string; name: string; image_path: string | null; position: number; active: boolean }
function CategoryManager({ onChanged }: { onChanged: () => void }) {
  const [rows, setRows] = useState<Category[]>([])
  const [editing, setEditing] = useState<Category | null>(null)
  const [name, setName] = useState('')
  const [position, setPosition] = useState(0)
  const [active, setActive] = useState(true)
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  async function load() {
    const { data, error } = await db.from('categories').select('id,name,image_path,position,active').order('position').order('name')
    if (error) setMsg(error.message); else setRows((data ?? []) as Category[])
  }
  useEffect(() => { load() }, [])
  function reset() { setEditing(null); setName(''); setPosition(rows.length); setActive(true); setFile(null); setMsg('') }
  function start(c: Category) { setEditing(c); setName(c.name); setPosition(c.position ?? 0); setActive(c.active ?? true); setFile(null); setMsg('') }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg('')
    let uploaded: string | null = null
    try {
      const id = editing?.id ?? crypto.randomUUID()
      let image_path = editing?.image_path ?? null
      if (file) {
        const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
        uploaded = `${id}/${crypto.randomUUID()}.${ext}`
        const { error } = await db.storage.from('categories').upload(uploaded, file, { upsert: false, contentType: file.type })
        if (error) throw error
        image_path = uploaded
      }
      const payload = { name: name.trim(), position: Math.max(0, position), active, image_path }
      const result = editing ? await db.from('categories').update(payload).eq('id', id) : await db.from('categories').insert({ id, ...payload })
      if (result.error) throw result.error
      if (file && editing?.image_path) await db.storage.from('categories').remove([editing.image_path])
      await load(); onChanged(); reset()
    } catch (err) {
      if (uploaded) await db.storage.from('categories').remove([uploaded])
      setMsg((err as Error).message)
    } finally { setBusy(false) }
  }
  async function toggle(c: Category) {
    const { error } = await db.from('categories').update({ active: !c.active }).eq('id', c.id)
    if (error) setMsg(error.message); else { await load(); onChanged() }
  }
  async function remove(c: Category) {
    if (!confirm(`Delete category “${c.name}”? Products assigned to it will prevent deletion.`)) return
    const { error } = await db.from('categories').delete().eq('id', c.id)
    if (error) setMsg(error.message)
    else { if (c.image_path) await db.storage.from('categories').remove([c.image_path]); await load(); onChanged() }
  }
  const imageUrl = (path: string | null) => path ? db.storage.from('categories').getPublicUrl(path).data.publicUrl : ''
  return <section className="space-y-6">
    <div className="flex items-center justify-between"><div><h2 className="font-display text-2xl">Manage categories</h2><p className="text-sm opacity-70">Create and organise the categories shown in your store.</p></div><button className="btn" onClick={reset}>Add category</button></div>
    <form onSubmit={save} className="border border-black/15 p-4 space-y-3">
      <h3 className="font-medium">{editing ? 'Edit category' : 'New category'}</h3>
      <input aria-label="Category name" placeholder="Category name" value={name} onChange={e => setName(e.target.value)} required />
      <label className="block text-sm">Category image (optional)<input className="mt-2" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
      {editing?.image_path && !file && <img src={imageUrl(editing.image_path)} alt={editing.name} className="w-24 h-24 object-cover" />}
      <div className="grid grid-cols-2 gap-4"><label className="text-sm">Display order<input type="number" min="0" value={position} onChange={e => setPosition(Number(e.target.value))} /></label><label className="flex items-center pt-6"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} />Visible in store</label></div>
      <div className="flex gap-4"><button className="btn" disabled={busy || !name.trim()}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Create category'}</button>{editing && <button type="button" className="underline" onClick={reset}>Cancel</button>}</div>
      {msg && <p role="alert" className="text-sm">{msg}</p>}
    </form>
    <div className="space-y-3">{rows.map(c => <article key={c.id} className="flex items-center gap-3 border-b border-black/10 pb-3">
      {c.image_path ? <img src={imageUrl(c.image_path)} alt="" className="w-16 h-16 object-cover" /> : <div className="w-16 h-16 bg-black/5 flex items-center justify-center text-xs">No image</div>}
      <div className="min-w-0 flex-1"><p className="font-medium">{c.name}</p><p className="text-xs opacity-60">Order {c.position} · {c.active ? 'Visible' : 'Hidden'}</p></div>
      <div className="flex flex-wrap gap-3 text-sm underline"><button onClick={() => start(c)}>Edit</button><button onClick={() => toggle(c)}>{c.active ? 'Disable' : 'Enable'}</button><button onClick={() => remove(c)}>Delete</button></div>
    </article>)}</div>
  </section>
}

function Editor({ p, cats, done }: { p: Product | null; cats: { id: string; name: string }[]; done: () => void }) {
  const [pics, setPics] = useState<Pic[]>(() => [...(p?.product_images ?? [])].sort((a, b) => a.position - b.position).map(i => ({ path: i.path, url: img(i.path) })))
  const [vars, setVars] = useState<Variant[]>(p?.product_variants ?? [{ size: '', color: '', stock: 0 }])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [categoryId, setCategoryId] = useState(p?.category_id ?? '')
  const [filterGroups, setFilterGroups] = useState<{ id: string; name: string; filter_options: { id: string; label: string }[] }[]>([])
  const [attributes, setAttributes] = useState<Record<string,string[]>>(() => {
    const saved = (p as any)?.product_attributes ?? {}
    return Object.fromEntries(Object.entries(saved).map(([key, value]) => [key, Array.isArray(value) ? value : value ? [String(value)] : []]))
  })
  useEffect(() => {
    let cancelled = false
    if (!categoryId) { setFilterGroups([]); return }
    db.from('category_filter_groups')
      .select('id,name,category_filter_options(id,label)')
      .eq('category_id', categoryId)
      .order('position')
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          setFilterGroups([])
          setMsg(`Could not load category filters: ${error.message}`)
          return
        }
        // Supabase returns the nested relation under its table name.
        // Normalize it to the shape used by the product editor.
        setFilterGroups((data ?? []).map((group: any) => ({
          id: group.id,
          name: group.name,
          filter_options: group.category_filter_options ?? []
        })))
      })
    return () => { cancelled = true }
  }, [categoryId])
  const set = (i: number, patch: Partial<Variant>) => setVars(vars.map((v, n) => n === i ? { ...v, ...patch } : v))
  const front = (i: number) => setPics([pics[i], ...pics.filter((_, n) => n !== i)])
  const earlier = (i: number) => { const a = [...pics]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; setPics(a) }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget), t = (k: string) => String(f.get(k)).trim()
    const clean = vars.map(v => ({ ...v, size: v.size.trim(), color: v.color.trim() }))
    if (!pics.length) return setMsg('Add at least one photo.')
    if (!clean.length || clean.some(v => !v.size || !v.color)) return setMsg('Each variant needs a size and colour.')
    if (new Set(clean.map(v => `${v.size}|${v.color}`)).size < clean.length) return setMsg('Two variants have the same size and colour.')
    setBusy(true); setMsg('')
    const id = p?.id ?? crypto.randomUUID()
    const uploaded: string[] = []
    try {
      const paths: string[] = []
      for (const pic of pics) {
        if (pic.path) { paths.push(pic.path); continue }
        const path = `${id}/${crypto.randomUUID()}.${pic.file!.type.split('/')[1]}`
        const { error } = await db.storage.from('products').upload(path, pic.file!)
        if (error) throw error
        uploaded.push(path); paths.push(path)
      }
      const { error } = await db.rpc('save_product', { pid: id, imgs: paths, vars: clean, p: {
        name: t('name'), sku: t('sku'), description: t('description'), material: t('material'), category_id: t('category'),
        price: Number(t('price')), sale_price: t('sale') ? Number(t('sale')) : null,
        is_featured: f.has('featured'), is_new: f.has('new'), is_sale: f.has('onsale'), status: t('status'), product_attributes: attributes } })
      if (error) throw error
      const { error: attrError } = await db.from('products').update({ product_attributes: attributes }).eq('id', id)
      if (attrError) throw attrError
      const gone = (p?.product_images ?? []).map(i => i.path).filter(x => !paths.includes(x))
      if (gone.length) await db.storage.from('products').remove(gone)
      done()
    } catch (err) {
      if (uploaded.length) await db.storage.from('products').remove(uploaded)
      setMsg((err as Error).message); setBusy(false)
    }
  }
  return <form onSubmit={save} className="max-w-2xl mx-auto p-5 space-y-5">
    <button type="button" onClick={done}>Back</button>
    <input name="name" placeholder="Product name" defaultValue={p?.name} required />
    <input name="sku" placeholder="SKU" defaultValue={p?.sku} required />
    <select name="category" value={categoryId} onChange={e => { setCategoryId(e.target.value); setAttributes({}) }} required><option value="" disabled>Category</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
    <textarea name="description" rows={4} placeholder="Description" defaultValue={p?.description} />
    <input name="material" placeholder="Fabric / material" defaultValue={p?.material} />
    {filterGroups.length > 0 && <section className="border border-black/15 p-4 space-y-3"><h3 className="font-medium">Product filters</h3><p className="text-xs opacity-60">Choose the values that describe this product.</p>{filterGroups.map(g => <fieldset key={g.id} className="space-y-2"><legend className="text-sm font-medium">{g.name}</legend><div className="flex flex-wrap gap-x-4 gap-y-2">{g.filter_options.map(o => <label key={o.id} className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={(attributes[g.name] ?? []).includes(o.label)} onChange={e => setAttributes(current => { const selected = current[g.name] ?? []; const next = e.target.checked ? [...selected, o.label] : selected.filter(value => value !== o.label); return { ...current, [g.name]: next } })} />{o.label}</label>)}</div></fieldset>)}</section>}
    <input name="price" type="number" min="1" step="0.01" placeholder="Price (₹)" defaultValue={p?.price} required />
    <input name="sale" type="number" min="1" step="0.01" placeholder="Discounted price (optional)" defaultValue={p?.sale_price ?? ''} />
    <label className="btn">Choose photos<input hidden type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e => { setPics([...pics, ...Array.from(e.target.files ?? []).map(file => ({ file, url: URL.createObjectURL(file) }))]); e.target.value = '' }} /></label>
    <div className="grid grid-cols-3 gap-3">{pics.map((x, i) => <div key={x.url}><img src={x.url} alt="" className="aspect-[3/4] w-full object-cover" />
      <div className="flex flex-wrap gap-2 text-sm underline">{i === 0 ? <span>Main</span> : <><button type="button" onClick={() => front(i)}>Make main</button><button type="button" onClick={() => earlier(i)}>Move earlier</button></>}
        <button type="button" onClick={() => setPics(pics.filter((_, n) => n !== i))}>Remove</button></div></div>)}</div>
    {vars.map((v, i) => <div key={i} className="flex gap-3">
      <input placeholder="Size" value={v.size} onChange={e => set(i, { size: e.target.value })} />
      <input placeholder="Colour" value={v.color} onChange={e => set(i, { color: e.target.value })} />
      <input aria-label="Stock" type="number" min="0" step="1" value={v.stock} onChange={e => set(i, { stock: Number(e.target.value) })} />
      <button type="button" aria-label="Remove variant" onClick={() => setVars(vars.filter((_, n) => n !== i))}>✕</button></div>)}
    <button type="button" className="underline" onClick={() => setVars([...vars, { size: '', color: '', stock: 0 }])}>Add size and colour</button>
    <div className="flex gap-5"><label><input type="checkbox" name="featured" defaultChecked={p?.is_featured} />Featured</label>
      <label><input type="checkbox" name="new" defaultChecked={p?.is_new ?? true} />New arrival</label>
      <label><input type="checkbox" name="onsale" defaultChecked={p?.is_sale} />Sale</label></div>
    <select name="status" defaultValue={p?.status ?? 'draft'}><option value="draft">Draft</option><option value="published">Published</option></select>
    <p role="alert">{msg}</p><button className="btn w-full" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button>
  </form>
}
