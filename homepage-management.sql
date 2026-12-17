-- Tailorbird homepage section settings
-- Run in Supabase SQL Editor. Existing sale banner settings are preserved.
alter table public.store_settings
  add column if not exists homepage_sections jsonb not null default '{}'::jsonb;

-- Ensure the singleton settings row exists.
insert into public.store_settings (id) values (1)
on conflict (id) do nothing;

-- Homepage section images use the existing public store-banners bucket.
insert into storage.buckets (id, name, public)
values ('store-banners', 'store-banners', true)
on conflict (id) do update set public = true;

-- Existing storage policies from category-filters.sql are reused.
