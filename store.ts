import { useSyncExternalStore } from 'react'
import { db, type Product } from './lib'
export type Line = { id: string; size: string; color: string; qty: number }
type State = { cart: Line[]; wish: string[]; owner?: string }
const KEY = 'tailorbird-v1'
function read(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}')
    return { cart: (Array.isArray(s.cart) ? s.cart : []).filter((l: Line) => l?.id && l.qty > 0), wish: Array.isArray(s.wish) ? s.wish : [], owner: typeof s.owner === 'string' ? s.owner : undefined }
  } catch { return { cart: [], wish: [] } }
}
let state = read()
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())
function write(next: State) {
  state = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* storage blocked: kept until refresh */ }
  emit()
  if (uid) pushSoon()
}
window.addEventListener('storage', e => { if (e.key === KEY) { state = read(); emit() } })
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useStore = () => useSyncExternalStore(subscribe, () => state)
export const lines = (cart: Line[], all: Product[]) => cart.map(l => {
  const p = all.find(x => x.id === l.id)
  const stock = p?.product_variants.find(v => v.size === l.size && v.color === l.color)?.stock ?? 0
  return { l, p, stock, qty: Math.min(l.qty, stock) }
})
export const clearCart = () => write({ ...state, cart: [] })
export const unit = (p: Product) => Number(p.sale_price ?? p.price)
const same = (a: Line, b: Omit<Line, 'qty'>) => a.id === b.id && a.size === b.size && a.color === b.color
export const toggleWish = (id: string) => write({ ...state, wish: state.wish.includes(id) ? state.wish.filter(x => x !== id) : [...state.wish, id] })
export function addToCart(id: string, size: string, color: string, stock: number) {
  const line = { id, size, color }
  const old = state.cart.find(l => same(l, line))
  if ((old?.qty ?? 0) >= stock) return false
  write({ ...state, cart: old ? state.cart.map(l => l === old ? { ...l, qty: l.qty + 1 } : l) : [...state.cart, { ...line, qty: 1 }] })
  return true
}
export const setQty = (line: Line, qty: number) => write({ ...state, cart: qty > 0 ? state.cart.map(l => same(l, line) ? { ...l, qty } : l) : state.cart.filter(l => !same(l, line)) })

// Signed-in customers: the bag is saved in Supabase and merged with this device's bag on sign-in.
let uid: string | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const pushSoon = () => { clearTimeout(timer); timer = setTimeout(push, 500) }
async function push() {
  if (!uid) return
  const { error } = await db.rpc('sync_bag', { wish: state.wish, cart: state.cart.map(l => ({ product_id: l.id, size: l.size, color: l.color, qty: l.qty })) })
  if (error) console.error('Could not save your bag:', error.message)
}
let syncing = false
const setSyncing = (v: boolean) => { syncing = v; emit() }
export const useSyncing = () => useSyncExternalStore(subscribe, () => syncing)
async function attach(id: string) {
  try {
    const [w, c] = await Promise.all([db.from('wishlist_items').select('product_id'), db.from('cart_items').select('product_id,size,color,qty')])
    if (w.error || c.error) return console.error('Could not load your saved bag')
    const mine = !state.owner || state.owner === id // another customer's bag is never mixed into this account
    const cart = mine ? [...state.cart] : []
    for (const r of c.data ?? []) {
      const i = cart.findIndex(l => same(l, { id: r.product_id, size: r.size, color: r.color }))
      if (i < 0) cart.push({ id: r.product_id, size: r.size, color: r.color, qty: r.qty })
      else cart[i] = { ...cart[i], qty: Math.max(cart[i].qty, r.qty) }
    }
    uid = id
    write({ cart, wish: [...new Set([...(mine ? state.wish : []), ...(w.data ?? []).map(r => r.product_id as string)])], owner: id })
  } finally { setSyncing(false) }
}
db.auth.onAuthStateChange((event, session) => {
  const id = session?.user.id
  if (id && id !== uid) { setSyncing(true); setTimeout(() => attach(id), 0) }
  if (event === 'SIGNED_OUT') { uid = null; clearTimeout(timer) } // the bag stays on this device
})
