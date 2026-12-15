import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { db, img, inr } from './lib'

export type Item = { id: string; name: string; image: string | null; size: string; color: string; qty: number; unit_price: number }
export type Order = { id: string; order_no: string; customer_name: string; email: string; address: Record<string, string>; total: number; status: string; payment_status: string; note: string | null; created_at: string; order_items: Item[] }
export const ORDER_SELECT = '*, order_items(*)'
const when = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

export function OrderCard({ o }: { o: Order }) {
  return <div className="border-b border-black/10 py-5 space-y-3">
    <p className="flex justify-between"><span>{o.order_no} <span className="text-sm">{when(o.created_at)}</span></span><span>{inr(o.total)}</span></p>
    <p className="text-sm">Order: {o.status}. Payment: {o.payment_status}.</p>
    {o.order_items.map(i => <div key={i.id} className="flex gap-3">
      {i.image && <img src={img(i.image)} alt={i.name} className="w-14 aspect-[3/4] object-cover" />}
      <p className="text-sm">{i.name}<br />Size {i.size}, {i.color}, quantity {i.qty}, {inr(i.unit_price)} each</p></div>)}
  </div>
}

export function MyOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    db.from('orders').select(ORDER_SELECT).order('created_at', { ascending: false })
      .then(({ data, error }) => error ? setErr('Could not load your orders.') : setOrders(data as unknown as Order[]))
  }, [])
  return <section><h2 className="font-display text-2xl">My orders</h2>
    {err && <p role="alert">{err}</p>}
    {orders && !orders.length && <p className="mt-3">No orders yet.</p>}
    {orders?.map(o => <OrderCard key={o.id} o={o} />)}</section>
}

export function Confirmation({ no }: { no: string }) {
  const [o, setO] = useState<Order | null | undefined>(undefined)
  useEffect(() => {
    db.from('orders').select(ORDER_SELECT).eq('order_no', no).maybeSingle().then(({ data }) => setO(data as unknown as Order | null))
  }, [no])
  if (o === undefined) return <p className="p-10 text-center">Loading…</p>
  if (!o) return <main className="py-28 px-5 text-center space-y-6"><p>Order not found.</p><Link to="/" className="btn">Continue Shopping</Link></main>
  return <main className="max-w-xl mx-auto px-5 py-14 space-y-4">
    <h1 className="font-display text-3xl">{o.payment_status === 'paid' ? 'Thank you.' : 'Order received.'}</h1>
    <p>Your order number is <b>{o.order_no}</b>.</p>
    {o.payment_status !== 'paid' && <p role="status">We are still confirming your payment. Refresh in a moment; do not pay again.</p>}
    <OrderCard o={o} />
    <Link to="/" className="btn">Continue Shopping</Link> <Link to="/account" className="underline ml-4">My orders</Link>
  </main>
}
