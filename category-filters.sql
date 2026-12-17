-- Tailorbird category-specific product filters
-- Safe to run after category-management.sql and sale-filters.sql.

-- Keep the existing sale banner settings used by the current Admin and Shop.
create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  sale_banner_path text,
  sale_banner_active boolean not null default false
);
insert into public.store_settings (id) values (1) on conflict (id) do nothing;
alter table public.store_settings enable row level security;
drop policy if exists store_settings_public_read on public.store_settings;
create policy store_settings_public_read on public.store_settings for select to anon, authenticated using (true);
drop policy if exists store_settings_admin_write on public.store_settings;
create policy store_settings_admin_write on public.store_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.store_settings to anon, authenticated;
grant insert, update on public.store_settings to authenticated;

-- One JSON object per product, e.g. {"Design":"Striped","Neck Style":"Chinese Collar"}.
alter table public.products add column if not exists product_attributes jsonb not null default '{}'::jsonb;

create table if not exists public.category_filter_groups (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  name text not null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique(category_id, name)
);
create table if not exists public.category_filter_options (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.category_filter_groups(id) on delete cascade,
  label text not null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique(group_id, label)
);

alter table public.category_filter_groups enable row level security;
alter table public.category_filter_options enable row level security;
drop policy if exists category_filter_groups_public_read on public.category_filter_groups;
create policy category_filter_groups_public_read on public.category_filter_groups for select to anon, authenticated using (true);
drop policy if exists category_filter_groups_admin_write on public.category_filter_groups;
create policy category_filter_groups_admin_write on public.category_filter_groups for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists category_filter_options_public_read on public.category_filter_options;
create policy category_filter_options_public_read on public.category_filter_options for select to anon, authenticated using (true);
drop policy if exists category_filter_options_admin_write on public.category_filter_options;
create policy category_filter_options_admin_write on public.category_filter_options for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.category_filter_groups, public.category_filter_options to anon, authenticated;
grant insert, update, delete on public.category_filter_groups, public.category_filter_options to authenticated;

-- Sale banner storage bucket used by Store settings.
insert into storage.buckets (id, name, public)
values ('store-banners', 'store-banners', true)
on conflict (id) do update set public = true;
drop policy if exists store_banners_public_read on storage.objects;
create policy store_banners_public_read on storage.objects for select to anon, authenticated using (bucket_id = 'store-banners');
drop policy if exists store_banners_admin_manage on storage.objects;
create policy store_banners_admin_manage on storage.objects for all to authenticated using (bucket_id = 'store-banners' and public.is_admin()) with check (bucket_id = 'store-banners' and public.is_admin());
