create sequence order_seq start 1001;
create table orders(
 id uuid primary key default gen_random_uuid(),
 order_no text unique not null default 'TB-'||nextval('order_seq'),
 user_id uuid not null references auth.users,
 customer_name text not null, email text not null, address jsonb not null,
 subtotal numeric(10,2) not null, shipping numeric(10,2) not null default 0, total numeric(10,2) not null check(total>0),
 status text not null default 'pending' check(status in('pending','confirmed','processing','shipped','delivered','cancelled','returned')),
 payment_status text not null default 'pending' check(payment_status in('pending','paid','failed','refunded')),
 razorpay_order_id text unique, razorpay_payment_id text unique, client_ref text unique, note text,
 created_at timestamptz not null default now(), paid_at timestamptz);
create table order_items(
 id uuid primary key default gen_random_uuid(), order_id uuid not null references orders on delete cascade,
 product_id uuid references products on delete set null, name text not null, image text,
 size text not null, color text not null, qty int not null check(qty>0), unit_price numeric(10,2) not null);
create index on orders(user_id,created_at desc);
create index on order_items(order_id);

alter table orders enable row level security;
alter table order_items enable row level security;
create policy own on orders for select to authenticated using(user_id=auth.uid());
create policy admin_read on orders for select to authenticated using(is_admin());
create policy admin_status on orders for update to authenticated using(is_admin()) with check(is_admin());
create policy read on order_items for select to authenticated using(exists(select 1 from orders o where o.id=order_id));
-- the browser can only READ orders, and admins can change ONLY the status column. Orders are created by the server.
grant select on orders,order_items to authenticated;
grant update(status) on orders to authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- marks an order paid and reduces stock exactly once; only the server (service_role) can call it
create function mark_paid(oid uuid,pid text) returns boolean language plpgsql security definer set search_path=public as $$
declare o orders; i record; short text:='';
begin
 select * into o from orders where id=oid for update;
 if not found or o.payment_status='paid' then return false; end if;
 for i in select * from order_items where order_id=oid loop
  update product_variants set stock=stock-i.qty where product_id=i.product_id and size=i.size and color=i.color and stock>=i.qty;
  if not found then short:=short||i.name||' '||i.size||'/'||i.color||'; '; end if;
 end loop;
 update orders set payment_status='paid',razorpay_payment_id=pid,paid_at=now(),
  status=case when short='' then 'confirmed' else 'pending' end,
  note=case when short='' then null else 'Stock shortage, review or refund: '||short end where id=oid;
 return true;
end $$;
revoke execute on function mark_paid(uuid,text) from public,anon,authenticated;
grant execute on function mark_paid(uuid,text) to service_role;
