import { useEffect } from 'react'
import { Link } from 'react-router-dom'

// EDIT HERE. Replace every [PLACEHOLDER] with your real business details.
// Anything still in square brackets shows on the website as highlighted text, so nothing is missed.
const B = {
  legalName: '[LEGAL BUSINESS NAME]', email: '[BUSINESS EMAIL]', phone: '[BUSINESS PHONE NUMBER]',
  address: '[REGISTERED BUSINESS ADDRESS]', hours: '[CUSTOMER SUPPORT HOURS]',
  areas: '[DELIVERY AREAS]', dispatch: '[DISPATCH TIME]', delivery: '[DELIVERY TIMELINE]', charges: '[SHIPPING CHARGES]',
  returnPeriod: '[RETURN PERIOD]', refund: '[REFUND METHOD AND TIMELINE]',
  retention: '[DATA RETENTION PERIOD]', grievance: '[GRIEVANCE OFFICER NAME AND CONTACT]', law: '[GOVERNING LAW AND JURISDICTION]',
  updated: '[LAST UPDATED DATE]',
  review: '[DRAFT: have a qualified professional review this page, then delete this line]', // set to '' to hide
}

type Page = { title: string; policy?: boolean; contact?: boolean; sections: [string, string[]][] }
export const PAGES: Record<string, Page> = {
  '/about': { title: 'About Us', sections: [
    ['TAILORBIRD', ['TAILORBIRD is a premium men’s fashion brand, offering clothing, shoes and accessories.']],
    ['Our story', ['[YOUR BRAND STORY: who founded TAILORBIRD, when, and why]']],
    ['What we stand for', ['[YOUR BRAND VALUES: design approach, fabrics, craftsmanship]']],
    ['Shop the collection', ['Explore New Arrivals, Clothing, Shoes and Accessories from the menu.']]] },
  '/contact': { title: 'Contact Us', contact: true, sections: [
    ['We are here to help', ['For questions about an order, sizing, shipping or returns, please get in touch. Quote your order number, which you can find under My orders in your account.']]] },
  '/shipping': { title: 'Shipping and Delivery Policy', policy: true, sections: [
    ['Where we deliver', [B.areas]],
    ['Dispatch and delivery times', [`Orders are dispatched within ${B.dispatch}. Delivery usually takes ${B.delivery}.`]],
    ['Shipping charges', [B.charges]],
    ['Tracking your order', ['You can follow the status of each order under My orders in your account.']],
    ['Delivery address', ['Please check your delivery address before you pay.', '[ADDRESS CHANGE POLICY: can an address be changed after ordering, and until when?]']],
    ['Delays, damage and lost parcels', ['[YOUR POLICY FOR DELAYED, DAMAGED OR LOST PARCELS]']]] },
  '/returns': { title: 'Returns and Refunds Policy', policy: true, sections: [
    ['Return period', [B.returnPeriod]],
    ['Items eligible for return', ['[CONDITIONS: for example unworn, tags attached, original packaging, and any items that cannot be returned]']],
    ['How to start a return', ['[STEPS TO REQUEST A RETURN]', `Contact us at ${B.email}.`]],
    ['Refunds', [B.refund]],
    ['Exchanges', ['[EXCHANGE POLICY]']],
    ['Damaged or incorrect items', ['[YOUR POLICY FOR DAMAGED OR INCORRECT ITEMS]']],
    ['Cancelling an order', ['[ORDER CANCELLATION POLICY]']]] },
  '/privacy': { title: 'Privacy Policy', policy: true, sections: [
    ['Who we are', [`This website is operated by ${B.legalName} (“TAILORBIRD”).`]],
    ['Information we collect', ['Account details: your name, email address and phone number. Your password is handled by our sign-in provider.',
      'Delivery details: the addresses you save and the addresses you use for orders.',
      'Order details: the items you buy, amounts, and the status of your order and payment.',
      'Cart and wishlist: kept in your browser, and saved to your account when you are signed in.']],
    ['Payments', ['Card, UPI and other payment details are entered in Razorpay’s payment window and processed by Razorpay. We do not collect them on this website. We keep Razorpay’s order and payment reference numbers with your order.']],
    ['How we use your information', ['To create and manage your account, process and deliver orders, take payment, and answer your questions.', '[ANY OTHER USES, for example marketing emails, and how customers can opt out]']],
    ['Browser storage', ['We use your browser’s local storage to keep your cart and wishlist and to keep you signed in.']],
    ['Who we share it with', ['Razorpay, for payments, and the hosting, database and authentication services that run this website.', '[LIST YOUR SERVICE PROVIDERS, delivery partners and any others]']],
    ['How long we keep it', [B.retention]],
    ['Your choices', ['[HOW CUSTOMERS CAN ACCESS, CORRECT OR DELETE THEIR DATA]', `Contact us at ${B.email}.`]],
    ['Grievances', [B.grievance]],
    ['Changes to this policy', [`Last updated: ${B.updated}`]]] },
  '/terms': { title: 'Terms and Conditions', policy: true, sections: [
    ['About these terms', [`By using this website you agree to these terms. The website is operated by ${B.legalName} (“TAILORBIRD”).`]],
    ['Your account', ['You are responsible for keeping your sign-in details secure and for the accuracy of the information you give us.']],
    ['Products and prices', ['Prices are shown in Indian rupees (₹). Availability depends on stock.', '[POLICY ON PRICING ERRORS AND ITEMS THAT BECOME UNAVAILABLE]']],
    ['Orders and payment', ['An order is confirmed once your payment has been verified. Payments are processed by Razorpay.']],
    ['Shipping, returns and refunds', ['Please read our Shipping and Delivery Policy and our Returns and Refunds Policy.']],
    ['Intellectual property', ['[YOUR NOTICE ABOUT BRAND, IMAGES AND CONTENT OWNERSHIP]']],
    ['Limitation of liability', ['[YOUR LIMITATION OF LIABILITY WORDING]']],
    ['Governing law', [B.law]],
    ['Changes to these terms', [`Last updated: ${B.updated}`]]] },
}
export const FOOTER: [string, string][] = [['About Us', '/about'], ['Contact Us', '/contact'], ['Shipping and Delivery', '/shipping'], ['Returns and Refunds', '/returns'], ['Privacy Policy', '/privacy'], ['Terms and Conditions', '/terms']]

