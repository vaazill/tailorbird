import { useState } from 'react'
import { Link } from 'react-router-dom'
import { img, inr, cover, Product } from './lib'
import { useStore, addToCart, setQty, toggleWish, unit } from './store'

type Notify = (m: string) => void
export const HEART = 'M12 20s-8-4.9-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6.1-8 11-8 11z'
export const BAG = 'M5 8h14l-1 13H6L5 8zm4 0V6a3 3 0 0 1 6 0v2'
export const Icon = ({ d, fill }: { d: string; fill?: boolean }) => <svg width="22" height="22" viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={d} /></svg>

export function Heart({ id, notify, text, className = '' }: { id: string; notify: Notify; text?: boolean; className?: string }) {
  const on = useStore().wish.includes(id)
  return <button type="button" aria-label={on ? 'Remove from wishlist' : 'Add to wishlist'} aria-pressed={on} className={`p-2 flex items-center justify-center gap-2 transition active:scale-90 ${className}`}
    onClick={() => { toggleWish(id); notify(on ? 'Removed from wishlist' : 'Saved to wishlist') }}>
    <Icon d={HEART} fill={on} />{text && (on ? 'Saved to wishlist' : 'Add to wishlist')}</button>
}

export function AddToCart({ p, notify, label = 'Add to cart', onAdded }: { p: Product; notify: Notify; label?: string; onAdded?: () => void }) {
  const vs = p.product_variants
  const sizes = [...new Set(vs.map(v => v.size))], colors = [...new Set(vs.map(v => v.color))]
  const [size, setSize] = useState(sizes.length === 1 ? sizes[0] : '')
  const [color, setColor] = useState(colors.length === 1 ? colors[0] : '')
  const [msg, setMsg] = useState('')
  if (!vs.some(v => v.stock > 0)) return <p className="border border-black py-3 text-center">Out of stock</p>
  function add() {
    if (!size || !color) return setMsg('Please select a size and colour.')
    const v = vs.find(v => v.size === size && v.color === color)
    if (!v?.stock) return setMsg('This size and colour is out of stock.')
    if (!addToCart(p.id, size, color, v.stock)) return setMsg(`All ${v.stock} available are already in your cart.`)
    setMsg(''); notify('Added to cart'); onAdded?.()
  }
  const group = (name: string, options: string[], value: string, pick: (s: string) => void) => <fieldset>
    <legend className="text-sm mb-2">{name}</legend>
    <div className="flex flex-wrap gap-2">{options.map(o => <button type="button" key={o} aria-pressed={value === o} onClick={() => { pick(o); setMsg('') }} className={`border px-4 py-2 transition ${value === o ? 'bg-black text-white border-black' : 'border-black/30'}`}>{o}</button>)}</div>
  </fieldset>
  return <div className="space-y-3">{group('Size', sizes, size, setSize)}{group('Colour', colors, color, setColor)}
    <button type="button" className="btn w-full" onClick={add}>{label}</button>
    <p role="alert" className="text-sm">{msg}</p></div>
}

const Empty = ({ title }: { title: string }) => <main className="py-28 px-5 text-center space-y-8"><h1 className="font-display text-3xl">{title}</h1><Link to="/" className="btn">Continue Shopping</Link></main>

export function Wishlist({ all, notify }: { all: Product[]; notify: Notify }) {
  const { wish } = useStore()
  if (!wish.length) return <Empty title="Your wishlist is waiting." />
  return <main className="max-w-6xl mx-auto px-5 py-12">
    <h1 className="font-display text-3xl mb-8">Wishlist</h1>
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">{wish.map(id => {
      const p = all.find(x => x.id === id)
      return <div key={id} className="space-y-3">{p ? <>
        <Link to={`/product/${id}`} className="block"><img src={img(cover(p))} alt={p.name} className="aspect-[3/4] w-full object-cover" /><p className="mt-3">{p.name}</p></Link>
        <p>{inr(unit(p))}</p>
        <p className="text-sm">{p.product_variants.some(v => v.stock > 0) ? 'In stock' : 'Unavailable'}</p>
        <AddToCart p={p} notify={notify} label="Move to cart" onAdded={() => toggleWish(id)} />
      </> : <p>This piece is no longer available.</p>}
        <button className="underline" onClick={() => toggleWish(id)}>Remove</button></div>
    })}</div>
    <Link to="/" className="block text-center underline mt-10">Continue Shopping</Link>
  </main>
}

export function Cart({ all }: { all: Product[] }) {
  const { cart } = useStore()
  const [soon, setSoon] = useState(false)
  if (!cart.length) return <Empty title="Your cart is empty." />
  const rows = cart.map(l => {
    const p = all.find(x => x.id === l.id)
    const stock = p?.product_variants.find(v => v.size === l.size && v.color === l.color)?.stock ?? 0
    return { l, p, stock, qty: Math.min(l.qty, stock) }
  })
  const total = rows.reduce((s, r) => s + (r.p ? unit(r.p) * r.qty : 0), 0)
  return <main className="max-w-3xl mx-auto px-5 py-12">
    <h1 className="font-display text-3xl mb-6">Cart</h1>
    {rows.map(({ l, p, stock, qty }) => <div key={`${l.id}|${l.size}|${l.color}`} className="flex gap-4 border-b border-black/10 py-5">
      {p && <img src={img(cover(p))} alt={p.name} className="w-24 self-start aspect-[3/4] object-cover" />}
      <div className="flex-1 space-y-2">
        {p ? <Link to={`/product/${p.id}`}>{p.name}</Link> : <p>No longer available</p>}
        <p className="text-sm">Size: {l.size}, colour: {l.color}</p>
        {p && <p className="text-sm">{inr(unit(p))} each</p>}
        {p && !stock && <p className="text-sm text-red-700">Out of stock, not included in total</p>}
        {stock > 0 && l.qty > stock && <p className="text-sm text-red-700">Only {stock} left, quantity adjusted</p>}
        {stock > 0 && <div className="flex items-center gap-3">
          <button aria-label="Decrease quantity" className="border w-10 h-10 disabled:opacity-30" disabled={qty <= 1} onClick={() => setQty(l, qty - 1)}>−</button>
          <span>{qty}</span>
          <button aria-label="Increase quantity" className="border w-10 h-10 disabled:opacity-30" disabled={qty >= stock} onClick={() => setQty(l, qty + 1)}>+</button></div>}
        <button className="underline text-sm" onClick={() => setQty(l, 0)}>Remove</button>
      </div>
      {p && <p>{inr(unit(p) * qty)}</p>}
    </div>)}
    <p className="flex justify-between py-6 text-xl"><span>Total</span><span>{inr(total)}</span></p>
    <button className="btn w-full" disabled={!total} onClick={() => setSoon(true)}>Proceed to Checkout</button>
    {soon && <p role="status" className="text-center mt-3">Checkout coming soon. No order has been placed.</p>}
    <Link to="/" className="block text-center underline mt-5">Continue Shopping</Link>
  </main>
}
