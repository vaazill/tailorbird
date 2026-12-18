import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { db, img, inr, cover, SELECT, Product } from './lib'
import { useStore } from './store'
import { Account } from './Account'
import { Checkout } from './Checkout'
import { PAGES, InfoPage, FOOTER } from './Pages'
import { Confirmation } from './Orders'
import { Heart, Icon, HEART, BAG, AddToCart, Wishlist, Cart } from './Bag'

const PERSON = 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 8c0-4 3.6-6 8-6s8 2 8 6'
const nav = [['Home', '/'], ['New Arrivals', '/?v=new'], ['Clothing', '/?v=clothing'], ['Collections', '/collections'], ['Shoes', '/?v=Shoes'], ['Accessories', '/?v=Accessories'], ['Sale', '/?v=sale']]
type HomeSection = { active: boolean; heading: string; text: string; button: string; link: string; image_path: string | null }
type HomeConfig = Record<string, HomeSection>
const HOME_DEFAULTS: HomeConfig = { hero: { active:true, heading:'Cut with intention.', text:'', button:'Shop now', link:'/?v=new', image_path:null }, categories:{active:true,heading:'Shop by category',text:'',button:'',link:'',image_path:null}, featured:{active:true,heading:'Featured collections',text:'Discover the edit.',button:'Explore',link:'/?v=clothing',image_path:null}, new_arrivals:{active:true,heading:'New arrivals',text:'The latest pieces from Tailorbird.',button:'Shop new arrivals',link:'/?v=new',image_path:null}, best_sellers:{active:false,heading:'Best sellers',text:'',button:'Shop now',link:'/?v=clothing',image_path:null}, editorial:{active:false,heading:'The Tailorbird edit',text:'A considered approach to everyday dressing.',button:'Discover more',link:'/?v=clothing',image_path:null}, instagram:{active:false,heading:'Follow Tailorbird',text:'See what we are wearing.',button:'Visit Instagram',link:'https://instagram.com/',image_path:null} }

