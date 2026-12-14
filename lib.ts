import { createClient } from '@supabase/supabase-js'
export const db = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
export const img = (path: string) => db.storage.from('products').getPublicUrl(path).data.publicUrl
export const inr = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(n)
export const SELECT = '*, categories(name), product_images(path,position), product_variants(size,color,stock)'
export type Variant = { size: string; color: string; stock: number }
export type Product = { id: string; name: string; sku: string; description: string; material: string; category_id: string; price: number; sale_price: number | null; is_featured: boolean; is_new: boolean; is_sale: boolean; status: 'draft' | 'published'; created_at: string; categories: { name: string }; product_images: { path: string; position: number }[]; product_variants: Variant[] }
export const cover = (p: Product) => [...p.product_images].sort((a, b) => a.position - b.position)[0]?.path
