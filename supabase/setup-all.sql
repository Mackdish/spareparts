-- Clean Spares: complete database setup. Paste into Supabase → SQL Editor → Run (fresh project).
-- =====================================================================
-- Clean Spares – initial schema
-- Tables: categories, brands, vehicles, products, product_trade_prices,
-- product_fitment, orders, order_items, order_status_history,
-- part_requests, profiles, trade_applications, saved_vehicles,
-- addresses, promo_codes
-- =====================================================================

create extension if not exists pg_trgm;

-- ---------- Profiles & roles ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  email text,
  role text not null default 'customer' check (role in ('customer','trade','admin')),
  business_name text,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_trade() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('trade','admin'));
$$;

-- Create a profile row for every new auth user
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, phone, full_name)
  values (new.id, new.email, new.phone, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Stop non-admins from promoting themselves. Direct SQL (no JWT) is allowed so you can
-- create the first admin from the Supabase SQL editor.
create or replace function public.guard_profile_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'Only admins can change roles';
  end if;
  return new;
end $$;

create trigger profiles_guard_role before update on public.profiles
for each row execute function public.guard_profile_role();

-- ---------- Catalogue ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text,
  image text,
  sort_order int not null default 0
);

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  logo_url text
);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  make text not null,
  model text not null,
  year_from int not null,
  year_to int not null,
  engine text not null,
  chassis_code text not null,
  check (year_to >= year_from)
);
create index vehicles_make_model_idx on public.vehicles (make, model);
create index vehicles_chassis_idx on public.vehicles (upper(chassis_code) text_pattern_ops);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  part_number text unique not null,
  oem_numbers text[] not null default '{}',
  brand_id uuid references public.brands(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  grade text not null check (grade in ('genuine','oem','budget')),
  description text,
  specs jsonb not null default '{}'::jsonb,
  price numeric(12,2) not null check (price >= 0),
  compare_at_price numeric(12,2),
  stock_qty int not null default 0,
  low_stock_threshold int not null default 5,
  images text[] not null default '{}',
  universal boolean not null default false,
  warranty_months int not null default 0,
  popularity int not null default 0,
  frequently_bought uuid[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products (category_id);
create index products_brand_idx on public.products (brand_id);
create index products_name_trgm on public.products using gin (name gin_trgm_ops);

-- Trade prices live in their own table so retail visitors can never read them.
create table public.product_trade_prices (
  product_id uuid primary key references public.products(id) on delete cascade,
  trade_price numeric(12,2) not null check (trade_price >= 0)
);

create table public.product_fitment (
  product_id uuid references public.products(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete cascade,
  notes text,
  primary key (product_id, vehicle_id)
);
create index product_fitment_vehicle_idx on public.product_fitment (vehicle_id);

-- ---------- Customers ----------
create table public.saved_vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  year int not null,
  nickname text,
  created_at timestamptz not null default now(),
  unique (user_id, vehicle_id, year)
);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'Home',
  county text not null,
  town text not null,
  landmark text,
  phone text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.trade_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  business_name text not null,
  contact_name text not null,
  phone text not null,
  email text,
  location text not null,
  kra_pin text,
  business_type text,
  monthly_volume text,
  notes text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

-- ---------- Orders ----------
create sequence public.order_number_seq start 10001;

create table public.promo_codes (
  code text primary key,
  kind text not null check (kind in ('percent','fixed')),
  value numeric(12,2) not null,
  min_subtotal numeric(12,2) not null default 0,
  active boolean not null default true,
  expires_at timestamptz
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null default ('CS' || nextval('public.order_number_seq')),
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  phone text not null,
  email text,
  delivery_method text not null check (delivery_method in ('pickup','boda','outskirts','courier')),
  delivery_fee numeric(12,2) not null default 0,
  county text,
  town text,
  landmark text,
  payment_method text not null check (payment_method in ('mpesa','cod')),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','refunded')),
  mpesa_checkout_request_id text,
  mpesa_receipt text,
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment','received','confirmed','packed','dispatched','delivered','cancelled')),
  subtotal numeric(12,2) not null,
  discount numeric(12,2) not null default 0,
  total numeric(12,2) not null,
  promo_code text,
  notes text,
  is_trade boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_user_idx on public.orders (user_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  part_number text not null,
  unit_price numeric(12,2) not null,
  quantity int not null check (quantity > 0),
  line_total numeric(12,2) not null
);
create index order_items_order_idx on public.order_items (order_id);

create table public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null,
  note text,
  created_at timestamptz not null default now()
);

create table public.part_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  make text not null,
  model text not null,
  year int,
  chassis_number text,
  description text not null,
  photo_path text,
  name text not null,
  phone text not null,
  email text,
  status text not null default 'new' check (status in ('new','quoted','won','lost')),
  quoted_price numeric(12,2),
  admin_notes text,
  created_at timestamptz not null default now()
);

-- ---------- Housekeeping triggers ----------
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();

create or replace function public.log_order_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into order_status_history (order_id, status) values (new.id, new.status);
  end if;
  return new;
end $$;
create trigger orders_status_log after insert or update of status on public.orders
for each row execute function public.log_order_status();

-- =====================================================================
-- place_order: prices, promo and delivery are computed HERE, never trusted
-- from the browser. Callable by guests (anon) and signed-in users.
-- payload: { customer_name, phone, email, delivery_method, county, town,
--            landmark, payment_method, promo_code, notes,
--            items: [{ product_id, quantity }] }
-- =====================================================================
create or replace function public.place_order(payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_trade boolean := public.is_trade();
  v_order orders%rowtype;
  v_item jsonb;
  v_prod record;
  v_qty int;
  v_price numeric;
  v_subtotal numeric := 0;
  v_discount numeric := 0;
  v_fee numeric;
  v_method text := payload->>'delivery_method';
  v_pay text := payload->>'payment_method';
  v_promo promo_codes%rowtype;
begin
  if jsonb_array_length(coalesce(payload->'items','[]'::jsonb)) = 0 then
    raise exception 'Cart is empty';
  end if;
  if coalesce(trim(payload->>'customer_name'),'') = '' or coalesce(trim(payload->>'phone'),'') = '' then
    raise exception 'Name and phone are required';
  end if;

  v_fee := case v_method when 'pickup' then 0 when 'boda' then 300 when 'outskirts' then 500 when 'courier' then 600 else null end;
  if v_fee is null then raise exception 'Invalid delivery method'; end if;
  if v_pay not in ('mpesa','cod') then raise exception 'Invalid payment method'; end if;
  if v_pay = 'cod' and v_method not in ('pickup','boda','outskirts') then
    raise exception 'Pay on delivery is only available for Nairobi orders';
  end if;

  insert into orders (user_id, customer_name, phone, email, delivery_method, delivery_fee, county, town, landmark,
                      payment_method, status, subtotal, total, notes, is_trade)
  values (auth.uid(), trim(payload->>'customer_name'), payload->>'phone', nullif(payload->>'email',''), v_method, v_fee,
          payload->>'county', payload->>'town', payload->>'landmark', v_pay,
          case when v_pay = 'mpesa' then 'awaiting_payment' else 'received' end,
          0, 0, nullif(payload->>'notes',''), v_trade)
  returning * into v_order;

  for v_item in select * from jsonb_array_elements(payload->'items') loop
    v_qty := greatest(1, least(99, (v_item->>'quantity')::int));
    select p.*, tp.trade_price into v_prod
      from products p left join product_trade_prices tp on tp.product_id = p.id
      where p.id = (v_item->>'product_id')::uuid and p.is_active for update of p;
    if not found then raise exception 'A product in your cart is no longer available'; end if;
    if v_prod.stock_qty < v_qty then raise exception '% has only % in stock', v_prod.name, v_prod.stock_qty; end if;
    v_price := case when v_trade and v_prod.trade_price is not null then v_prod.trade_price else v_prod.price end;
    insert into order_items (order_id, product_id, name, part_number, unit_price, quantity, line_total)
      values (v_order.id, v_prod.id, v_prod.name, v_prod.part_number, v_price, v_qty, v_price * v_qty);
    update products set stock_qty = stock_qty - v_qty, popularity = popularity + v_qty where id = v_prod.id;
    v_subtotal := v_subtotal + v_price * v_qty;
  end loop;

  if coalesce(payload->>'promo_code','') <> '' then
    select * into v_promo from promo_codes
      where upper(code) = upper(payload->>'promo_code') and active and (expires_at is null or expires_at > now());
    if found and v_subtotal >= v_promo.min_subtotal then
      v_discount := case when v_promo.kind = 'percent' then round(v_subtotal * v_promo.value / 100) else v_promo.value end;
      v_discount := least(v_discount, v_subtotal);
    end if;
  end if;

  update orders set subtotal = v_subtotal, discount = v_discount,
    promo_code = case when v_discount > 0 then upper(payload->>'promo_code') end,
    total = v_subtotal - v_discount + v_fee
  where id = v_order.id returning * into v_order;

  return jsonb_build_object('id', v_order.id, 'order_number', v_order.order_number, 'total', v_order.total,
                            'status', v_order.status, 'payment_method', v_order.payment_method, 'phone', v_order.phone);
end $$;

grant execute on function public.place_order(jsonb) to anon, authenticated;

-- Public order tracking: needs order number + matching phone (last 9 digits).
create or replace function public.track_order(p_order_number text, p_phone text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_order orders%rowtype;
begin
  select * into v_order from orders
   where upper(order_number) = upper(trim(p_order_number))
     and right(regexp_replace(phone, '\D', '', 'g'), 9) = right(regexp_replace(p_phone, '\D', '', 'g'), 9);
  if not found then return null; end if;
  return jsonb_build_object(
    'order_number', v_order.order_number, 'status', v_order.status, 'payment_status', v_order.payment_status,
    'payment_method', v_order.payment_method, 'delivery_method', v_order.delivery_method, 'total', v_order.total,
    'created_at', v_order.created_at, 'customer_name', split_part(v_order.customer_name, ' ', 1),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'quantity', quantity)), '[]') from order_items where order_id = v_order.id),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('status', status, 'at', created_at) order by created_at), '[]') from order_status_history where order_id = v_order.id)
  );
end $$;
grant execute on function public.track_order(text, text) to anon, authenticated;

