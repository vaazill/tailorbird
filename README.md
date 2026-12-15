# TAILORBIRD, phase 1

Included: storefront (published products only, empty state, search, price sorting, product page), admin login, product add/edit/delete/publish, photo upload, stock by size and colour, database security (RLS).

Not built yet: checkout, Razorpay, orders, customer management, coupons, store settings, size/colour/price/availability filters, size guide, related products, featured collections, category management screen, newsletter, footer pages.

## Setup (works from an iPad)
1. Upload all these files to the top level of a private GitHub repository.
2. In a new Supabase project, run all of `schema.sql` once in the SQL Editor.
3. Add your own user (auto-confirm).
4. Make it the admin (replace YOUR_EMAIL):

```sql
insert into user_roles(user_id, role)
select id, 'admin' from auth.users where email = 'YOUR_EMAIL';
```

5. In Netlify, import the repository and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (use the publishable key, never the secret one). Deploy.
6. Admin is at `/admin/login`.

Note: photo files are reachable by anyone who has their exact link, including photos of drafts.

## Customer accounts
0. Authentication > URL Configuration > Redirect URLs: add `https://YOUR-SITE.netlify.app/**` so confirmation emails can return customers to checkout.
1. In Supabase SQL Editor, run all of `accounts.sql` once.
2. Authentication: make sure sign-ups are ON (customers register themselves; they never get admin access).
3. Authentication > URL Configuration: set Site URL to your Netlify address, so confirmation emails link back to your store.
4. For real customers, add custom SMTP under Authentication; Supabase's built-in email sender allows very few emails per hour.

## Orders and Razorpay payments (test mode first)
**Supabase**
1. SQL Editor: run all of `orders.sql` once.
2. Edge Functions > Deploy a new function > Via Editor. Name it exactly `payments`. Paste all of `payments-function.txt`. Deploy.
3. Open that function's settings and turn **Verify JWT** OFF (Razorpay cannot send a login; the function checks customers itself).
4. Edge Functions > Secrets: add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` (a long random string you invent). Supabase supplies the service key to the function automatically. Never put any of these in GitHub or Netlify.

**Razorpay (Test Mode)**
1. At razorpay.com, switch the dashboard to Test Mode. Account & Settings > API Keys > Generate Test Key. Copy the Key Id and Secret (shown once) into the Supabase secrets above.
2. Account & Settings > Webhooks > Add. URL: `https://YOUR-PROJECT-REF.supabase.co/functions/v1/payments`. Secret: the same `RAZORPAY_WEBHOOK_SECRET`. Events: `payment.captured`, `payment.failed`, `refund.processed`.
3. Keep payment capture on automatic (Settings > Payment Capture).
4. Pay with Razorpay's test details (card 4111 1111 1111 1111, any future expiry and CVV, or UPI `success@razorpay`; `failure@razorpay` fails).

**GitHub / Netlify**
Upload the changed files to GitHub, replacing old ones. Netlify redeploys. No new Netlify variables are needed.

**Going live later:** generate Live keys, replace the three Supabase secrets, add a Live-mode webhook, and complete Razorpay's business verification.
