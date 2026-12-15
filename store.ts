import { useSyncExternalStore } from 'react'
import type { Product } from './lib'
export type Line = { id: string; size: string; color: string; qty: number }
type State = { cart: Line[]; wish: string[] }
const KEY = 'tailorbird-v1'
function read(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}')
    return { cart: (Array.isArray(s.cart) ? s.cart : []).filter((l: Line) => l?.id && l.qty > 0), wish: Array.isArray(s.wish) ? s.wish : [] }
  } catch { return { cart: [], wish: [] } }
}
let state = read()
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())
function write(next: State) {
  state = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* storage blocked: kept until refresh */ }
  emit()
}
window.addEventListener('storage', e => { if (e.key === KEY) { state = read(); emit() } })
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useStore = () => useSyncExternalStore(subscribe, () => state)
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