-- Promo lookup without exposing the table
create or replace function public.check_promo(p_code text, p_subtotal numeric) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when p.code is null then null else jsonb_build_object(
    'code', p.code, 'kind', p.kind, 'value', p.value, 'min_subtotal', p.min_subtotal,
    'valid', p_subtotal >= p.min_subtotal) end
  from (select 1) x left join promo_codes p
    on upper(p.code) = upper(p_code) and p.active and (p.expires_at is null or p.expires_at > now());
$$;
grant execute on function public.check_promo(text, numeric) to anon, authenticated;

-- Admin: top sellers over N days
create or replace function public.top_selling(days int default 30, lim int default 5)
returns table (product_id uuid, name text, part_number text, qty bigint, revenue numeric)
language sql stable security definer set search_path = public as $$
  select oi.product_id, oi.name, oi.part_number, sum(oi.quantity), sum(oi.line_total)
  from order_items oi join orders o on o.id = oi.order_id
  where public.is_admin() and o.status <> 'cancelled' and o.created_at > now() - make_interval(days => days)
  group by 1,2,3 order by 4 desc limit lim;
$$;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.brands enable row level security;
alter table public.vehicles enable row level security;
alter table public.products enable row level security;
alter table public.product_trade_prices enable row level security;
alter table public.product_fitment enable row level security;
alter table public.saved_vehicles enable row level security;
alter table public.addresses enable row level security;
alter table public.trade_applications enable row level security;
alter table public.promo_codes enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.part_requests enable row level security;

-- Profiles
create policy "own profile read" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "own profile update" on public.profiles for update using (id = auth.uid() or public.is_admin());

-- Public catalogue (read), admin write
create policy "catalog read" on public.categories for select using (true);
create policy "catalog read" on public.brands for select using (true);
create policy "catalog read" on public.vehicles for select using (true);
create policy "catalog read" on public.product_fitment for select using (true);
create policy "catalog read" on public.products for select using (is_active or public.is_admin());
create policy "trade read" on public.product_trade_prices for select using (public.is_trade());

create policy "admin write" on public.categories for all using (public.is_admin()) with check (public.is_admin());
create policy "admin write" on public.brands for all using (public.is_admin()) with check (public.is_admin());
create policy "admin write" on public.vehicles for all using (public.is_admin()) with check (public.is_admin());
create policy "admin write" on public.products for all using (public.is_admin()) with check (public.is_admin());
create policy "admin write" on public.product_trade_prices for all using (public.is_admin()) with check (public.is_admin());
create policy "admin write" on public.product_fitment for all using (public.is_admin()) with check (public.is_admin());
create policy "admin all" on public.promo_codes for all using (public.is_admin()) with check (public.is_admin());

-- Customer-owned data
create policy "own vehicles" on public.saved_vehicles for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own addresses" on public.addresses for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Orders: customers read their own; admins everything. Inserts go through place_order().
create policy "own orders" on public.orders for select using (user_id = auth.uid() or public.is_admin());
create policy "admin update orders" on public.orders for update using (public.is_admin());
create policy "own order items" on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));
create policy "own order history" on public.order_status_history for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));

-- Part requests & trade applications: inserted server-side; readable by owner/admin
create policy "own requests" on public.part_requests for select using (user_id = auth.uid() or public.is_admin());
create policy "admin update requests" on public.part_requests for update using (public.is_admin());
create policy "own applications" on public.trade_applications for select using (user_id = auth.uid() or public.is_admin());
create policy "admin update applications" on public.trade_applications for update using (public.is_admin());

-- =====================================================================
-- Storage
-- =====================================================================
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true)
  on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('part-request-photos', 'part-request-photos', false)
  on conflict (id) do nothing;

create policy "product images public read" on storage.objects for select using (bucket_id = 'product-images');
create policy "product images admin write" on storage.objects for insert with check (bucket_id = 'product-images' and public.is_admin());
create policy "product images admin update" on storage.objects for update using (bucket_id = 'product-images' and public.is_admin());
create policy "product images admin delete" on storage.objects for delete using (bucket_id = 'product-images' and public.is_admin());
create policy "request photos admin read" on storage.objects for select using (bucket_id = 'part-request-photos' and public.is_admin());
-- Let guests submit part requests and trade applications directly (no service-role key needed).
-- Rows are write-only for guests: they can insert, but only admins (or the owner) can read.

create policy "anyone can submit a part request" on public.part_requests
  for insert to anon, authenticated
  with check (status = 'new' and quoted_price is null and admin_notes is null and (user_id is null or user_id = auth.uid()));

create policy "anyone can apply for trade" on public.trade_applications
  for insert to anon, authenticated
  with check (status = 'pending' and (user_id is null or user_id = auth.uid()));

-- Photos of old parts: guests may upload (not read) into the private bucket, images only, max 5 MB.
update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/heif']
 where id = 'part-request-photos';

update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/avif']
 where id = 'product-images';

create policy "anyone can upload a request photo" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'part-request-photos');
-- Trigger functions are never meant to be called through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.guard_profile_role() from public, anon, authenticated;
revoke execute on function public.log_order_status() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
alter function public.touch_updated_at() set search_path = public;

-- Admin report: signed-in only (the function itself also checks is_admin()).
revoke execute on function public.top_selling(int, int) from public, anon;

