-- Tailorbird collections: independent from product categories.
create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text not null default '',
  image_path text,
  active boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.collection_products (
  collection_id uuid not null references public.collections(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  primary key (collection_id, product_id)
);

alter table public.collections enable row level security;
alter table public.collection_products enable row level security;

drop policy if exists "Public can view active collections" on public.collections;
create policy "Public can view active collections" on public.collections
  for select using (active = true or public.is_admin());

drop policy if exists "Admins manage collections" on public.collections;
create policy "Admins manage collections" on public.collections
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public can view products in active collections" on public.collection_products;
create policy "Public can view products in active collections" on public.collection_products
  for select using (exists (
    select 1 from public.collections c where c.id = collection_id and c.active = true
  ));

drop policy if exists "Admins manage collection products" on public.collection_products;
create policy "Admins manage collection products" on public.collection_products
  for all using (public.is_admin()) with check (public.is_admin());

create index if not exists collections_active_position_idx on public.collections(active, position);
create index if not exists collection_products_product_idx on public.collection_products(product_id);
