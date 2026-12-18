import { useEffect } from 'react'
import { Link } from 'react-router-dom'

const SUPPORT_PHONE = '9947220191'
const SUPPORT_EMAIL = 'support.tailorbird@gmail.com'
const LAST_UPDATED = '18 December 2026'

type Page = { title: string; policy?: boolean; contact?: boolean; sections: [string, string[]][] }

export const PAGES: Record<string, Page> = {
  '/about': { title: 'About Tailorbird', sections: [
    ['Contemporary menswear', ['Tailorbird is a menswear store based in Thalassery, Kerala, bringing together clothing, footwear and accessories for men. We believe getting dressed should feel straightforward, confident and personal.']],
    ['Our approach', ['We focus on versatile styles for everyday wear and occasions, with collections chosen to help you build a wardrobe that feels like you.']],
    ['Find your style', ['Explore the latest arrivals, browse our collections and discover pieces selected for the modern man.']],
  ]},
  '/contact': { title: 'Contact Us', contact: true, sections: [
    ['We are here to help', ['Need help choosing a size, have a question about a product or want an update on an order? Contact our team by phone or email. Please keep your order number handy when asking about an existing order.']],
    ['Order support', ['You can also sign in to your account and visit My Orders to check the latest status of your purchase.']],
  ]},
  '/shipping': { title: 'Shipping & Delivery', policy: true, sections: [
    ['Order processing', ['Orders are processed after payment is successfully confirmed. Processing and dispatch may take time depending on product availability, order volume and service conditions.']],
    ['Delivery availability and timelines', ['Delivery availability and the estimated delivery timeline depend on the delivery PIN code and the courier service available for your address. Where available, the estimate will be shown during checkout or communicated by the store.']],
    ['Shipping charges', ['Any applicable shipping charge will be displayed before you complete payment. Please review the order total at checkout.']],
    ['Tracking your order', ['Sign in to your Tailorbird account and open My Orders to view the latest order status. For help, contact us with your order number.']],
    ['Delivery details', ['Please check that your name, phone number and complete delivery address are correct before placing your order. If you need to request a change after ordering, contact us as soon as possible. Changes cannot be guaranteed once an order has been processed or dispatched.']],
    ['Delivery issues', ['If a parcel appears delayed, damaged or incorrectly delivered, contact us promptly with your order number and relevant details so the store can review the issue.']],
  ]},
  '/returns': { title: 'Returns & Refunds', policy: true, sections: [
    ['General policy', ['All purchases are final. Tailorbird does not offer returns or refunds as a standard service. Please review the product details, size information and order summary carefully before placing your order.']],
    ['Sizing concerns', ['If you have a genuine sizing concern, contact the store before taking any action with the item. Each request is reviewed manually. Contacting the store does not guarantee an exchange, return or refund.']],
    ['Damaged or defective products', ['If an item arrives damaged or defective, contact us promptly with your order number, a description of the issue and clear photographs where possible. The store will review the case individually and advise you of the next steps.']],
    ['How to contact us', ['Use the phone number or email on our Contact Us page and include your order number. Please wait for instructions from the store before sending any item back.']],
  ]},
  '/privacy': { title: 'Privacy Policy', policy: true, sections: [
    ['Who we are', ['This website is operated under the Tailorbird name. For privacy questions, contact us using the details on our Contact Us page.']],
    ['Information we collect', ['When you use the website, we may process information you provide, such as your name, email address, phone number, account details, delivery addresses and messages to customer support. We also process order details, including products purchased, order value, payment references and order status.']],
    ['How we use information', ['We use information to create and manage accounts, process orders and payments, arrange delivery, provide customer support, maintain website security and meet applicable legal obligations.']],
    ['Payments', ['Payments are handled through the payment service provider shown at checkout. Payment credentials are entered into that provider’s payment flow. Tailorbird receives payment status and transaction references needed to manage your order.']],
    ['Cookies and browser storage', ['The website may use browser storage and similar technologies to support essential features such as your cart, wishlist, account session and website functionality.']],
    ['Sharing information', ['Information may be shared with service providers that help operate the website, process payments, provide hosting and database services, authenticate accounts or deliver orders. Information is shared only as reasonably needed for these purposes or as required by law.']],
    ['Security and retention', ['Reasonable steps are taken to protect information. Information is retained only for as long as needed for the purposes described above, including order administration, support, accounting and legal requirements. No online service can guarantee absolute security.']],
    ['Your choices', ['You may contact us to request access to or correction of personal information associated with your account, subject to applicable law and verification. Some information may need to be retained to complete transactions or meet legal obligations.']],
    ['Policy updates', [`This policy may be updated from time to time. Last updated: ${LAST_UPDATED}.`]],
  ]},
  '/terms': { title: 'Terms & Conditions', policy: true, sections: [
    ['Using this website', ['By accessing or using the Tailorbird website, you agree to these terms. If you do not agree, please do not use the website.']],
    ['Accounts', ['You are responsible for providing accurate information and keeping your account credentials secure. Please notify us if you believe your account has been accessed without your permission.']],
    ['Products and availability', ['Product images are provided to help you understand the item. Colours may appear differently depending on your screen. Product availability, sizes and stock may change without notice.']],
    ['Prices and orders', ['Prices are displayed in Indian rupees unless stated otherwise. Applicable charges will be shown before payment. An order is accepted after the payment has been successfully verified and the store has processed the order. If an item becomes unavailable or an obvious pricing or listing error occurs, the store will contact the customer to resolve the issue in accordance with applicable law.']],
    ['Payments', ['Payments are processed by the payment provider presented at checkout. Orders are subject to successful payment verification. Do not share your payment PIN, password or one-time password with anyone.']],
    ['Shipping and final sale policy', ['Delivery availability and timelines depend on the delivery location and courier service. All purchases are final under the Tailorbird Returns & Refunds Policy, subject to applicable consumer rights and the store’s manual review of genuine sizing concerns or damaged or defective items.']],
    ['Website content', ['Website text, photographs, graphics, logos and other content are owned by or used with permission by their respective rights holders. They may not be copied or reused commercially without permission.']],
    ['Acceptable use', ['You agree not to misuse the website, interfere with its operation, attempt unauthorised access or submit false or misleading information.']],
    ['Applicable law', ['These terms are subject to the laws applicable in India. Nothing in these terms limits rights that cannot lawfully be excluded.']],
    ['Updates', [`We may update these terms when our services or legal requirements change. Continued use of the website after an update means you accept the revised terms. Last updated: ${LAST_UPDATED}.`]],
  ]},
}

