create table user_roles(user_id uuid primary key references auth.users on delete cascade, role text not null check(role='admin'), created_at timestamptz default now());
create function is_admin() returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.user_roles where user_id=auth.uid() and role='admin') $$;
create table categories(id uuid primary key default gen_random_uuid(), name text unique not null, position int default 0, created_at timestamptz default now());
insert into categories(name,position) select * from unnest(array['T-Shirts','Shirts','Trousers','Jeans','Jackets','Knitwear','Hoodies','Shoes','Accessories']) with ordinality;
create table products(
 id uuid primary key default gen_random_uuid(), name text not null, sku text unique not null,
 description text not null default '', material text not null default '',
 category_id uuid not null references categories,
 price numeric(10,2) not null check(price>0), sale_price numeric(10,2) check(sale_price>0 and sale_price<price),
 is_featured boolean not null default false, is_new boolean not null default false, is_sale boolean not null default false,
 status text not null default 'draft' check(status in('draft','published')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table product_images(id uuid primary key default gen_random_uuid(), product_id uuid not null references products on delete cascade, path text not null, position int not null);
create table product_variants(id uuid primary key default gen_random_uuid(), product_id uuid not null references products on delete cascade, size text not null, color text not null, stock int not null check(stock>=0), unique(product_id,size,color));
create index on products(status,created_at desc);
create index on products(category_id);
create index on product_images(product_id);

alter table user_roles enable row level security;
alter table categories enable row level security;
alter table products enable row level security;
alter table product_images enable row level security;
alter table product_variants enable row level security;
create policy own on user_roles for select using(user_id=auth.uid());
create policy read on categories for select using(true);
create policy read on products for select using(status='published');
create policy read on product_images for select using(exists(select 1 from products p where p.id=product_id));
create policy read on product_variants for select using(exists(select 1 from products p where p.id=product_id));
create policy admin on categories for all to authenticated using(is_admin()) with check(is_admin());
create policy admin on products for all to authenticated using(is_admin()) with check(is_admin());
create policy admin on product_images for all to authenticated using(is_admin()) with check(is_admin());
create policy admin on product_variants for all to authenticated using(is_admin()) with check(is_admin());
grant select on categories,products,product_images,product_variants to anon,authenticated;
grant select on user_roles to authenticated;
grant insert,update,delete on categories,products,product_images,product_variants to authenticated;

-- atomic save; runs as the caller, so RLS still applies
create function save_product(pid uuid,p jsonb,imgs text[],vars jsonb) returns void language plpgsql set search_path=public as $$
begin
 insert into products(id,name,sku,description,material,category_id,price,sale_price,is_featured,is_new,is_sale,status)
 select pid,name,sku,description,material,category_id,price,sale_price,is_featured,is_new,is_sale,status from jsonb_populate_record(null::products,p)
 on conflict(id) do update set (name,sku,description,material,category_id,price,sale_price,is_featured,is_new,is_sale,status,updated_at)
 =(excluded.name,excluded.sku,excluded.description,excluded.material,excluded.category_id,excluded.price,excluded.sale_price,excluded.is_featured,excluded.is_new,excluded.is_sale,excluded.status,now());
 delete from product_images where product_id=pid;
 insert into product_images(product_id,path,position) select pid,x,n from unnest(imgs) with ordinality t(x,n);
 delete from product_variants where product_id=pid;
 insert into product_variants(product_id,size,color,stock) select pid,size,color,stock from jsonb_to_recordset(vars) v(size text,color text,stock int);
end $$;

insert into storage.buckets(id,name,public) values('products','products',true);
create policy tb_admin on storage.objects for all to authenticated using(bucket_id='products' and is_admin()) with check(bucket_id='products' and is_admin());
