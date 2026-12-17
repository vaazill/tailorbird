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
  const [tab, setTab] = useState<'products' | 'orders' | 'categories' | 'store'>('products')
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
  const nav = <p className="flex flex-wrap gap-6 underline"><button onClick={() => setTab('products')}>Products</button><button onClick={() => setTab('categories')}>Categories</button><button onClick={() => setTab('orders')}>Orders</button><button onClick={() => setTab('store')}>Store settings</button></p>
  if (tab === 'categories') return <main className="max-w-4xl mx-auto p-5 space-y-6"><div className="flex justify-between"><h1 className="font-display text-3xl">Categories</h1><button onClick={async () => { await db.auth.signOut(); go('/admin/login') }}>Sign out</button></div>{nav}<CategoryManager onChanged={() => db.from('categories').select('id,name,image_path,position,active').order('position').then(r => setCats(r.data ?? []))} /></main>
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

function StoreSettings({ cats }: { cats: { id: string; name: string }[] }) {
  const [banner, setBanner] = useState<{ image_path: string | null; active: boolean } | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [enabled, setEnabled] = useState<string[]>([])
  useEffect(() => {
    db.from('store_settings').select('sale_banner_path,sale_banner_active').eq('id', 1).maybeSingle().then(({ data, error }) => {
      if (error) setMsg(error.message)
      if (data) setBanner({ image_path: data.sale_banner_path, active: data.sale_banner_active })
      else setBanner({ image_path: null, active: false })
    })
    db.from('category_filter_settings').select('category_id,filter_key,enabled').then(({ data, error }) => {
      if (error) setMsg(error.message)
      setEnabled((data ?? []).filter(x => x.enabled).map(x => `${x.category_id}:${x.filter_key}`))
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
      const { error } = await db.from('store_settings').upsert({ id:  1, sale_banner_path: path, sale_banner_active: banner?.active ?? false })
      if (error) throw error
      if (file && banner?.image_path) await db.storage.from('store-banners').remove([banner.image_path])
      setBanner({ image_path: path, active: banner?.active ?? false }); setFile(null); setMsg('Saved')
    } catch (e) { setMsg((e as Error).message) } finally { setBusy(false) }
  }
  async function saveFilter(categoryId: string, key: string, checked: boolean) {
    const k = `${categoryId}:${key}`
    const next = checked ? [...enabled, k] : enabled.filter(x => x !== k)
    setEnabled(next)
    const { error } = await db.from('category_filter_settings').upsert({ category_id: categoryId, filter_key: key, enabled: checked }, { onConflict: 'category_id,filter_key' })
    if (error) { setMsg(error.message); setEnabled(enabled) }
  }
  const filters = [['size','Size'],['color','Colour'],['material','Fabric'],['availability','Availability']] as const
  return <section className="space-y-8">
    <div className="space-y-3"><h2 className="font-display text-2xl">Sale banner</h2><p className="text-sm opacity-70">Upload one image and choose whether it appears on the homepage.</p>
      {banner?.image_path && <img src={db.storage.from('store-banners').getPublicUrl(banner.image_path).data.publicUrl} className="w-full max-h-64 object-cover" alt="Sale banner" />}
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setFile(e.target.files?.[0] ?? null)} />
      <label className="flex items-center gap-2"><input type="checkbox" checked={banner?.active ?? false} onChange={e => setBanner(b => ({ image_path: b?.image_path ?? null, active: e.target.checked }))} />Show sale banner</label>
      <button className="btn" disabled={busy || (!file && !banner)} onClick={saveBanner}>{busy ? 'Saving…' : 'Save banner'}</button>
    </div>
    <div className="space-y-3"><h2 className="font-display text-2xl">Category filters</h2><p className="text-sm opacity-70">Choose which simple filters customers can use in each category.</p>
      {cats.map(c => <div key={c.id} className="border-b border-black/10 py-3"><h3 className="font-medium mb-2">{c.name}</h3><div className="flex flex-wrap gap-4">{filters.map(([key,label]) => <label key={key} className="flex items-center gap-1 text-sm"><input type="checkbox" checked={enabled.includes(`${c.id}:${key}`)} onChange={e => saveFilter(c.id,key,e.target.checked)} />{label}</label>)}</div></div>)}
    </div>{msg && <p role="status" className="text-sm">{msg}</p>}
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
        is_featured: f.has('featured'), is_new: f.has('new'), is_sale: f.has('onsale'), status: t('status') } })
      if (error) throw error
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
    <select name="category" defaultValue={p?.category_id ?? ''} required><option value="" disabled>Category</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
    <textarea name="description" rows={4} placeholder="Description" defaultValue={p?.description} />
    <input name="material" placeholder="Fabric / material" defaultValue={p?.material} />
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
