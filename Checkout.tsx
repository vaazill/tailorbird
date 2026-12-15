import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { db, img, inr, cover, Product } from './lib'
import { useStore, useSyncing, lines, unit } from './store'
import { useSession, AddressForm, Addr } from './Account'

export function Checkout({ all }: { all: Product[] }) {
  const session = useSession()
  const syncing = useSyncing()
  const { cart } = useStore()
  const uid = session?.user.id
  const [addrs, setAddrs] = useState<Addr[] | null>(null)
  const [pick, setPick] = useState('')
  const [adding, setAdding] = useState(false)
  const [err, setErr] = useState('')
  const [soon, setSoon] = useState(false)
  async function load() {
    const { data, error } = await db.from('addresses').select('*').order('created_at')
    if (error) return setErr('Could not load your addresses. Please refresh.')
    const a = (data ?? []) as Addr[]
    setAddrs(a); setPick(p => a.some(x => x.id === p) ? p : (a.find(x => x.is_default) ?? a[0])?.id ?? '')
  }
  useEffect(() => { if (uid) load() }, [uid])
  if (session === undefined || syncing) return <p className="p-10 text-center">Loading…</p>
  if (!session) return <Navigate to="/account?next=%2Fcheckout" replace />
  if (!cart.length) return <main className="py-28 px-5 text-center space-y-8"><h1 className="font-display text-3xl">Your cart is empty.</h1><Link to="/" className="btn">Continue Shopping</Link></main>
  const rows = lines(cart, all)
  const total = rows.reduce((s, r) => s + (r.p ? unit(r.p) * r.qty : 0), 0)
  const problem = rows.some(r => !r.p || r.qty < r.l.qty)
  return <main className="max-w-3xl mx-auto px-5 py-12 space-y-10">
    <h1 className="font-display text-3xl">Checkout</h1>
    <section className="space-y-4"><h2 className="font-display text-2xl">Delivery address</h2>
      <p className="text-sm">Signed in as {session.user.email}</p>
      {err && <p role="alert">{err}</p>}
      {addrs && !addrs.length && !adding && <p>Add a delivery address to continue.</p>}
      {addrs?.map(a => <label key={a.id} className="flex gap-3 border-b border-black/10 py-4">
        <input type="radio" name="addr" checked={pick === a.id} onChange={() => setPick(a.id)} />
        <span>{a.name}<br /><span className="text-sm">{a.line1}, {a.street}, {a.city}, {a.state} {a.pin}, {a.country}. {a.phone}</span></span></label>)}
      {adding ? <AddressForm first={!addrs?.length} onSaved={() => { setAdding(false); load() }} onCancel={() => setAdding(false)} />
        : addrs && <button className="underline" onClick={() => setAdding(true)}>Add a new address</button>}
    </section>
    <section><h2 className="font-display text-2xl mb-2">Order summary</h2>
      {rows.map(({ l, p, qty }) => <div key={`${l.id}|${l.size}|${l.color}`} className="flex gap-4 border-b border-black/10 py-4">
        {p && <img src={img(cover(p))} alt={p.name} className="w-16 aspect-[3/4] object-cover" />}
        <p className="flex-1">{p ? p.name : 'No longer available'}<br /><span className="text-sm">Size {l.size}, {l.color}, quantity {qty}</span></p>
        {p && <p>{inr(unit(p) * qty)}</p>}</div>)}
      {problem && <p role="alert" className="py-3 text-red-700">Some items are unavailable or reduced to the stock left. <Link to="/cart" className="underline">Review your cart</Link></p>}
      <p className="flex justify-between py-5 text-xl"><span>Total</span><span>{inr(total)}</span></p>
      <button className="btn w-full" disabled={!pick || problem || !total} onClick={() => setSoon(true)}>Continue to payment</button>
      {soon && <p role="status" className="text-center mt-3">Payments are not available yet. No order has been placed and nothing has been charged.</p>}
      <Link to="/cart" className="block text-center underline mt-5">Back to cart</Link>
    </section>
  </main>
}