export function Shop() {
  const [all, setAll] = useState<Product[] | null>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [collections, setCollections] = useState<any[]>([])
  const [categories, setCategories] = useState<{ id: string; name: string; image_path: string | null; position: number; active: boolean }[]>([])
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('new')
  const [saleBanner, setSaleBanner] = useState<{ sale_banner_path: string | null; sale_banner_active: boolean } | null>(null)
  const [home, setHome] = useState<HomeConfig>(HOME_DEFAULTS)
  const [filterGroups, setFilterGroups] = useState<{ id: string; category_id: string; name: string; filter_options: { id: string; label: string }[] }[]>([])
  const [selectedFilters, setSelectedFilters] = useState<Record<string,string[]>>({})
  const [params] = useSearchParams()
  const { cart, wish } = useStore()
  const [toast, setToast] = useState('')
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 2000)
    return () => clearTimeout(t)
  }, [toast])
  const count = cart.reduce((n, l) => n + l.qty, 0)
  const { pathname, search } = useLocation()
  useEffect(() => window.scrollTo(0, 0), [pathname])
  const acct = pathname === '/account'
  const page = PAGES[pathname]
  const solo = acct || !!page
  useEffect(() => {
    db.from('products').select(SELECT).eq('status', 'published').order('created_at', { ascending: false })
      .then(({ data, error }) => error ? setError('The collection could not be loaded. Please refresh.') : (setError(''), setAll(data as unknown as Product[])))
  }, [pathname, search])
  useEffect(() => {
    db.from('collections').select('id,title,slug,description,image_path,position,collection_products(product:products(*,categories(name),product_images(path,position),product_variants(size,color,stock)))').eq('active', true).order('position').then(({ data }) => setCollections((data ?? []).map((c: any) => ({ ...c, products: (c.collection_products ?? []).map((x: any) => x.product).filter((p: any) => p && p.status === 'published') }))))
  }, [])
  useEffect(() => {
    db.from('categories').select('id,name,image_path,position,active').eq('active', true).order('position').order('name')
      .then(({ data }) => setCategories(data ?? []))
  }, [])
  useEffect(() => {
    db.from('store_settings').select('sale_banner_path,sale_banner_active,homepage_sections').eq('id',1).maybeSingle().then(({data}) => { setSaleBanner(data); if (data?.homepage_sections) setHome({ ...HOME_DEFAULTS, ...data.homepage_sections }) })
    db.from('category_filter_groups').select('id,category_id,name,category_filter_options(id,label)').order('position').then(({data}) => setFilterGroups((data ?? []).map((g: any) => ({ ...g, filter_options: g.category_filter_options ?? [] }))))
  }, [])
  const v = params.get('v')
  useEffect(() => { setSelectedFilters({}) }, [v])
  const product = all?.find(p => pathname === `/product/${p.id}`)
  const cost = (p: Product) => Number(p.sale_price ?? p.price)
  const list = (all ?? []).filter(p => {
    const c = p.categories.name
    const inView = !v || (v === 'new' ? p.is_new : v === 'sale' ? p.is_sale && !!p.sale_price : v === 'clothing' ? !['Shoes', 'Accessories'].includes(c) : c === v)
    const groups = filterGroups.filter(x => x.category_id === p.category_id)
    const attrs = (p as any).product_attributes ?? {}
    const matchesFilter = groups.every(g => {
      const selected = selectedFilters[g.id] ?? []
      if (!selected.length) return true
      const raw = attrs[g.name]
      const productValues = Array.isArray(raw) ? raw.map(String) : raw ? [String(raw)] : []
      // OR within a group (e.g. Checkered OR Printed); AND across groups.
      return selected.some(value => productValues.includes(value))
    })
    return inView && matchesFilter && `${p.name} ${c}`.toLowerCase().includes(q.toLowerCase())
  })
  if (sort === 'low') list.sort((a, b) => cost(a) - cost(b))
  else if (sort === 'high') list.sort((a, b) => cost(b) - cost(a))
  else if (sort === 'old') list.reverse()
  return <>
    <header className="px-5 py-5 border-b border-black/10">
      <div className="relative flex items-center justify-between sm:justify-center">
      <Link to="/" className="font-display text-2xl sm:text-3xl tracking-[0.25em]">TAILORBIRD</Link>
        <div className="flex gap-4 sm:absolute sm:right-0">
          <Link to="/account" aria-label="Account"><Icon d={PERSON} /></Link>
          <Link to="/wishlist" aria-label={`Wishlist, ${wish.length} saved`} className="flex items-center gap-1"><Icon d={HEART} />{wish.length || ''}</Link>
          <Link to="/cart" aria-label={`Cart, ${count} items`} className="flex items-center gap-1"><Icon d={BAG} />{count}</Link>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between sm:justify-center">
        <nav className="hidden sm:flex gap-6 whitespace-nowrap">{nav.map(([n, to]) => <Link key={n} to={to}>{n}</Link>)}</nav>
        <button type="button" className="sm:hidden text-sm tracking-widest uppercase border border-black/20 px-3 py-2" aria-expanded={mobileMenuOpen} aria-label="Open menu" onClick={() => setMobileMenuOpen(open => !open)}>{mobileMenuOpen ? 'Close ×' : 'Menu ☰'}</button>
      </div>
      {mobileMenuOpen && <div className="sm:hidden fixed inset-0 z-50 bg-coal text-white px-7 py-8">
        <div className="flex items-center justify-between"><span className="font-display tracking-[0.25em] text-xl">TAILORBIRD</span><button type="button" aria-label="Close menu" onClick={() => setMobileMenuOpen(false)} className="text-2xl">×</button></div>
        <nav className="mt-20 flex flex-col gap-8 font-display text-3xl">
          <Link to="/?v=clothing" onClick={() => setMobileMenuOpen(false)}>Shop</Link>
          <Link to="/collections" onClick={() => setMobileMenuOpen(false)}>Collections</Link>
          <Link to="/contact" onClick={() => setMobileMenuOpen(false)}>Contact Us</Link>
        </nav>
      </div>}
    </header>
    {error && !solo && <p className="p-10 text-center">{error}</p>}
    {!all && !error && !solo && <p className="p-10 text-center">Loading…</p>}
    {acct ? <Account /> : page ? <InfoPage page={page} /> : all && (pathname === '/wishlist' ? <Wishlist all={all} notify={setToast} /> : pathname === '/cart' ? <Cart all={all} /> : pathname === '/checkout' ? <Checkout all={all} /> : pathname.startsWith('/order/') ? <Confirmation no={decodeURIComponent(pathname.slice(7))} /> : pathname.startsWith('/product/') ? (product ? <Detail key={product.id} p={product} notify={setToast} /> : <p className="p-20 text-center">This piece is no longer available.</p>) : pathname === '/collections' ? <main className="max-w-7xl mx-auto px-5 py-14"><h1 className="font-display text-4xl text-center mb-10">Collections</h1>{collections.length ? <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">{collections.map(c => <Link key={c.id} to={`/collections/${c.slug}`} className="group">{c.image_path ? <img src={db.storage.from('store-banners').getPublicUrl(c.image_path).data.publicUrl} alt={c.title} className="w-full aspect-[4/3] object-cover"/> : <div className="w-full aspect-[4/3] bg-black/5"/>}<h2 className="font-display text-2xl mt-4">{c.title}</h2>{c.description && <p className="mt-2 opacity-70">{c.description}</p>}</Link>)}</div> : <p className="text-center py-20">New collections are coming soon.</p>}</main> : pathname.startsWith('/collections/') ? (() => { const c = collections.find(x => x.slug === pathname.split('/')[2]); return c ? <main className="max-w-7xl mx-auto px-5 py-12">{c.image_path && <img src={db.storage.from('store-banners').getPublicUrl(c.image_path).data.publicUrl} alt={c.title} className="w-full max-h-[440px] object-cover mb-8"/>}<h1 className="font-display text-4xl">{c.title}</h1>{c.description && <p className="mt-3 opacity-70">{c.description}</p>}<div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-10">{c.products.map((p: Product) => <Link key={p.id} to={`/product/${p.id}`}><img src={img(cover(p))} alt={p.name} className="w-full aspect-[3/4] object-cover"/><p className="mt-2">{p.name}</p><Price p={p}/></Link>)}</div></main> : <p className="p-20 text-center">Collection not found.</p> })() : <main>
      {!v && home.hero?.active && <section className={`relative overflow-hidden bg-black text-white ${home.hero.image_path ? 'min-h-[360px] sm:min-h-[560px]' : 'px-6 py-24 sm:py-40'}`}>
        {home.hero.image_path && <img src={db.storage.from('store-banners').getPublicUrl(home.hero.image_path).data.publicUrl} alt="" className="absolute inset-0 w-full h-full object-cover opacity-70"/>}
        <div className="relative max-w-7xl mx-auto px-6"><h1 className="font-display text-5xl sm:text-8xl max-w-3xl">{home.hero.heading}</h1>{home.hero.text && <p className="mt-5 max-w-xl">{home.hero.text}</p>}
        {home.hero.button && <Link to={home.hero.link || '/?v=new'} className="inline-block mt-10 border border-white px-8 py-3">{home.hero.button}</Link>}</div>
      </section>}
      {!v && saleBanner?.sale_banner_active && saleBanner.sale_banner_path && <Link to='/?v=sale' className="block max-w-7xl mx-auto px-5 pt-8"><img src={db.storage.from('store-banners').getPublicUrl(saleBanner.sale_banner_path).data.publicUrl} alt="Sale" className="w-full max-h-96 object-cover" /></Link>}
      {!v && home.categories?.active && categories.length > 0 && <section className="px-5 py-12 max-w-7xl mx-auto" aria-label="Shop by category">
        <h2 className="font-display text-2xl sm:text-3xl text-center mb-8">{home.categories.heading}</h2>
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-4">
          {categories.map(category => <Link key={category.id} to={`/?v=${encodeURIComponent(category.name)}`} className="group text-center">
            {category.image_path ? <img src={db.storage.from('categories').getPublicUrl(category.image_path).data.publicUrl} alt={category.name} loading="lazy" className="w-full aspect-square object-cover" /> : <div className="w-full aspect-square bg-black/5 flex items-center justify-center font-display text-lg sm:text-xl">{category.name}</div>}
            <p className="mt-3 text-sm tracking-wide uppercase">{category.name}</p>
          </Link>)}
        </div>
      </section>}
      {!v && home.featured?.active && <section className="px-5 py-12 max-w-7xl mx-auto text-center"><h2 className="font-display text-2xl sm:text-3xl">{home.featured.heading}</h2>{home.featured.text && <p className="mt-3 opacity-70">{home.featured.text}</p>}{home.featured.image_path && <Link to={home.featured.link || '/?v=clothing'} className="block mt-6"><img src={db.storage.from('store-banners').getPublicUrl(home.featured.image_path).data.publicUrl} alt="Featured collection" className="w-full max-h-[440px] object-cover"/></Link>}{home.featured.button && <Link to={home.featured.link || '/?v=clothing'} className="inline-block mt-5 border border-black px-7 py-3">{home.featured.button}</Link>}</section>}
      {!v && home.featured?.active && collections.length > 0 && <section className="px-5 py-8 max-w-7xl mx-auto"><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">{collections.slice(0,3).map(c => <Link key={c.id} to={`/collections/${c.slug}`} className="group">{c.image_path ? <img src={db.storage.from('store-banners').getPublicUrl(c.image_path).data.publicUrl} alt={c.title} className="w-full aspect-[4/3] object-cover"/> : <div className="w-full aspect-[4/3] bg-black/5"/>}<h3 className="font-display text-xl mt-3">{c.title}</h3></Link>)}</div><div className="text-center mt-6"><Link to="/collections" className="inline-block border border-black px-7 py-3">Explore all collections</Link></div></section>}
      {!v && home.best_sellers?.active && <section className="px-5 py-12 max-w-7xl mx-auto"><h2 className="font-display text-2xl sm:text-3xl text-center mb-8">{home.best_sellers.heading}</h2><div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{(all ?? []).filter(p => p.is_featured).slice(0,4).map(p => <Link key={p.id} to={`/product/${p.id}`}><img src={img(cover(p))} alt={p.name} className="w-full aspect-[3/4] object-cover"/><p className="mt-2">{p.name}</p><Price p={p}/></Link>)}</div>{home.best_sellers.text && <p className="mt-4 text-center">{home.best_sellers.text}</p>}</section>}
      {!v && home.editorial?.active && <section className="px-5 py-12 max-w-7xl mx-auto grid sm:grid-cols-2 gap-8 items-center">{home.editorial.image_path && <img src={db.storage.from('store-banners').getPublicUrl(home.editorial.image_path).data.publicUrl} alt="" className="w-full max-h-[440px] object-cover"/>}<div className="text-center sm:text-left"><h2 className="font-display text-3xl">{home.editorial.heading}</h2>{home.editorial.text && <p className="mt-4">{home.editorial.text}</p>}{home.editorial.button && <Link to={home.editorial.link || '/?v=clothing'} className="inline-block mt-6 border border-black px-7 py-3">{home.editorial.button}</Link>}</div></section>}
      {!v && home.instagram?.active && <section className="px-5 py-12 max-w-7xl mx-auto text-center">{home.instagram.image_path && <img src={db.storage.from('store-banners').getPublicUrl(home.instagram.image_path).data.publicUrl} alt="Tailorbird social" className="w-full max-h-80 object-cover mb-6"/>}<h2 className="font-display text-2xl">{home.instagram.heading}</h2>{home.instagram.text && <p className="mt-3">{home.instagram.text}</p>}{home.instagram.button && <a href={home.instagram.link} target="_blank" rel="noreferrer" className="inline-block mt-5 border border-black px-7 py-3">{home.instagram.button}</a>}</section>}
      {(!!v || home.new_arrivals?.active) && <section id="collection" className="px-5 py-14 max-w-7xl mx-auto">
        {!v && home.new_arrivals?.active && home.new_arrivals.text && <p className="mb-5 opacity-70">{home.new_arrivals.text}</p>}
        <div className="flex flex-wrap gap-6 items-end justify-between mb-10">
          <h2 className="font-display text-3xl">{!v ? (home.new_arrivals?.heading || 'New arrivals') : v === 'new' ? 'New arrivals' : v === 'sale' ? 'Sale' : v === 'clothing' ? 'Clothing' : v}</h2>
          <div className="flex flex-wrap gap-4"><input aria-label="Search" placeholder="Search" value={q} onChange={e => setQ(e.target.value)} />
            {v && v !== 'new' && v !== 'sale' && filterGroups.filter(g => categories.some(c => c.name === v && c.id === g.category_id)).map(g => <fieldset key={g.id} className="min-w-36 border border-black/15 px-3 py-2"><legend className="px-1 text-xs">{g.name}</legend><div className="flex flex-wrap gap-x-3 gap-y-2">{g.filter_options.map(o => <label key={o.id} className="inline-flex items-center gap-1 text-xs whitespace-nowrap"><input type="checkbox" checked={(selectedFilters[g.id] ?? []).includes(o.label)} onChange={e => setSelectedFilters(current => { const selected = current[g.id] ?? []; const next = e.target.checked ? [...selected, o.label] : selected.filter(value => value !== o.label); return { ...current, [g.id]: next } })} />{o.label}</label>)}</div></fieldset>)}
            <select aria-label="Sort" value={sort} onChange={e => setSort(e.target.value)}><option value="new">Newest</option><option value="old">Oldest</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div>
        </div>
        {!list.length ? <p className="py-24 text-center font-display text-2xl">{all.length ? 'Nothing matches this selection.' : 'The first collection is being prepared.'}</p> :
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-10">{list.map(p => <div key={p.id} className="relative"><Link to={`/product/${p.id}`} className="block">
            <img src={img(cover(p))} alt={p.name} loading="lazy" className="aspect-[3/4] w-full object-cover" />
            <p className="mt-3">{p.name}</p><Price p={p} />
            {!p.product_variants.some(x => x.stock) && <p className="text-sm">Out of stock</p>}
          </Link><Heart id={p.id} notify={setToast} className="absolute top-2 right-2 bg-white/80" /></div>)}</div>}
      </section>}
    </main>)}
    <footer className="bg-coal text-white px-6 py-14">
      <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-10">
        <div className="col-span-2 md:col-span-1">
          <p className="font-display tracking-[0.25em] text-xl">TAILORBIRD</p>
          <p className="mt-4 text-sm opacity-70 max-w-xs">Considered clothing for everyday dressing.</p>
        </div>
        <div><h3 className="text-xs uppercase tracking-[0.18em] mb-4">Explore</h3><nav className="flex flex-col gap-3 text-sm opacity-80"><Link to="/?v=clothing">Shop</Link><Link to="/collections">Collections</Link><Link to="/?v=new">New Arrivals</Link><Link to="/?v=sale">Sale</Link></nav></div>
        <div><h3 className="text-xs uppercase tracking-[0.18em] mb-4">Information</h3><nav className="flex flex-col gap-3 text-sm opacity-80">{FOOTER.filter(([n]) => n !== 'Contact Us').map(([n,to]) => <Link key={to} to={to}>{n}</Link>)}</nav></div>
        <div><h3 className="text-xs uppercase tracking-[0.18em] mb-4">Help</h3><nav className="flex flex-col gap-3 text-sm opacity-80"><Link to="/contact">Contact Us</Link><Link to="/shipping">Shipping & Delivery</Link><Link to="/returns">Returns & Refunds</Link></nav></div>
      </div>
      <div className="max-w-7xl mx-auto mt-12 pt-6 border-t border-white/20 text-xs opacity-60 flex flex-col sm:flex-row justify-between gap-3"><span>© {new Date().getFullYear()} TAILORBIRD</span><span>All rights reserved.</span></div>
    </footer>
    <div role="status" className={`fixed bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap bg-black text-white px-6 py-3 pointer-events-none transition-opacity ${toast ? 'opacity-100' : 'opacity-0'}`}>{toast}</div>
  </>
}
const Price = ({ p }: { p: Product }) => <p>{p.sale_price ? <><s className="opacity-50 mr-2">{inr(p.price)}</s>{inr(p.sale_price)}</> : inr(p.price)}</p>
function Detail({ p, notify }: { p: Product; notify: (m: string) => void }) {
  return <main className="max-w-6xl mx-auto p-5 grid md:grid-cols-2 gap-10">
    <div className="space-y-3">{[...p.product_images].sort((a, b) => a.position - b.position).map(i => <img key={i.path} src={img(i.path)} alt={p.name} className="w-full" />)}</div>
    <div className="md:sticky md:top-8 self-start space-y-5">
      <h1 className="font-display text-4xl">{p.name}</h1><Price p={p} />
      <AddToCart p={p} notify={notify} />
      <Heart id={p.id} notify={notify} text className="w-full border border-black py-3" />
      <p className="whitespace-pre-line">{p.description}</p>
      {p.material && <p>Material: {p.material}</p>}
      <table className="w-full text-left"><thead><tr><th>Size</th><th>Colour</th><th>Availability</th></tr></thead>
        <tbody>{p.product_variants.map(x => <tr key={x.size + x.color} className="border-t border-black/10"><td className="py-2">{x.size}</td><td>{x.color}</td><td>{x.stock ? 'In stock' : 'Sold out'}</td></tr>)}</tbody></table>
    </div>
  </main>
}
