import { useEffect, useState } from 'react'
import { db } from './lib'
import { OrderCard, ORDER_SELECT, Order } from './Orders'

const STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']
export function AdminOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [q, setQ] = useState('')
  const [f, setF] = useState('')
  const [open, setOpen] = useState('')
  const [msg, setMsg] = useState('')
  const load = () => db.from('orders').select(ORDER_SELECT).order('created_at', { ascending: false })
    .then(({ data, error }) => error ? setMsg(error.message) : setOrders(data as unknown as Order[]))
  useEffect(() => { load() }, [])
  async function setStatus(id: string, status: string) {
    const { error } = await db.from('orders').update({ status }).eq('id', id)
    setMsg(error ? error.message : '')
    load()
  }
  const list = (orders ?? []).filter(o => (!f || o.status === f) && `${o.order_no} ${o.email} ${o.customer_name}`.toLowerCase().includes(q.toLowerCase()))
  return <section className="space-y-4">
    <div className="flex gap-4"><input placeholder="Search order, name or email" value={q} onChange={e => setQ(e.target.value)} />
      <select aria-label="Status" value={f} onChange={e => setF(e.target.value)}><option value="">All statuses</option>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></div>
    <p role="alert">{msg}</p>
    {orders && !list.length && <p>No orders yet.</p>}
    {list.map(o => <div key={o.id}><OrderCard o={o} />
      <button className="underline text-sm" onClick={() => setOpen(open === o.id ? '' : o.id)}>{open === o.id ? 'Hide details' : 'Details and status'}</button>
      {open === o.id && <div className="space-y-2 py-3 text-sm">
        <p>{o.customer_name}, {o.email}, {o.address.phone}</p>
        <p>{o.address.line1}, {o.address.street}, {o.address.city}, {o.address.state} {o.address.pin}, {o.address.country}</p>
        {o.note && <p role="alert" className="text-red-700">{o.note}</p>}
        <select aria-label="Order status" value={o.status} onChange={e => setStatus(o.id, e.target.value)}>{[...new Set([...STATUSES, o.status])].map(s => <option key={s}>{s}</option>)}</select></div>}
    </div>)}
  </section>
}