-- Keep extensions out of the API schema.
create schema if not exists extensions;
alter extension pg_trgm set schema extensions;
-- Generated by scripts/generate-seed-sql.mjs – do not edit by hand
begin;
insert into categories (id, slug, name, description, image, sort_order) values ('d6942989-6ba7-5b31-aa83-a05c7fca0b4f', 'filters-oils', 'Filters & Oils', 'Oil, air, cabin and fuel filters, engine oils and transmission fluids.', '/parts/oil-filter.svg', 0) on conflict (id) do nothing;
insert into categories (id, slug, name, description, image, sort_order) values ('6ba1aaa2-ac20-56a0-bc95-183ce1b19a0b', 'brakes', 'Brakes', 'Pads, discs, shoes and brake fluid for confident stopping.', '/parts/brake-disc.svg', 1) on conflict (id) do nothing;
insert into categories (id, slug, name, description, image, sort_order) values ('81750c6c-0961-5f4f-a3f6-ed82f2f6575a', 'suspension-steering', 'Suspension & Steering', 'Shocks, links, tie rod ends and ball joints for rough Kenyan roads.', '/parts/shock.svg', 2) on conflict (id) do nothing;
insert into categories (id, slug, name, description, image, sort_order) values ('95c421c3-f9a5-5ec9-894d-385d6ad843e8', 'engine-parts', 'Engine Parts', 'Spark plugs, mounts, belts, clutch kits and pumps.', '/parts/spark-plug.svg', 3) on conflict (id) do nothing;
insert into categories (id, slug, name, description, image, sort_order) values ('d2961428-e96a-5da0-8d35-7be2b1d58549', 'electrical-batteries', 'Electrical & Batteries', 'Batteries, bulbs and electrical components.', '/parts/battery.svg', 4) on conflict (id) do nothing;
insert into categories (id, slug, name, description, image, sort_order) values ('af12476d-96e4-5b5c-a08c-8eee44e9e2c3', 'cooling', 'Cooling', 'Radiators, coolant and thermostats to beat the heat.', '/parts/radiator.svg', 5) on conflict (id) do nothing;
insert into categories (id, slug, name, description, image, sort_order) values ('a0d81b52-6d88-5323-956e-b1ed7126982a', 'body-lighting', 'Body & Lighting', 'Headlamps, wipers and body parts.', '/parts/headlamp.svg', 6) on conflict (id) do nothing;
insert into categories (id, slug, name, description, image, sort_order) values ('84005396-3f2c-5c2d-bd71-994cb74f4378', 'tyres-wheels', 'Tyres & Wheels', 'Quality tyres from trusted brands.', '/parts/tyre.svg', 7) on conflict (id) do nothing;
insert into categories (id, slug, name, description, image, sort_order) values ('e079c345-9c4d-543e-9115-8cde602e77d7', 'accessories', 'Accessories', 'Practical add-ons for everyday driving.', '/parts/phone-holder.svg', 8) on conflict (id) do nothing;
insert into brands (id, slug, name) values ('822c26fd-458c-5e9f-aa42-3d9bd71568c7', 'toyota-genuine', 'Toyota Genuine') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('6fbc9ec5-2cd6-58f9-8851-305dd21ca497', 'nissan-genuine', 'Nissan Genuine') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('ed2900c0-8483-5952-9f5d-792389d21101', 'mazda-genuine', 'Mazda Genuine') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('9fe74836-0836-5fcd-ab60-2bbd0be48646', 'subaru-genuine', 'Subaru Genuine') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('22e16a3d-ee3c-571f-8c3e-e991fc912503', 'isuzu-genuine', 'Isuzu Genuine') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('95fe2ffe-4f93-5a97-b2d3-c994ffdf187e', 'denso', 'Denso') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('7b570024-2243-53d4-b628-e535b2168aff', 'ngk', 'NGK') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('abea0a87-1049-53ab-98c1-c1e1b7e4813b', 'advics', 'Advics') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('b5ba1f9c-656b-5dc6-83f3-60aaf75829a0', 'aisin', 'Aisin') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('b22d0eb0-c548-54a5-9998-b8d2d03bd666', 'kyb', 'KYB') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('c04953f0-8859-519e-9486-12d37e79e5ee', '555', '555') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('f0589cf9-2971-5762-931c-ec68ed6b78e6', 'sakura', 'Sakura') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('a8d2cd72-4ac8-502a-9f5e-17242e0f3c37', 'bosch', 'Bosch') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('7e237013-c430-5d66-afbf-c9d7afd2f6a2', 'exedy', 'Exedy') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('da37eee6-a9ca-5875-b04b-2931e8f1582c', 'bando', 'Bando') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('fd39e13b-2fe9-56c7-af1b-88c8b9a783c8', 'koyo', 'Koyo') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('aa6687ad-ab56-5d6d-b14f-540d144aaab6', 'koito', 'Koito') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('bd7eb826-90ac-55d3-937f-e68c9c85a497', 'chloride-exide', 'Chloride Exide') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('f6d515c5-387a-5450-89ef-acec8aca1924', 'gs-yuasa', 'GS Yuasa') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('4bad8fcd-3ab1-5da0-851e-8d581c2a7be3', 'philips', 'Philips') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('af19da82-97fd-544a-b3e8-1606b95a87b2', 'bridgestone', 'Bridgestone') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('7160526c-c975-539c-91af-d7b54f5dfd39', 'dunlop', 'Dunlop') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('03e16175-1c5a-5be7-96a9-b6767f891722', 'sailun', 'Sailun') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('5127e436-009f-52bf-b928-bb4ec4f746c2', 'fbk', 'FBK') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('2c8e9490-fec0-5299-808e-7f53268f3ffe', 'nisshinbo', 'Nisshinbo') on conflict (id) do nothing;
insert into brands (id, slug, name) values ('56e9756a-b8b1-5b82-b5d2-05fdb32cc511', 'generic', 'Generic') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('696adb1c-a9e5-50e3-9ce7-569e9e9b985e', 'Toyota', 'Probox', 2002, 2014, '1NZ-FE 1.5L', 'NCP51') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('1eb3c45c-4490-5b32-b1dd-cfcc1243d427', 'Toyota', 'Probox', 2014, 2024, '1NZ-FE 1.5L', 'NCP160') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('50ef0766-3359-54f7-8548-274aa38ddf84', 'Toyota', 'Fielder', 2006, 2012, '1NZ-FE 1.5L', 'NZE141') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('9936ec9c-21a3-576e-bed4-79596e25f0ec', 'Toyota', 'Fielder', 2012, 2024, '1NZ-FE 1.5L', 'NZE161') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('769bdc28-a00c-5063-8b62-deccfea76d43', 'Toyota', 'Vitz', 2005, 2010, '1KR-FE 1.0L', 'KSP90') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('cb5f6768-16ca-5e55-b192-d9494fddb8fa', 'Toyota', 'Vitz', 2005, 2010, '1NZ-FE 1.5L', 'NCP91') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('e5a324b5-a25f-5cf5-a754-d007f32f8d56', 'Toyota', 'Vitz', 2010, 2019, '1KR-FE 1.0L', 'KSP130') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('a00d2acd-5597-5b2f-95b1-42a164ece59e', 'Toyota', 'Vitz', 2010, 2019, '1NR-FE 1.3L', 'NSP130') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('30432a5f-59dc-5e10-958a-d0a3c3a0d552', 'Toyota', 'Premio', 2001, 2007, '1NZ-FE 1.5L', 'NZT240') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('43570a30-9451-548a-a371-56d4701accb9', 'Toyota', 'Premio', 2007, 2021, '1NZ-FE 1.5L', 'NZT260') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('832041f3-4d07-534b-9d38-183f77c61b30', 'Toyota', 'Premio', 2007, 2021, '2ZR-FE 1.8L', 'ZRT260') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('645820b5-81bf-5ba6-b62e-755f3ffdf133', 'Nissan', 'Note', 2005, 2012, 'HR15DE 1.5L', 'E11') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('2227e89b-94bd-5cc6-a009-0ffebaaee061', 'Nissan', 'Note', 2012, 2020, 'HR12DE 1.2L', 'E12') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('0bda87a0-a85a-5049-bd85-5eac7fe68823', 'Nissan', 'X-Trail', 2007, 2013, 'MR20DE 2.0L', 'T31') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('e92337db-fb5e-5e16-9d02-dfc23da1873b', 'Nissan', 'X-Trail', 2013, 2022, 'MR20DD 2.0L', 'T32') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('ab967db8-3f18-5025-ae12-3ad549082715', 'Mazda', 'Demio', 2007, 2014, 'ZY-VE 1.5L', 'DE5FS') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('701892dc-5e12-5a4d-9eb1-20fd8dea3675', 'Mazda', 'Demio', 2014, 2023, 'P5-VPS 1.5L', 'DJ5FS') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('deabbb22-a6ed-5d3a-bf4f-72921b8578eb', 'Subaru', 'Forester', 2008, 2012, 'EJ20 2.0L', 'SH5') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('3754d6ec-6c3f-5045-aba5-d8d840ffd586', 'Subaru', 'Forester', 2012, 2018, 'FB20 2.0L', 'SJ5') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('ea73606c-6b6f-5271-ac21-75f1fc07108b', 'Honda', 'Fit', 2001, 2008, 'L13A 1.3L', 'GD1') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('5a561997-17c6-5291-8504-5691f40d6b8a', 'Honda', 'Fit', 2007, 2013, 'L13A 1.3L', 'GE6') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('4a0a29c1-cef3-5e14-bffa-e1d3673a327e', 'Mitsubishi', 'Outlander', 2006, 2012, '4B12 2.4L', 'CW5W') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('af3a43a0-0c9f-5bb0-b335-ca7fdfa070ce', 'Mitsubishi', 'Outlander', 2012, 2021, '4B11 2.0L', 'GF7W') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('c009358d-3c92-5fa8-b554-62831a5c8513', 'Isuzu', 'D-Max', 2012, 2020, '4JJ1 3.0L Diesel', 'TFR86') on conflict (id) do nothing;
insert into vehicles (id, make, model, year_from, year_to, engine, chassis_code) values ('7502bb4b-eded-5f9e-a28e-0e20f385caab', 'Isuzu', 'NQR', 2006, 2024, '4HK1 5.2L Diesel', 'NQR71') on conflict (id) do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('dbc4c0e4-885e-56a3-865f-66b27bc64369', 'oil-filter-toyota-1nz-2nz-1kr-1nr', 'Oil Filter – Toyota 1NZ/2NZ/1KR/1NR', '90915-YZZE1', array['90915-YZZE1','90915-10003']::text[], '822c26fd-458c-5e9f-aa42-3d9bd71568c7', 'd6942989-6ba7-5b31-aa83-a05c7fca0b4f', 'genuine', 'Oil Filter – Toyota 1NZ/2NZ/1KR/1NR (90915-YZZE1). Genuine manufacturer part in original packaging, sourced from authorised distributors. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Type":"Spin-on","Thread":"M20 x 1.5","Height":"65 mm","Outer diameter":"66 mm"}'::jsonb, 950, null, 120, 5, array['/parts/oil-filter.svg']::text[], false, 3, 98, array['afd7a2a1-ff53-545d-9d36-f0acf01f594b','37fbc99b-7e6f-56c9-8933-e85335249c1a']::uuid[], true, '2026-06-01T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('dbc4c0e4-885e-56a3-865f-66b27bc64369', 780) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('dbc4c0e4-885e-56a3-865f-66b27bc64369', '696adb1c-a9e5-50e3-9ce7-569e9e9b985e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('dbc4c0e4-885e-56a3-865f-66b27bc64369', '1eb3c45c-4490-5b32-b1dd-cfcc1243d427') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('dbc4c0e4-885e-56a3-865f-66b27bc64369', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('dbc4c0e4-885e-56a3-865f-66b27bc64369', '9936ec9c-21a3-576e-bed4-79596e25f0ec') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('dbc4c0e4-885e-56a3-865f-66b27bc64369', 'cb5f6768-16ca-5e55-b192-d9494fddb8fa') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('dbc4c0e4-885e-56a3-865f-66b27bc64369', '30432a5f-59dc-5e10-958a-d0a3c3a0d552') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('dbc4c0e4-885e-56a3-865f-66b27bc64369', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('dbc4c0e4-885e-56a3-865f-66b27bc64369', '769bdc28-a00c-5063-8b62-deccfea76d43') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('dbc4c0e4-885e-56a3-865f-66b27bc64369', 'e5a324b5-a25f-5cf5-a754-d007f32f8d56') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('dbc4c0e4-885e-56a3-865f-66b27bc64369', 'a00d2acd-5597-5b2f-95b1-42a164ece59e') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('8398e36f-e4af-5977-b04a-027fa70d75a4', 'sakura-oil-filter-c-1139', 'Sakura Oil Filter C-1139', 'C-1139', array['90915-YZZE1','90915-10003']::text[], 'f0589cf9-2971-5762-931c-ec68ed6b78e6', 'd6942989-6ba7-5b31-aa83-a05c7fca0b4f', 'oem', 'Sakura Oil Filter C-1139 (C-1139). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Type":"Spin-on","Thread":"M20 x 1.5","Height":"65 mm","Cross reference":"90915-YZZE1"}'::jsonb, 550, null, 240, 5, array['/parts/oil-filter.svg']::text[], false, 3, 91, array['afd7a2a1-ff53-545d-9d36-f0acf01f594b','c8d11141-135e-51b0-ba0c-6275f337c800']::uuid[], true, '2026-06-21T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('8398e36f-e4af-5977-b04a-027fa70d75a4', 430) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('8398e36f-e4af-5977-b04a-027fa70d75a4', '696adb1c-a9e5-50e3-9ce7-569e9e9b985e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('8398e36f-e4af-5977-b04a-027fa70d75a4', '1eb3c45c-4490-5b32-b1dd-cfcc1243d427') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('8398e36f-e4af-5977-b04a-027fa70d75a4', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('8398e36f-e4af-5977-b04a-027fa70d75a4', '9936ec9c-21a3-576e-bed4-79596e25f0ec') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('8398e36f-e4af-5977-b04a-027fa70d75a4', 'cb5f6768-16ca-5e55-b192-d9494fddb8fa') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('8398e36f-e4af-5977-b04a-027fa70d75a4', '30432a5f-59dc-5e10-958a-d0a3c3a0d552') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('8398e36f-e4af-5977-b04a-027fa70d75a4', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('8398e36f-e4af-5977-b04a-027fa70d75a4', '769bdc28-a00c-5063-8b62-deccfea76d43') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('8398e36f-e4af-5977-b04a-027fa70d75a4', 'e5a324b5-a25f-5cf5-a754-d007f32f8d56') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('8398e36f-e4af-5977-b04a-027fa70d75a4', 'a00d2acd-5597-5b2f-95b1-42a164ece59e') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('37fbc99b-7e6f-56c9-8933-e85335249c1a', 'air-filter-fielder-premio-1nz', 'Air Filter – Fielder / Premio 1NZ', '17801-21050', array['17801-21050','17801-21060']::text[], '822c26fd-458c-5e9f-aa42-3d9bd71568c7', 'd6942989-6ba7-5b31-aa83-a05c7fca0b4f', 'genuine', 'Air Filter – Fielder / Premio 1NZ (17801-21050). Genuine manufacturer part in original packaging, sourced from authorised distributors. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Type":"Panel","Length":"245 mm","Width":"190 mm","Height":"52 mm"}'::jsonb, 1650, null, 45, 5, array['/parts/air-filter.svg']::text[], false, 3, 77, array['dbc4c0e4-885e-56a3-865f-66b27bc64369','afd7a2a1-ff53-545d-9d36-f0acf01f594b']::uuid[], true, '2026-07-11T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('37fbc99b-7e6f-56c9-8933-e85335249c1a', 1350) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('37fbc99b-7e6f-56c9-8933-e85335249c1a', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('37fbc99b-7e6f-56c9-8933-e85335249c1a', '9936ec9c-21a3-576e-bed4-79596e25f0ec') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('37fbc99b-7e6f-56c9-8933-e85335249c1a', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('afd7a2a1-ff53-545d-9d36-f0acf01f594b', 'toyota-motor-oil-5w-30-sp-4l', 'Toyota Motor Oil 5W-30 SP 4L', '08880-13705', array['08880-13705']::text[], '822c26fd-458c-5e9f-aa42-3d9bd71568c7', 'd6942989-6ba7-5b31-aa83-a05c7fca0b4f', 'genuine', 'Toyota Motor Oil 5W-30 SP 4L (08880-13705). Genuine manufacturer part in original packaging, sourced from authorised distributors. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Viscosity":"5W-30","API":"SP / ILSAC GF-6A","Volume":"4 litres","Type":"Fully synthetic"}'::jsonb, 5400, 5900, 60, 5, array['/parts/engine-oil.svg']::text[], false, 0, 95, array['dbc4c0e4-885e-56a3-865f-66b27bc64369','37fbc99b-7e6f-56c9-8933-e85335249c1a']::uuid[], true, '2026-07-21T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('afd7a2a1-ff53-545d-9d36-f0acf01f594b', 4650) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('afd7a2a1-ff53-545d-9d36-f0acf01f594b', '696adb1c-a9e5-50e3-9ce7-569e9e9b985e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('afd7a2a1-ff53-545d-9d36-f0acf01f594b', '1eb3c45c-4490-5b32-b1dd-cfcc1243d427') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('afd7a2a1-ff53-545d-9d36-f0acf01f594b', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('afd7a2a1-ff53-545d-9d36-f0acf01f594b', '9936ec9c-21a3-576e-bed4-79596e25f0ec') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('afd7a2a1-ff53-545d-9d36-f0acf01f594b', 'cb5f6768-16ca-5e55-b192-d9494fddb8fa') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('afd7a2a1-ff53-545d-9d36-f0acf01f594b', '30432a5f-59dc-5e10-958a-d0a3c3a0d552') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('afd7a2a1-ff53-545d-9d36-f0acf01f594b', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('afd7a2a1-ff53-545d-9d36-f0acf01f594b', '769bdc28-a00c-5063-8b62-deccfea76d43') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('afd7a2a1-ff53-545d-9d36-f0acf01f594b', 'e5a324b5-a25f-5cf5-a754-d007f32f8d56') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('afd7a2a1-ff53-545d-9d36-f0acf01f594b', 'a00d2acd-5597-5b2f-95b1-42a164ece59e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('afd7a2a1-ff53-545d-9d36-f0acf01f594b', '832041f3-4d07-534b-9d38-183f77c61b30') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('eb937e08-f8b1-5a19-aa08-9ea5a10ea71e', 'nissan-oil-filter-hr-mr-engines', 'Nissan Oil Filter – HR/MR Engines', '15208-65F0E', array['15208-65F0E','15208-65F0A']::text[], '6fbc9ec5-2cd6-58f9-8851-305dd21ca497', 'd6942989-6ba7-5b31-aa83-a05c7fca0b4f', 'genuine', 'Nissan Oil Filter – HR/MR Engines (15208-65F0E). Genuine manufacturer part in original packaging, sourced from authorised distributors. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Type":"Spin-on","Thread":"M20 x 1.5","Height":"75 mm"}'::jsonb, 1050, null, 70, 5, array['/parts/oil-filter.svg']::text[], false, 3, 64, array['8be6485c-9e6a-5088-8c4a-b88a3ae1b6dd']::uuid[], true, '2026-07-31T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('eb937e08-f8b1-5a19-aa08-9ea5a10ea71e', 860) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('eb937e08-f8b1-5a19-aa08-9ea5a10ea71e', '645820b5-81bf-5ba6-b62e-755f3ffdf133') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('eb937e08-f8b1-5a19-aa08-9ea5a10ea71e', '2227e89b-94bd-5cc6-a009-0ffebaaee061') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('eb937e08-f8b1-5a19-aa08-9ea5a10ea71e', '0bda87a0-a85a-5049-bd85-5eac7fe68823') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('eb937e08-f8b1-5a19-aa08-9ea5a10ea71e', 'e92337db-fb5e-5e16-9d02-dfc23da1873b') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('eb7796fa-f5bd-55be-8c0b-843e44947f57', 'mazda-oil-filter-demio-zy-ve', 'Mazda Oil Filter – Demio ZY-VE', 'B6Y1-14-302', array['B6Y1-14-302','B6Y1-14-302A']::text[], 'ed2900c0-8483-5952-9f5d-792389d21101', 'd6942989-6ba7-5b31-aa83-a05c7fca0b4f', 'genuine', 'Mazda Oil Filter – Demio ZY-VE (B6Y1-14-302). Genuine manufacturer part in original packaging, sourced from authorised distributors. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Type":"Spin-on","Thread":"3/4-16 UNF","Height":"79 mm"}'::jsonb, 1100, null, 30, 5, array['/parts/oil-filter.svg']::text[], false, 3, 40, array[]::uuid[], true, '2026-08-10T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('eb7796fa-f5bd-55be-8c0b-843e44947f57', 900) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('eb7796fa-f5bd-55be-8c0b-843e44947f57', 'ab967db8-3f18-5025-ae12-3ad549082715') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('ea186e6a-13f3-5f9e-8ce6-2a02a2a12c66', 'subaru-oil-filter-ej20-fb20', 'Subaru Oil Filter – EJ20 / FB20', '15208AA12A', array['15208AA12A','15208AA15A']::text[], '9fe74836-0836-5fcd-ab60-2bbd0be48646', 'd6942989-6ba7-5b31-aa83-a05c7fca0b4f', 'genuine', 'Subaru Oil Filter – EJ20 / FB20 (15208AA12A). Genuine manufacturer part in original packaging, sourced from authorised distributors. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Type":"Spin-on","Thread":"M20 x 1.5","Height":"65 mm"}'::jsonb, 1350, null, 26, 5, array['/parts/oil-filter.svg']::text[], false, 3, 46, array[]::uuid[], true, '2026-08-20T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('ea186e6a-13f3-5f9e-8ce6-2a02a2a12c66', 1100) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('ea186e6a-13f3-5f9e-8ce6-2a02a2a12c66', 'deabbb22-a6ed-5d3a-bf4f-72921b8578eb') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('ea186e6a-13f3-5f9e-8ce6-2a02a2a12c66', '3754d6ec-6c3f-5045-aba5-d8d840ffd586') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('f4d3a4b8-5378-5909-b4ad-1ce6e2e1b0b7', 'nissan-cvt-fluid-ns-2-4l', 'Nissan CVT Fluid NS-2 4L', 'KLE52-00004', array['KLE52-00004']::text[], '6fbc9ec5-2cd6-58f9-8851-305dd21ca497', 'd6942989-6ba7-5b31-aa83-a05c7fca0b4f', 'genuine', 'Nissan CVT Fluid NS-2 4L (KLE52-00004). Genuine manufacturer part in original packaging, sourced from authorised distributors. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Specification":"NS-2","Volume":"4 litres","Use":"Nissan CVT transmissions"}'::jsonb, 8900, null, 14, 5, array['/parts/cvt-fluid.svg']::text[], false, 0, 52, array[]::uuid[], true, '2026-11-18T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('f4d3a4b8-5378-5909-b4ad-1ce6e2e1b0b7', 7800) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('f4d3a4b8-5378-5909-b4ad-1ce6e2e1b0b7', '645820b5-81bf-5ba6-b62e-755f3ffdf133') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('f4d3a4b8-5378-5909-b4ad-1ce6e2e1b0b7', '0bda87a0-a85a-5049-bd85-5eac7fe68823') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('0e46b4d7-a7dc-51be-8022-5fab0bf72741', 'isuzu-fuel-filter-d-max-4jj1', 'Isuzu Fuel Filter – D-Max 4JJ1', '8-98159693-0', array['8-98159693-0']::text[], '22e16a3d-ee3c-571f-8c3e-e991fc912503', 'd6942989-6ba7-5b31-aa83-a05c7fca0b4f', 'genuine', 'Isuzu Fuel Filter – D-Max 4JJ1 (8-98159693-0). Genuine manufacturer part in original packaging, sourced from authorised distributors. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Type":"Cartridge with water separator","Engine":"4JJ1-TC"}'::jsonb, 2450, null, 22, 5, array['/parts/fuel-filter.svg']::text[], false, 3, 33, array[]::uuid[], true, '2026-11-23T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('0e46b4d7-a7dc-51be-8022-5fab0bf72741', 2050) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('0e46b4d7-a7dc-51be-8022-5fab0bf72741', 'c009358d-3c92-5fa8-b554-62831a5c8513') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('d9234f15-a851-5b27-8758-b0ebfeafdd86', 'sakura-oil-filter-c-5511-isuzu-nqr', 'Sakura Oil Filter C-5511 – Isuzu NQR', 'C-5511', array['8-97358720-0']::text[], 'f0589cf9-2971-5762-931c-ec68ed6b78e6', 'd6942989-6ba7-5b31-aa83-a05c7fca0b4f', 'oem', 'Sakura Oil Filter C-5511 – Isuzu NQR (C-5511). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Type":"Spin-on","Engine":"4HK1","Cross reference":"8-97358720-0"}'::jsonb, 2100, null, 18, 5, array['/parts/oil-filter.svg']::text[], false, 3, 29, array[]::uuid[], true, '2026-12-06T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('d9234f15-a851-5b27-8758-b0ebfeafdd86', 1700) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('d9234f15-a851-5b27-8758-b0ebfeafdd86', '7502bb4b-eded-5f9e-a28e-0e20f385caab') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('a30b128d-99cb-5d7f-b979-8f9a726683da', 'advics-front-brake-pads-fielder-premio', 'Advics Front Brake Pads – Fielder / Premio', 'A1N162', array['04465-12610','04465-12592']::text[], 'abea0a87-1049-53ab-98c1-c1e1b7e4813b', '6ba1aaa2-ac20-56a0-bc95-183ce1b19a0b', 'oem', 'Advics Front Brake Pads – Fielder / Premio (A1N162). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Position":"Front axle","Set":"4 pads (one axle)","Wear indicator":"Yes, acoustic","Material":"Low-metallic NAO"}'::jsonb, 4800, 5400, 38, 5, array['/parts/brake-pad.svg']::text[], false, 6, 88, array['fbed5456-5d0b-50bb-9e4b-bd610de48102','4044d9fe-7ea0-5b15-b356-2fb829c29a2e']::uuid[], true, '2026-07-01T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('a30b128d-99cb-5d7f-b979-8f9a726683da', 3950) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('a30b128d-99cb-5d7f-b979-8f9a726683da', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('a30b128d-99cb-5d7f-b979-8f9a726683da', '9936ec9c-21a3-576e-bed4-79596e25f0ec') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('a30b128d-99cb-5d7f-b979-8f9a726683da', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('a30b128d-99cb-5d7f-b979-8f9a726683da', '832041f3-4d07-534b-9d38-183f77c61b30') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('32d52dbf-e567-5433-ae13-563e6e63980b', 'front-brake-pads-probox-vitz', 'Front Brake Pads – Probox / Vitz', '04465-52260', array['04465-52260','04465-52180']::text[], '822c26fd-458c-5e9f-aa42-3d9bd71568c7', '6ba1aaa2-ac20-56a0-bc95-183ce1b19a0b', 'genuine', 'Front Brake Pads – Probox / Vitz (04465-52260). Genuine manufacturer part in original packaging, sourced from authorised distributors. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Position":"Front axle","Set":"4 pads (one axle)","Wear indicator":"Yes"}'::jsonb, 5600, null, 25, 5, array['/parts/brake-pad.svg']::text[], false, 6, 80, array['4044d9fe-7ea0-5b15-b356-2fb829c29a2e','e2026af1-d6e0-5c1a-8b28-c976be15d89e']::uuid[], true, '2026-08-30T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('32d52dbf-e567-5433-ae13-563e6e63980b', 4700) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('32d52dbf-e567-5433-ae13-563e6e63980b', '696adb1c-a9e5-50e3-9ce7-569e9e9b985e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('32d52dbf-e567-5433-ae13-563e6e63980b', '1eb3c45c-4490-5b32-b1dd-cfcc1243d427') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('32d52dbf-e567-5433-ae13-563e6e63980b', '769bdc28-a00c-5063-8b62-deccfea76d43') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('32d52dbf-e567-5433-ae13-563e6e63980b', 'cb5f6768-16ca-5e55-b192-d9494fddb8fa') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('1fb4d0cc-71cb-5735-9cdd-e7ac2181482e', 'fbk-front-brake-pads-probox-succeed', 'FBK Front Brake Pads – Probox / Succeed', 'FP2166', array['04465-52180']::text[], '5127e436-009f-52bf-b928-bb4ec4f746c2', '6ba1aaa2-ac20-56a0-bc95-183ce1b19a0b', 'budget', 'FBK Front Brake Pads – Probox / Succeed (FP2166). Budget-friendly aftermarket option, quality-checked by our team for everyday use. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Position":"Front axle","Set":"4 pads (one axle)","Material":"Semi-metallic"}'::jsonb, 2300, null, 60, 5, array['/parts/brake-pad.svg']::text[], false, 3, 70, array['4044d9fe-7ea0-5b15-b356-2fb829c29a2e']::uuid[], true, '2026-09-19T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('1fb4d0cc-71cb-5735-9cdd-e7ac2181482e', 1850) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('1fb4d0cc-71cb-5735-9cdd-e7ac2181482e', '696adb1c-a9e5-50e3-9ce7-569e9e9b985e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('1fb4d0cc-71cb-5735-9cdd-e7ac2181482e', '1eb3c45c-4490-5b32-b1dd-cfcc1243d427') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('fbed5456-5d0b-50bb-9e4b-bd610de48102', 'aisin-front-brake-disc-rotors-pair-fielder', 'Aisin Front Brake Disc Rotors (Pair) – Fielder', 'DRT-109', array['43512-12620','43512-12630']::text[], 'b5ba1f9c-656b-5dc6-83f3-60aaf75829a0', '6ba1aaa2-ac20-56a0-bc95-183ce1b19a0b', 'oem', 'Aisin Front Brake Disc Rotors (Pair) – Fielder (DRT-109). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Position":"Front axle","Diameter":"255 mm","Thickness":"22 mm","Type":"Ventilated","Quantity":"2 discs"}'::jsonb, 9800, null, 12, 5, array['/parts/brake-disc.svg']::text[], false, 6, 58, array['a30b128d-99cb-5d7f-b979-8f9a726683da','4044d9fe-7ea0-5b15-b356-2fb829c29a2e']::uuid[], true, '2026-09-09T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('fbed5456-5d0b-50bb-9e4b-bd610de48102', 8300) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('fbed5456-5d0b-50bb-9e4b-bd610de48102', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('fbed5456-5d0b-50bb-9e4b-bd610de48102', '9936ec9c-21a3-576e-bed4-79596e25f0ec') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('fbed5456-5d0b-50bb-9e4b-bd610de48102', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('68d55bb5-f452-5e8c-8481-059c7901764c', 'front-brake-pads-x-trail-t31', 'Front Brake Pads – X-Trail T31', 'D1060-JG00J', array['D1060-JG00J','D1060-JD00J']::text[], '6fbc9ec5-2cd6-58f9-8851-305dd21ca497', '6ba1aaa2-ac20-56a0-bc95-183ce1b19a0b', 'genuine', 'Front Brake Pads – X-Trail T31 (D1060-JG00J). Genuine manufacturer part in original packaging, sourced from authorised distributors. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Position":"Front axle","Set":"4 pads (one axle)"}'::jsonb, 7900, null, 10, 5, array['/parts/brake-pad.svg']::text[], false, 6, 49, array['4044d9fe-7ea0-5b15-b356-2fb829c29a2e']::uuid[], true, '2026-09-29T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('68d55bb5-f452-5e8c-8481-059c7901764c', 6700) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('68d55bb5-f452-5e8c-8481-059c7901764c', '0bda87a0-a85a-5049-bd85-5eac7fe68823') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('e8f0065a-1def-517a-9719-f3601333a9d5', 'advics-front-brake-pads-forester-sh', 'Advics Front Brake Pads – Forester SH', 'SN915P', array['26296SA031','26296FG000']::text[], 'abea0a87-1049-53ab-98c1-c1e1b7e4813b', '6ba1aaa2-ac20-56a0-bc95-183ce1b19a0b', 'oem', 'Advics Front Brake Pads – Forester SH (SN915P). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Position":"Front axle","Set":"4 pads (one axle)"}'::jsonb, 6800, null, 8, 5, array['/parts/brake-pad.svg']::text[], false, 6, 37, array[]::uuid[], true, '2026-10-09T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('e8f0065a-1def-517a-9719-f3601333a9d5', 5700) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('e8f0065a-1def-517a-9719-f3601333a9d5', 'deabbb22-a6ed-5d3a-bf4f-72921b8578eb') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('4044d9fe-7ea0-5b15-b356-2fb829c29a2e', 'bosch-dot-4-brake-fluid-500ml', 'Bosch DOT 4 Brake Fluid 500ml', '1987479106', array[]::text[], 'a8d2cd72-4ac8-502a-9f5e-17242e0f3c37', '6ba1aaa2-ac20-56a0-bc95-183ce1b19a0b', 'oem', 'Bosch DOT 4 Brake Fluid 500ml (1987479106). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Standard":"DOT 4","Volume":"500 ml","Boiling point":"≥ 230 °C"}'::jsonb, 950, null, 90, 5, array['/parts/brake-fluid.svg']::text[], true, 0, 74, array[]::uuid[], true, '2026-10-19T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('4044d9fe-7ea0-5b15-b356-2fb829c29a2e', 780) on conflict (product_id) do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('10abd0f6-f3cc-50a2-a896-3fa29830272e', 'nisshinbo-rear-brake-shoes-demio', 'Nisshinbo Rear Brake Shoes – Demio', 'NR2121', array['D651-26-38ZA']::text[], '2c8e9490-fec0-5299-808e-7f53268f3ffe', '6ba1aaa2-ac20-56a0-bc95-183ce1b19a0b', 'oem', 'Nisshinbo Rear Brake Shoes – Demio (NR2121). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Position":"Rear drum","Drum diameter":"200 mm","Set":"4 shoes"}'::jsonb, 3200, null, 16, 5, array['/parts/brake-shoe.svg']::text[], false, 6, 31, array[]::uuid[], true, '2026-12-10T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('10abd0f6-f3cc-50a2-a896-3fa29830272e', 2650) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('10abd0f6-f3cc-50a2-a896-3fa29830272e', 'ab967db8-3f18-5025-ae12-3ad549082715') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('10abd0f6-f3cc-50a2-a896-3fa29830272e', '701892dc-5e12-5a4d-9eb1-20fd8dea3675') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('4990c1ec-e233-527d-b059-3802e6e77e54', 'kyb-excel-g-front-shock-absorber-fielder-right', 'KYB Excel-G Front Shock Absorber – Fielder (Right)', '339044', array['48510-12E40']::text[], 'b22d0eb0-c548-54a5-9998-b8d2d03bd666', '81750c6c-0961-5f4f-a3f6-ed82f2f6575a', 'oem', 'KYB Excel-G Front Shock Absorber – Fielder (Right) (339044). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Position":"Front right","Type":"Twin-tube gas","Sold as":"Single unit"}'::jsonb, 8400, null, 14, 5, array['/parts/shock.svg']::text[], false, 12, 66, array['e2026af1-d6e0-5c1a-8b28-c976be15d89e','d7bc73f4-2adb-58d3-ac30-5dd257004b79']::uuid[], true, '2026-09-14T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('4990c1ec-e233-527d-b059-3802e6e77e54', 7100) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('4990c1ec-e233-527d-b059-3802e6e77e54', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('4990c1ec-e233-527d-b059-3802e6e77e54', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('83b03844-500e-507f-812e-f36e94f8b87f', 'kyb-front-shock-absorber-probox', 'KYB Front Shock Absorber – Probox', '333421', array['48510-52J30']::text[], 'b22d0eb0-c548-54a5-9998-b8d2d03bd666', '81750c6c-0961-5f4f-a3f6-ed82f2f6575a', 'oem', 'KYB Front Shock Absorber – Probox (333421). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Position":"Front, left or right","Type":"Twin-tube gas","Sold as":"Single unit"}'::jsonb, 7200, null, 4, 5, array['/parts/shock.svg']::text[], false, 12, 72, array['e2026af1-d6e0-5c1a-8b28-c976be15d89e','1fb4d0cc-71cb-5735-9cdd-e7ac2181482e']::uuid[], true, '2026-09-24T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('83b03844-500e-507f-812e-f36e94f8b87f', 6050) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('83b03844-500e-507f-812e-f36e94f8b87f', '696adb1c-a9e5-50e3-9ce7-569e9e9b985e') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('e2026af1-d6e0-5c1a-8b28-c976be15d89e', '555-front-stabilizer-link', '555 Front Stabilizer Link', 'SL-T225', array['48820-52010','48820-52011']::text[], 'c04953f0-8859-519e-9486-12d37e79e5ee', '81750c6c-0961-5f4f-a3f6-ed82f2f6575a', 'oem', '555 Front Stabilizer Link (SL-T225). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Position":"Front, left or right","Length":"255 mm"}'::jsonb, 1850, null, 80, 5, array['/parts/link.svg']::text[], false, 6, 84, array[]::uuid[], true, '2026-10-04T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('e2026af1-d6e0-5c1a-8b28-c976be15d89e', 1500) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('e2026af1-d6e0-5c1a-8b28-c976be15d89e', '696adb1c-a9e5-50e3-9ce7-569e9e9b985e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('e2026af1-d6e0-5c1a-8b28-c976be15d89e', '769bdc28-a00c-5063-8b62-deccfea76d43') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('e2026af1-d6e0-5c1a-8b28-c976be15d89e', 'cb5f6768-16ca-5e55-b192-d9494fddb8fa') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('e2026af1-d6e0-5c1a-8b28-c976be15d89e', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('d7bc73f4-2adb-58d3-ac30-5dd257004b79', 'tie-rod-end-premio-fielder', 'Tie Rod End – Premio / Fielder', '45046-29625', array['45046-29625']::text[], '822c26fd-458c-5e9f-aa42-3d9bd71568c7', '81750c6c-0961-5f4f-a3f6-ed82f2f6575a', 'genuine', 'Tie Rod End – Premio / Fielder (45046-29625). Genuine manufacturer part in original packaging, sourced from authorised distributors. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Position":"Outer, left or right","Thread":"M14 x 1.5"}'::jsonb, 2900, null, 20, 5, array['/parts/tie-rod.svg']::text[], false, 6, 43, array[]::uuid[], true, '2026-10-14T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('d7bc73f4-2adb-58d3-ac30-5dd257004b79', 2400) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('d7bc73f4-2adb-58d3-ac30-5dd257004b79', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('d7bc73f4-2adb-58d3-ac30-5dd257004b79', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('d7bc73f4-2adb-58d3-ac30-5dd257004b79', '9936ec9c-21a3-576e-bed4-79596e25f0ec') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('9d8e1501-a37e-56a3-980c-16fd9764a47d', '555-lower-ball-joint-d-max', '555 Lower Ball Joint – D-Max', 'SB-5332', array['8-97365074-0']::text[], 'c04953f0-8859-519e-9486-12d37e79e5ee', '81750c6c-0961-5f4f-a3f6-ed82f2f6575a', 'oem', '555 Lower Ball Joint – D-Max (SB-5332). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Position":"Front lower, left or right"}'::jsonb, 3600, null, 24, 5, array['/parts/ball-joint.svg']::text[], false, 6, 27, array[]::uuid[], true, '2026-12-12T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('9d8e1501-a37e-56a3-980c-16fd9764a47d', 3000) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('9d8e1501-a37e-56a3-980c-16fd9764a47d', 'c009358d-3c92-5fa8-b554-62831a5c8513') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('c8d11141-135e-51b0-ba0c-6275f337c800', 'denso-iridium-spark-plug-sk16r11', 'Denso Iridium Spark Plug SK16R11', 'SK16R11', array['90919-01253']::text[], '95fe2ffe-4f93-5a97-b2d3-c994ffdf187e', '95c421c3-f9a5-5ec9-894d-385d6ad843e8', 'oem', 'Denso Iridium Spark Plug SK16R11 (SK16R11). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Electrode":"Iridium","Gap":"1.1 mm","Thread":"M14 x 1.25","Sold as":"Single plug"}'::jsonb, 1650, null, 200, 5, array['/parts/spark-plug.svg']::text[], false, 0, 93, array['dbc4c0e4-885e-56a3-865f-66b27bc64369','37fbc99b-7e6f-56c9-8933-e85335249c1a']::uuid[], true, '2026-06-11T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('c8d11141-135e-51b0-ba0c-6275f337c800', 1380) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c8d11141-135e-51b0-ba0c-6275f337c800', '696adb1c-a9e5-50e3-9ce7-569e9e9b985e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c8d11141-135e-51b0-ba0c-6275f337c800', '1eb3c45c-4490-5b32-b1dd-cfcc1243d427') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c8d11141-135e-51b0-ba0c-6275f337c800', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c8d11141-135e-51b0-ba0c-6275f337c800', '9936ec9c-21a3-576e-bed4-79596e25f0ec') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c8d11141-135e-51b0-ba0c-6275f337c800', 'cb5f6768-16ca-5e55-b192-d9494fddb8fa') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c8d11141-135e-51b0-ba0c-6275f337c800', '30432a5f-59dc-5e10-958a-d0a3c3a0d552') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c8d11141-135e-51b0-ba0c-6275f337c800', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c8d11141-135e-51b0-ba0c-6275f337c800', '769bdc28-a00c-5063-8b62-deccfea76d43') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c8d11141-135e-51b0-ba0c-6275f337c800', 'e5a324b5-a25f-5cf5-a754-d007f32f8d56') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c8d11141-135e-51b0-ba0c-6275f337c800', 'a00d2acd-5597-5b2f-95b1-42a164ece59e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c8d11141-135e-51b0-ba0c-6275f337c800', '832041f3-4d07-534b-9d38-183f77c61b30') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('8be6485c-9e6a-5088-8c4a-b88a3ae1b6dd', 'ngk-laser-iridium-spark-plug-dilkar6a11', 'NGK Laser Iridium Spark Plug DILKAR6A11', 'DILKAR6A11', array['22401-ED815']::text[], '7b570024-2243-53d4-b628-e535b2168aff', '95c421c3-f9a5-5ec9-894d-385d6ad843e8', 'oem', 'NGK Laser Iridium Spark Plug DILKAR6A11 (DILKAR6A11). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Electrode":"Iridium / Platinum","Gap":"1.1 mm","Thread":"M12 x 1.25","Sold as":"Single plug"}'::jsonb, 1900, null, 120, 5, array['/parts/spark-plug.svg']::text[], false, 0, 61, array[]::uuid[], true, '2026-10-24T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('8be6485c-9e6a-5088-8c4a-b88a3ae1b6dd', 1600) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('8be6485c-9e6a-5088-8c4a-b88a3ae1b6dd', '645820b5-81bf-5ba6-b62e-755f3ffdf133') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('8be6485c-9e6a-5088-8c4a-b88a3ae1b6dd', '2227e89b-94bd-5cc6-a009-0ffebaaee061') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('8be6485c-9e6a-5088-8c4a-b88a3ae1b6dd', '0bda87a0-a85a-5049-bd85-5eac7fe68823') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('8be6485c-9e6a-5088-8c4a-b88a3ae1b6dd', 'e92337db-fb5e-5e16-9d02-dfc23da1873b') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('7e46dfc2-5a43-5ddb-a9bb-ad7fce9b1a94', 'front-engine-mount-fielder-premio', 'Front Engine Mount – Fielder / Premio', '12361-21070', array['12361-21070']::text[], '822c26fd-458c-5e9f-aa42-3d9bd71568c7', '95c421c3-f9a5-5ec9-894d-385d6ad843e8', 'genuine', 'Front Engine Mount – Fielder / Premio (12361-21070). Genuine manufacturer part in original packaging, sourced from authorised distributors. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Position":"Front","Type":"Hydraulic"}'::jsonb, 6900, null, 9, 5, array['/parts/engine-mount.svg']::text[], false, 6, 35, array[]::uuid[], true, '2026-10-29T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('7e46dfc2-5a43-5ddb-a9bb-ad7fce9b1a94', 5850) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('7e46dfc2-5a43-5ddb-a9bb-ad7fce9b1a94', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('7e46dfc2-5a43-5ddb-a9bb-ad7fce9b1a94', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('9c19621e-03be-544a-9525-bb88fe05971b', 'exedy-clutch-kit-probox-manual', 'Exedy Clutch Kit – Probox (Manual)', 'TYK2069', array['31250-52070','31210-52050']::text[], '7e237013-c430-5d66-afbf-c9d7afd2f6a2', '95c421c3-f9a5-5ec9-894d-385d6ad843e8', 'oem', 'Exedy Clutch Kit – Probox (Manual) (TYK2069). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Includes":"Disc, pressure plate, release bearing","Disc diameter":"200 mm"}'::jsonb, 14500, null, 6, 5, array['/parts/clutch.svg']::text[], false, 12, 41, array[]::uuid[], true, '2026-11-03T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('9c19621e-03be-544a-9525-bb88fe05971b', 12300) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('9c19621e-03be-544a-9525-bb88fe05971b', '696adb1c-a9e5-50e3-9ce7-569e9e9b985e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('9c19621e-03be-544a-9525-bb88fe05971b', '1eb3c45c-4490-5b32-b1dd-cfcc1243d427') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('ce6b6dd7-a185-564a-9394-b49015019c5f', 'aisin-water-pump-toyota-1nz', 'Aisin Water Pump – Toyota 1NZ', 'WPT-110', array['16100-29415','16100-29085']::text[], 'b5ba1f9c-656b-5dc6-83f3-60aaf75829a0', '95c421c3-f9a5-5ec9-894d-385d6ad843e8', 'oem', 'Aisin Water Pump – Toyota 1NZ (WPT-110). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Gasket":"Included","Impeller":"Metal"}'::jsonb, 5900, 6500, 11, 5, array['/parts/water-pump.svg']::text[], false, 12, 50, array['5d3cbd9c-2607-593f-8fa2-aa6a70001ef9','b6f9a9bd-0ad2-54de-99bf-ecf910f14a46']::uuid[], true, '2026-11-08T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('ce6b6dd7-a185-564a-9394-b49015019c5f', 4950) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('ce6b6dd7-a185-564a-9394-b49015019c5f', '696adb1c-a9e5-50e3-9ce7-569e9e9b985e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('ce6b6dd7-a185-564a-9394-b49015019c5f', '1eb3c45c-4490-5b32-b1dd-cfcc1243d427') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('ce6b6dd7-a185-564a-9394-b49015019c5f', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('ce6b6dd7-a185-564a-9394-b49015019c5f', '9936ec9c-21a3-576e-bed4-79596e25f0ec') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('ce6b6dd7-a185-564a-9394-b49015019c5f', 'cb5f6768-16ca-5e55-b192-d9494fddb8fa') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('ce6b6dd7-a185-564a-9394-b49015019c5f', '30432a5f-59dc-5e10-958a-d0a3c3a0d552') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('ce6b6dd7-a185-564a-9394-b49015019c5f', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('b6f9a9bd-0ad2-54de-99bf-ecf910f14a46', 'bando-fan-belt-7pk1160', 'Bando Fan Belt 7PK1160', '7PK1160', array['90916-02500']::text[], 'da37eee6-a9ca-5875-b04b-2931e8f1582c', '95c421c3-f9a5-5ec9-894d-385d6ad843e8', 'oem', 'Bando Fan Belt 7PK1160 (7PK1160). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Ribs":"7","Length":"1160 mm"}'::jsonb, 2200, null, 35, 5, array['/parts/belt.svg']::text[], false, 6, 38, array[]::uuid[], true, '2026-12-14T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('b6f9a9bd-0ad2-54de-99bf-ecf910f14a46', 1800) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b6f9a9bd-0ad2-54de-99bf-ecf910f14a46', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b6f9a9bd-0ad2-54de-99bf-ecf910f14a46', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b6f9a9bd-0ad2-54de-99bf-ecf910f14a46', '696adb1c-a9e5-50e3-9ce7-569e9e9b985e') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('b18ca892-8433-558e-bba8-1a400c75b9e9', 'chloride-exide-ns40zl-battery-maintenance-free', 'Chloride Exide NS40ZL Battery (Maintenance-free)', 'NS40ZL-MF', array[]::text[], 'bd7eb826-90ac-55d3-937f-e68c9c85a497', 'd2961428-e96a-5da0-8d35-7be2b1d58549', 'oem', 'Chloride Exide NS40ZL Battery (Maintenance-free) (NS40ZL-MF). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Capacity":"35 Ah","CCA":"300 A","Terminal":"Left positive (L)","Warranty":"12 months"}'::jsonb, 8900, null, 18, 5, array['/parts/battery.svg']::text[], false, 12, 79, array[]::uuid[], true, '2026-08-25T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('b18ca892-8433-558e-bba8-1a400c75b9e9', 7600) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b18ca892-8433-558e-bba8-1a400c75b9e9', '769bdc28-a00c-5063-8b62-deccfea76d43') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b18ca892-8433-558e-bba8-1a400c75b9e9', 'e5a324b5-a25f-5cf5-a754-d007f32f8d56') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b18ca892-8433-558e-bba8-1a400c75b9e9', 'a00d2acd-5597-5b2f-95b1-42a164ece59e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b18ca892-8433-558e-bba8-1a400c75b9e9', '645820b5-81bf-5ba6-b62e-755f3ffdf133') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b18ca892-8433-558e-bba8-1a400c75b9e9', '2227e89b-94bd-5cc6-a009-0ffebaaee061') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b18ca892-8433-558e-bba8-1a400c75b9e9', 'ab967db8-3f18-5025-ae12-3ad549082715') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b18ca892-8433-558e-bba8-1a400c75b9e9', '701892dc-5e12-5a4d-9eb1-20fd8dea3675') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b18ca892-8433-558e-bba8-1a400c75b9e9', 'ea73606c-6b6f-5271-ac21-75f1fc07108b') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b18ca892-8433-558e-bba8-1a400c75b9e9', '5a561997-17c6-5291-8504-5691f40d6b8a') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('b2dd42fe-bd5c-5916-9dc7-5f3fec9f62e5', 'gs-yuasa-55d23l-battery', 'GS Yuasa 55D23L Battery', '55D23L-MF', array[]::text[], 'f6d515c5-387a-5450-89ef-acec8aca1924', 'd2961428-e96a-5da0-8d35-7be2b1d58549', 'oem', 'GS Yuasa 55D23L Battery (55D23L-MF). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Capacity":"60 Ah","CCA":"440 A","Terminal":"Left positive (L)"}'::jsonb, 13800, null, 10, 5, array['/parts/battery.svg']::text[], false, 18, 57, array[]::uuid[], true, '2026-11-13T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('b2dd42fe-bd5c-5916-9dc7-5f3fec9f62e5', 11900) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b2dd42fe-bd5c-5916-9dc7-5f3fec9f62e5', '0bda87a0-a85a-5049-bd85-5eac7fe68823') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b2dd42fe-bd5c-5916-9dc7-5f3fec9f62e5', 'e92337db-fb5e-5e16-9d02-dfc23da1873b') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b2dd42fe-bd5c-5916-9dc7-5f3fec9f62e5', 'deabbb22-a6ed-5d3a-bf4f-72921b8578eb') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b2dd42fe-bd5c-5916-9dc7-5f3fec9f62e5', '3754d6ec-6c3f-5045-aba5-d8d840ffd586') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b2dd42fe-bd5c-5916-9dc7-5f3fec9f62e5', '832041f3-4d07-534b-9d38-183f77c61b30') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b2dd42fe-bd5c-5916-9dc7-5f3fec9f62e5', '4a0a29c1-cef3-5e14-bffa-e1d3673a327e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('b2dd42fe-bd5c-5916-9dc7-5f3fec9f62e5', 'af3a43a0-0c9f-5bb0-b335-ca7fdfa070ce') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('269398cf-0dcb-54dc-a9f8-a8870b2f7734', 'philips-x-tremevision-h4-bulbs-pair', 'Philips X-tremeVision H4 Bulbs (Pair)', '12342XVPS2', array[]::text[], '4bad8fcd-3ab1-5da0-851e-8d581c2a7be3', 'd2961428-e96a-5da0-8d35-7be2b1d58549', 'oem', 'Philips X-tremeVision H4 Bulbs (Pair) (12342XVPS2). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Fitting":"H4 / P43t","Power":"60/55 W","Brightness":"Up to +150%"}'::jsonb, 2600, 3200, 40, 5, array['/parts/bulb.svg']::text[], false, 0, 45, array[]::uuid[], true, '2026-12-16T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('269398cf-0dcb-54dc-a9f8-a8870b2f7734', 2150) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('269398cf-0dcb-54dc-a9f8-a8870b2f7734', '696adb1c-a9e5-50e3-9ce7-569e9e9b985e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('269398cf-0dcb-54dc-a9f8-a8870b2f7734', '769bdc28-a00c-5063-8b62-deccfea76d43') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('269398cf-0dcb-54dc-a9f8-a8870b2f7734', 'cb5f6768-16ca-5e55-b192-d9494fddb8fa') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('269398cf-0dcb-54dc-a9f8-a8870b2f7734', '645820b5-81bf-5ba6-b62e-755f3ffdf133') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('269398cf-0dcb-54dc-a9f8-a8870b2f7734', 'ea73606c-6b6f-5271-ac21-75f1fc07108b') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('269398cf-0dcb-54dc-a9f8-a8870b2f7734', 'c009358d-3c92-5fa8-b554-62831a5c8513') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('5d3cbd9c-2607-593f-8fa2-aa6a70001ef9', 'toyota-super-long-life-coolant-2l-pink', 'Toyota Super Long Life Coolant 2L (Pink)', '08889-80070', array['08889-80070']::text[], '822c26fd-458c-5e9f-aa42-3d9bd71568c7', 'af12476d-96e4-5b5c-a08c-8eee44e9e2c3', 'genuine', 'Toyota Super Long Life Coolant 2L (Pink) (08889-80070). Genuine manufacturer part in original packaging, sourced from authorised distributors. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Type":"Pre-mixed 50/50","Volume":"2 litres","Colour":"Pink"}'::jsonb, 2400, null, 55, 5, array['/parts/coolant.svg']::text[], false, 0, 69, array[]::uuid[], true, '2026-07-26T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('5d3cbd9c-2607-593f-8fa2-aa6a70001ef9', 2000) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5d3cbd9c-2607-593f-8fa2-aa6a70001ef9', '696adb1c-a9e5-50e3-9ce7-569e9e9b985e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5d3cbd9c-2607-593f-8fa2-aa6a70001ef9', '1eb3c45c-4490-5b32-b1dd-cfcc1243d427') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5d3cbd9c-2607-593f-8fa2-aa6a70001ef9', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5d3cbd9c-2607-593f-8fa2-aa6a70001ef9', '9936ec9c-21a3-576e-bed4-79596e25f0ec') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5d3cbd9c-2607-593f-8fa2-aa6a70001ef9', 'cb5f6768-16ca-5e55-b192-d9494fddb8fa') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5d3cbd9c-2607-593f-8fa2-aa6a70001ef9', '30432a5f-59dc-5e10-958a-d0a3c3a0d552') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5d3cbd9c-2607-593f-8fa2-aa6a70001ef9', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5d3cbd9c-2607-593f-8fa2-aa6a70001ef9', '769bdc28-a00c-5063-8b62-deccfea76d43') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5d3cbd9c-2607-593f-8fa2-aa6a70001ef9', 'e5a324b5-a25f-5cf5-a754-d007f32f8d56') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5d3cbd9c-2607-593f-8fa2-aa6a70001ef9', 'a00d2acd-5597-5b2f-95b1-42a164ece59e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5d3cbd9c-2607-593f-8fa2-aa6a70001ef9', '832041f3-4d07-534b-9d38-183f77c61b30') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('f2c385ce-47e7-5268-98cf-6a4f70e6f527', 'koyo-radiator-probox-fielder-automatic', 'Koyo Radiator – Probox / Fielder (Automatic)', 'PL010845', array['16400-21240','16400-21150']::text[], 'fd39e13b-2fe9-56c7-af1b-88c8b9a783c8', 'af12476d-96e4-5b5c-a08c-8eee44e9e2c3', 'oem', 'Koyo Radiator – Probox / Fielder (Automatic) (PL010845). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Transmission":"Automatic","Core":"Aluminium / plastic tanks","Core size":"350 x 655 mm"}'::jsonb, 13500, null, 5, 5, array['/parts/radiator.svg']::text[], false, 12, 36, array['5d3cbd9c-2607-593f-8fa2-aa6a70001ef9']::uuid[], true, '2026-11-28T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('f2c385ce-47e7-5268-98cf-6a4f70e6f527', 11400) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('f2c385ce-47e7-5268-98cf-6a4f70e6f527', '696adb1c-a9e5-50e3-9ce7-569e9e9b985e') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('f2c385ce-47e7-5268-98cf-6a4f70e6f527', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('c13d964f-54ea-5b37-8d18-1c7530bd544e', 'koito-headlamp-fielder-nze141-left', 'Koito Headlamp – Fielder NZE141 (Left)', '12-524', array['81170-12A90']::text[], 'aa6687ad-ab56-5d6d-b14f-540d144aaab6', 'a0d81b52-6d88-5323-956e-b1ed7126982a', 'oem', 'Koito Headlamp – Fielder NZE141 (Left) (12-524). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Side":"Left (passenger)","Bulb type":"HID / H4 variant – confirm with us","Levelling":"Manual"}'::jsonb, 16500, null, 3, 5, array['/parts/headlamp.svg']::text[], false, 6, 30, array[]::uuid[], true, '2026-12-03T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('c13d964f-54ea-5b37-8d18-1c7530bd544e', 14000) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c13d964f-54ea-5b37-8d18-1c7530bd544e', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('10f562c8-45b5-54c6-81e2-818126000b76', 'bosch-aerotwin-wiper-blade-set-26-16', 'Bosch Aerotwin Wiper Blade Set 26"/16"', 'A929S', array[]::text[], 'a8d2cd72-4ac8-502a-9f5e-17242e0f3c37', 'a0d81b52-6d88-5323-956e-b1ed7126982a', 'oem', 'Bosch Aerotwin Wiper Blade Set 26"/16" (A929S). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Sizes":"650 mm + 400 mm","Type":"Flat blade","Connector":"Hook"}'::jsonb, 3400, null, 30, 5, array['/parts/wiper.svg']::text[], false, 0, 53, array[]::uuid[], true, '2026-12-08T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('10f562c8-45b5-54c6-81e2-818126000b76', 2800) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('10f562c8-45b5-54c6-81e2-818126000b76', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('10f562c8-45b5-54c6-81e2-818126000b76', '9936ec9c-21a3-576e-bed4-79596e25f0ec') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('10f562c8-45b5-54c6-81e2-818126000b76', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('10f562c8-45b5-54c6-81e2-818126000b76', '832041f3-4d07-534b-9d38-183f77c61b30') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('5563413c-15f4-5c75-8a09-186439481018', 'bridgestone-ecopia-ep150-185-65-r15', 'Bridgestone Ecopia EP150 185/65 R15', 'EP150-1856515', array[]::text[], 'af19da82-97fd-544a-b3e8-1606b95a87b2', '84005396-3f2c-5c2d-bd71-994cb74f4378', 'oem', 'Bridgestone Ecopia EP150 185/65 R15 (EP150-1856515). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Size":"185/65 R15","Load / speed":"88H","Sold as":"Single tyre"}'::jsonb, 11800, null, 32, 5, array['/parts/tyre.svg']::text[], false, 0, 76, array[]::uuid[], true, '2026-09-04T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('5563413c-15f4-5c75-8a09-186439481018', 10200) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5563413c-15f4-5c75-8a09-186439481018', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5563413c-15f4-5c75-8a09-186439481018', '9936ec9c-21a3-576e-bed4-79596e25f0ec') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5563413c-15f4-5c75-8a09-186439481018', '30432a5f-59dc-5e10-958a-d0a3c3a0d552') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5563413c-15f4-5c75-8a09-186439481018', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('5563413c-15f4-5c75-8a09-186439481018', '2227e89b-94bd-5cc6-a009-0ffebaaee061') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('cd276fd9-c67e-5939-bdfb-e9993948847c', 'dunlop-enasave-ec300-175-65-r14', 'Dunlop Enasave EC300+ 175/65 R14', 'EC300-1756514', array[]::text[], '7160526c-c975-539c-91af-d7b54f5dfd39', '84005396-3f2c-5c2d-bd71-994cb74f4378', 'oem', 'Dunlop Enasave EC300+ 175/65 R14 (EC300-1756514). OEM-equivalent quality from a recognised original-equipment supplier – the same standard as the factory part at a better price. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Size":"175/65 R14","Load / speed":"82S","Sold as":"Single tyre"}'::jsonb, 8900, null, 28, 5, array['/parts/tyre.svg']::text[], false, 0, 63, array[]::uuid[], true, '2026-12-15T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('cd276fd9-c67e-5939-bdfb-e9993948847c', 7700) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('cd276fd9-c67e-5939-bdfb-e9993948847c', 'cb5f6768-16ca-5e55-b192-d9494fddb8fa') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('cd276fd9-c67e-5939-bdfb-e9993948847c', '645820b5-81bf-5ba6-b62e-755f3ffdf133') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('cd276fd9-c67e-5939-bdfb-e9993948847c', 'ab967db8-3f18-5025-ae12-3ad549082715') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('cd276fd9-c67e-5939-bdfb-e9993948847c', 'ea73606c-6b6f-5271-ac21-75f1fc07108b') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('cd276fd9-c67e-5939-bdfb-e9993948847c', '5a561997-17c6-5291-8504-5691f40d6b8a') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('cd276fd9-c67e-5939-bdfb-e9993948847c', '1eb3c45c-4490-5b32-b1dd-cfcc1243d427') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('c7310fff-66e0-50ff-8dab-e3c29185acb9', 'sailun-atrezzo-elite-185-65-r15', 'Sailun Atrezzo Elite 185/65 R15', 'ATR-1856515', array[]::text[], '03e16175-1c5a-5be7-96a9-b6767f891722', '84005396-3f2c-5c2d-bd71-994cb74f4378', 'budget', 'Sailun Atrezzo Elite 185/65 R15 (ATR-1856515). Budget-friendly aftermarket option, quality-checked by our team for everyday use. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Size":"185/65 R15","Load / speed":"88H","Sold as":"Single tyre"}'::jsonb, 6800, null, 50, 5, array['/parts/tyre.svg']::text[], false, 0, 59, array[]::uuid[], true, '2026-12-17T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('c7310fff-66e0-50ff-8dab-e3c29185acb9', 5800) on conflict (product_id) do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c7310fff-66e0-50ff-8dab-e3c29185acb9', '50ef0766-3359-54f7-8548-274aa38ddf84') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c7310fff-66e0-50ff-8dab-e3c29185acb9', '9936ec9c-21a3-576e-bed4-79596e25f0ec') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c7310fff-66e0-50ff-8dab-e3c29185acb9', '30432a5f-59dc-5e10-958a-d0a3c3a0d552') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c7310fff-66e0-50ff-8dab-e3c29185acb9', '43570a30-9451-548a-a371-56d4701accb9') on conflict do nothing;
insert into product_fitment (product_id, vehicle_id) values ('c7310fff-66e0-50ff-8dab-e3c29185acb9', '2227e89b-94bd-5cc6-a009-0ffebaaee061') on conflict do nothing;
insert into products (id, slug, name, part_number, oem_numbers, brand_id, category_id, grade, description, specs, price, compare_at_price, stock_qty, low_stock_threshold, images, universal, warranty_months, popularity, frequently_bought, is_active, created_at) values ('b403177a-cc39-51b2-838d-5781d3431489', 'magnetic-dashboard-phone-holder', 'Magnetic Dashboard Phone Holder', 'ACC-PH01', array[]::text[], '56e9756a-b8b1-5b82-b5d2-05fdb32cc511', 'e079c345-9c4d-543e-9115-8cde602e77d7', 'budget', 'Magnetic Dashboard Phone Holder (ACC-PH01). Budget-friendly aftermarket option, quality-checked by our team for everyday use. Checked against your vehicle before dispatch – contact us with your chassis number if unsure.', '{"Mount":"Dashboard / vent","Compatibility":"Phones up to 7\""}'::jsonb, 1200, 1500, 75, 5, array['/parts/phone-holder.svg']::text[], true, 0, 48, array[]::uuid[], true, '2026-12-13T09:00:00Z') on conflict (id) do nothing;
insert into product_trade_prices (product_id, trade_price) values ('b403177a-cc39-51b2-838d-5781d3431489', 900) on conflict (product_id) do nothing;
insert into promo_codes (code, kind, value, min_subtotal) values ('KARIBU10', 'percent', 10, 3000), ('GARAGE500', 'fixed', 500, 5000) on conflict (code) do nothing;
commit;
