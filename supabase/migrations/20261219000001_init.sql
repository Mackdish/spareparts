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
