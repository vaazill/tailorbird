create table profiles(id uuid primary key references auth.users on delete cascade, full_name text not null default '', phone text not null default '', created_at timestamptz default now());
create function handle_new_user() returns trigger language plpgsql security definer set search_path='' as
$$ begin insert into public.profiles(id,full_name) values(new.id, coalesce(new.raw_user_meta_data->>'full_name','')); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();
insert into profiles(id) select id from auth.users on conflict do nothing;

create table addresses(id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
 name text not null, phone text not null check(phone ~ '^[6-9][0-9]{9}$'), line1 text not null, street text not null, city text not null, state text not null,
 pin text not null check(pin ~ '^[1-9][0-9]{5}$'), country text not null default 'India', is_default boolean not null default false, created_at timestamptz default now());
create unique index on addresses(user_id) where is_default;
create index on addresses(user_id);
create table wishlist_items(user_id uuid not null references auth.users on delete cascade, product_id uuid not null references products on delete cascade, created_at timestamptz default now(), primary key(user_id,product_id));
create table cart_items(user_id uuid not null references auth.users on delete cascade, product_id uuid not null references products on delete cascade, size text not null, color text not null, qty int not null check(qty>0), primary key(user_id,product_id,size,color));

alter table profiles enable row level security;
alter table addresses enable row level security;
alter table wishlist_items enable row level security;
alter table cart_items enable row level security;
create policy own on profiles for all to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy admin_read on profiles for select to authenticated using(is_admin());
create policy own on addresses for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy own on wishlist_items for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy own on cart_items for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
grant select,insert,update,delete on profiles,addresses,wishlist_items,cart_items to authenticated;

-- replaces the signed-in customer's saved bag in one transaction (runs as the caller, so RLS applies)
create function sync_bag(wish uuid[], cart jsonb) returns void language plpgsql set search_path=public as $$
begin
 delete from wishlist_items where user_id=auth.uid();
 insert into wishlist_items(user_id,product_id) select distinct auth.uid(),x from unnest(wish) x where exists(select 1 from products where id=x);
 delete from cart_items where user_id=auth.uid();
 insert into cart_items(user_id,product_id,size,color,qty) select auth.uid(),c.product_id,c.size,c.color,c.qty
  from jsonb_to_recordset(cart) c(product_id uuid,size text,color text,qty int) where c.qty>0 and exists(select 1 from products where id=c.product_id) on conflict do nothing;
end $$;
