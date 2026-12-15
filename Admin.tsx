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
  const [cats, setCats] = useState<{ id: string; name: string }[]>([])
  const [edit, setEdit] = useState<Product | 'new' | null>(null)
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<'products' | 'orders'>('products')
  const load = () => db.from('products').select(SELECT).order('created_at', { ascending: false }).then(r => setItems((r.data ?? []) as unknown as Product[]))
  useEffect(() => {
    db.rpc('is_admin').then(({ data }) => {
      if (!data) return go('/admin/login')
      setOk(true); load()
      db.from('categories').select('id,name').order('position').then(r => setCats(r.data ?? []))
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
  const nav = <p className="flex gap-6 underline"><button onClick={() => setTab('products')}>Products</button><button onClick={() => setTab('orders')}>Orders</button></p>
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
