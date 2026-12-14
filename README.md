# TAILORBIRD, phase 1

Included: storefront (published products only, empty state, search, price sorting, product page), admin login, product add/edit/delete/publish, photo upload, stock by size and colour, database security (RLS).

Not built yet: bag, checkout, Razorpay, customer accounts, wishlist, orders, customer management, coupons, store settings, size/colour/price/availability filters, size guide, related products, featured collections, category management screen, newsletter, footer pages.

## Setup (works from an iPad)
1. Upload all these files to the top level of a private GitHub repository.
2. In a new Supabase project, run all of `schema.sql` once in the SQL Editor.
3. Turn off new user sign-ups, then add your own user (auto-confirm).
4. Make it the admin (replace YOUR_EMAIL):

```sql
insert into user_roles(user_id, role)
select id, 'admin' from auth.users where email = 'YOUR_EMAIL';
```

5. In Netlify, import the repository and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (use the publishable key, never the secret one). Deploy.
6. Admin is at `/admin/login`.

Note: photo files are reachable by anyone who has their exact link, including photos of drafts.
