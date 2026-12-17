-- Tailorbird category management extension.
-- Safe to run on the existing schema: adds columns only when missing.

alter table public.categories
  add column if not exists description text not null default '',
  add column if not exists image_path text,
  add column if not exists active boolean not null default true;

-- Keep existing category order; new categories can be assigned a position in Admin.
update public.categories set position = 0 where position is null;
alter table public.categories alter column position set default 0;

-- Public category images; writes remain admin-only through storage policies.
insert into storage.buckets (id, name, public)
values ('categories', 'categories', true)
on conflict (id) do update set public = true;

-- Publicly readable images for active storefront category cards.
drop policy if exists tailorbird_categories_public_read on storage.objects;
create policy tailorbird_categories_public_read
on storage.objects for select
to anon, authenticated
using (bucket_id = 'categories');

-- Only authenticated Tailorbird admins may upload, replace or delete category images.
drop policy if exists tailorbird_categories_admin_manage on storage.objects;
create policy tailorbird_categories_admin_manage
on storage.objects for all
to authenticated
using (bucket_id = 'categories' and public.is_admin())
with check (bucket_id = 'categories' and public.is_admin());

-- Existing categories are retained. Existing read policy remains in place.
-- The storefront should filter active = true when category navigation is implemented.