export const FOOTER: [string, string][] = [
  ['About Us', '/about'], ['Contact Us', '/contact'],
  ['Shipping & Delivery', '/shipping'], ['Returns & Refunds', '/returns'],
  ['Privacy Policy', '/privacy'], ['Terms & Conditions', '/terms'],
]

export function InfoPage({ page }: { page: Page }) {
  useEffect(() => {
    document.title = `${page.title} | TAILORBIRD`
    return () => { document.title = 'TAILORBIRD | Contemporary Menswear' }
  }, [page])
  return <main className="max-w-3xl mx-auto px-5 py-16 sm:py-24">
    <h1 className="font-display text-4xl sm:text-6xl">{page.title}</h1>
    <div className="h-px bg-black/20 my-8" />
    {page.policy && <p className="mb-8 text-sm opacity-70">Last updated: {LAST_UPDATED}</p>}
    {page.sections.map(([heading, paragraphs]) => <section key={heading} className="mb-10">
      <h2 className="font-display text-2xl mb-3">{heading}</h2>
      {paragraphs.map((paragraph, i) => <p key={i} className="leading-relaxed mb-3">{paragraph}</p>)}
    </section>)}
    {page.contact && <div className="border-t border-black/10 mt-8">
      <div className="border-b border-black/10 py-4 sm:flex sm:gap-8"><div className="sm:w-40 text-sm uppercase tracking-widest mb-1">Phone / WhatsApp</div><a className="underline" href={`https://wa.me/91${SUPPORT_PHONE}`}>+91 {SUPPORT_PHONE}</a></div>
      <div className="border-b border-black/10 py-4 sm:flex sm:gap-8"><div className="sm:w-40 text-sm uppercase tracking-widest mb-1">Email</div><a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></div>
    </div>}
    <Link to="/" className="btn inline-block mt-10">Continue Shopping</Link>
  </main>
}