// text in [square brackets] is highlighted so unfinished placeholders are easy to spot
const Txt = ({ t }: { t: string }) => <>{t.split(/(\[[^\]]+\])/).map((s, i) => s.startsWith('[') ? <mark key={i} className="bg-yellow-200 text-black px-1">{s}</mark> : s)}</>
const Detail = ({ label, value, href }: { label: string; value: string; href?: string }) => <div className="border-t border-black/10 py-4 sm:flex sm:gap-8">
  <dt className="sm:w-40 text-sm uppercase tracking-widest mb-1">{label}</dt>
  <dd>{href && !value.startsWith('[') ? <a href={href} className="underline">{value}</a> : <Txt t={value} />}</dd></div>

export function InfoPage({ page }: { page: Page }) {
  useEffect(() => {
    document.title = `${page.title} | TAILORBIRD`
    return () => { document.title = 'TAILORBIRD | Premium Men’s Fashion' }
  }, [page])
  return <main className="max-w-3xl mx-auto px-5 py-16 sm:py-24">
    <h1 className="font-display text-4xl sm:text-6xl">{page.title}</h1>
    <div className="h-px bg-black/20 my-8" />
    {page.policy && <p className="mb-8 text-sm">{B.review && <><Txt t={B.review} /><br /></>}Last updated: <Txt t={B.updated} /></p>}
    {page.sections.map(([h, ps]) => <section key={h} className="mb-10">
      <h2 className="font-display text-2xl mb-3">{h}</h2>
      {ps.map((t, i) => <p key={i} className="leading-relaxed mb-3"><Txt t={t} /></p>)}
    </section>)}
    {page.contact && <dl className="mb-12">
      <Detail label="Email" value={B.email} href={`mailto:${B.email}`} />
      <Detail label="Phone" value={B.phone} href={`tel:${B.phone.replace(/\s/g, '')}`} />
      <Detail label="Address" value={B.address} />
      <Detail label="Support hours" value={B.hours} />
    </dl>}
    <Link to="/" className="btn">Continue Shopping</Link>
  </main>
}
