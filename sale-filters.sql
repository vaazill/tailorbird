-- Tailorbird: simple sale banner and category filter settings.
create table if not exists public.store_settings (
  id integer primary key check (id = 1),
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

create table if not exists public.category_filter_settings (
  category_id uuid not null references public.categories(id) on delete cascade,
  filter_key text not null check (filter_key in ('size','color','material','availability')),
  enabled boolean not null default false,
  primary key (category_id, filter_key)
);
alter table public.category_filter_settings enable row level security;
drop policy if exists category_filter_public_read on public.category_filter_settings;
create policy category_filter_public_read on public.category_filter_settings for select to anon, authenticated using (true);
drop policy if exists category_filter_admin_write on public.category_filter_settings;
create policy category_filter_admin_write on public.category_filter_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.category_filter_settings to anon, authenticated;
grant insert, update, delete on public.category_filter_settings to authenticated;

insert into storage.buckets (id, name, public) values ('store-banners','store-banners',true) on conflict (id) do update set public = true;
drop policy if exists store_banners_public_read on storage.objects;
create policy store_banners_public_read on storage.objects for select to anon, authenticated using (bucket_id = 'store-banners');
drop policy if exists store_banners_admin_manage on storage.objects;
create policy store_banners_admin_manage on storage.objects for all to authenticated using (bucket_id = 'store-banners' and public.is_admin()) with check (bucket_id = 'store-banners' and public.is_admin());
