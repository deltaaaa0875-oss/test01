-- ============================================================================
-- เตี๋ยวเรือโกบอยด์ · สาขา 8 ป่าแดด — Supabase PostgreSQL Schema
-- ============================================================================
-- Single idempotent script ready to paste & run in Supabase SQL Editor.
-- Safe to re-run multiple times without data loss.
--
-- Security Model (Tier 1 — Supabase Auth + Strict RLS):
--   - `anon` (Customers via ?table=XX):
--       * SELECT on `pos_settings` and `pos_menu_items`
--       * SELECT on `pos_orders` ONLY for active orders ('new','cooking','served')
--       * NO direct INSERT / UPDATE / DELETE on any table
--       * Places orders exclusively via SECURITY DEFINER RPC
--         `public.create_customer_order(...)` which validates table bounds,
--         menu availability, and authoritative server-side prices
--   - `authenticated` (Counter / Staff logged in via Supabase Auth):
--       * Full SELECT / INSERT / UPDATE / DELETE on all 4 tables
--       * Exclusive access to `pos_staff_config` (Google Sheets + Cloudinary credentials;
--         `anon` has ZERO grants or policies on `pos_staff_config`)
--
-- IMPORTANT: Never place Supabase secret / admin keys in client-side code or GitHub Pages.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

-- 1.1 Store settings & archived sales summary
create table if not exists public.pos_settings (
  store_id text primary key default 'default',
  table_count integer not null default 8 check (table_count between 1 and 50),
  disabled_noodles jsonb not null default '[]'::jsonb,
  categories jsonb,
  multi_noodle_categories jsonb,
  default_noodle_preset jsonb,
  staff_pin_hash text,
  archived_summary jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.pos_settings
  add column if not exists disabled_noodles jsonb not null default '[]'::jsonb;

alter table public.pos_settings
  add column if not exists categories jsonb;

alter table public.pos_settings
  add column if not exists multi_noodle_categories jsonb;

alter table public.pos_settings
  add column if not exists default_noodle_preset jsonb;

alter table public.pos_settings
  add column if not exists staff_pin_hash text;

-- Seed default store settings row (idempotent)
insert into public.pos_settings (store_id, table_count, archived_summary)
values ('default', 8, '{}'::jsonb)
on conflict (store_id) do nothing;

-- 1.2 Menu catalog
create table if not exists public.pos_menu_items (
  id text primary key,
  store_id text not null default 'default',
  name text not null,
  category text not null,
  price numeric(10,2) not null check (price > 0),
  description text not null default '',
  image integer,
  image_url text,
  available boolean not null default true,
  has_size boolean not null default false,
  has_noodle boolean not null default false,
  has_meat boolean not null default false,
  disabled_noodles jsonb not null default '[]'::jsonb,
  disabled_sizes jsonb not null default '[]'::jsonb,
  hidden_noodles jsonb not null default '[]'::jsonb,
  hidden_sizes jsonb not null default '[]'::jsonb,
  custom_noodles jsonb not null default '[]'::jsonb,
  custom_sizes jsonb not null default '[]'::jsonb,
  size_prices jsonb,
  allow_takeaway boolean not null default true,
  takeaway_price numeric(10,2) check (takeaway_price is null or takeaway_price > 0),
  takeaway_size_prices jsonb,
  takeaway_disabled_sizes jsonb not null default '[]'::jsonb,
  i18n jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.pos_menu_items
  add column if not exists has_meat boolean not null default false;

alter table public.pos_menu_items
  add column if not exists disabled_noodles jsonb not null default '[]'::jsonb;

alter table public.pos_menu_items
  add column if not exists disabled_sizes jsonb not null default '[]'::jsonb;

alter table public.pos_menu_items
  add column if not exists hidden_noodles jsonb not null default '[]'::jsonb;

alter table public.pos_menu_items
  add column if not exists hidden_sizes jsonb not null default '[]'::jsonb;

alter table public.pos_menu_items
  add column if not exists custom_noodles jsonb not null default '[]'::jsonb;

alter table public.pos_menu_items
  add column if not exists custom_sizes jsonb not null default '[]'::jsonb;

alter table public.pos_menu_items
  add column if not exists size_prices jsonb;

alter table public.pos_menu_items
  add column if not exists allow_takeaway boolean not null default true;

alter table public.pos_menu_items
  add column if not exists takeaway_price numeric(10,2);

alter table public.pos_menu_items
  add column if not exists takeaway_size_prices jsonb;

alter table public.pos_menu_items
  add column if not exists takeaway_disabled_sizes jsonb not null default '[]'::jsonb;

-- 1.3 Orders (PostgreSQL identity sequence prevents duplicate order numbers)
create table if not exists public.pos_orders (
  id bigint generated by default as identity primary key,
  store_id text not null default 'default',
  client_ref uuid unique,
  table_no text not null,
  status text not null default 'new'
    check (status in ('new', 'cooking', 'served', 'paid', 'void')),
  payment_method text
    check (payment_method is null or payment_method in ('cash', 'qr')),
  items jsonb not null default '[]'::jsonb,
  created_at bigint not null,
  paid_at bigint,
  voided_at bigint,
  voided_stage text,
  updated_at timestamptz not null default now()
);

-- 1.4 Staff-only private config (Google Sheets webhook/token & Cloudinary upload config)
-- Strictly accessible to `authenticated` staff only; `anon` (customers) has ZERO access.
create table if not exists public.pos_staff_config (
  store_id text primary key default 'default',
  cloudinary jsonb not null default '{}'::jsonb,
  sheets jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. INDEXES
-- ----------------------------------------------------------------------------

create index if not exists idx_pos_orders_store_status_created
  on public.pos_orders (store_id, status, created_at desc);

create index if not exists idx_pos_orders_store_table_status
  on public.pos_orders (store_id, table_no, status);

create index if not exists idx_pos_menu_items_store_sort
  on public.pos_menu_items (store_id, sort_order);

-- ----------------------------------------------------------------------------
-- 3. UPDATED_AT TRIGGERS
-- ----------------------------------------------------------------------------

create or replace function public.pos_set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_pos_settings_updated_at on public.pos_settings;
create trigger trg_pos_settings_updated_at
  before update on public.pos_settings
  for each row
  execute function public.pos_set_updated_at();

drop trigger if exists trg_pos_menu_items_updated_at on public.pos_menu_items;
create trigger trg_pos_menu_items_updated_at
  before update on public.pos_menu_items
  for each row
  execute function public.pos_set_updated_at();

drop trigger if exists trg_pos_orders_updated_at on public.pos_orders;
create trigger trg_pos_orders_updated_at
  before update on public.pos_orders
  for each row
  execute function public.pos_set_updated_at();

drop trigger if exists trg_pos_staff_config_updated_at on public.pos_staff_config;
create trigger trg_pos_staff_config_updated_at
  before update on public.pos_staff_config
  for each row
  execute function public.pos_set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) & TABLE GRANTS
-- ----------------------------------------------------------------------------

alter table public.pos_settings enable row level security;
alter table public.pos_menu_items enable row level security;
alter table public.pos_orders enable row level security;
alter table public.pos_staff_config enable row level security;

-- Least-privilege SQL grants (defense in depth alongside RLS)
revoke all on public.pos_settings, public.pos_menu_items, public.pos_orders from anon, authenticated;
revoke all on public.pos_staff_config from public, anon, authenticated;

grant select on public.pos_settings, public.pos_menu_items, public.pos_orders to anon;
grant select, insert, update, delete on public.pos_settings, public.pos_menu_items, public.pos_orders, public.pos_staff_config to authenticated;

do $$
declare
  v_seq text;
begin
  v_seq := pg_get_serial_sequence('public.pos_orders', 'id');
  if v_seq is not null then
    execute format('grant usage, select on sequence %s to authenticated', v_seq);
  end if;
end
$$;

-- 4.1 Policies for public.pos_settings
drop policy if exists pos_settings_anon_select on public.pos_settings;
create policy pos_settings_anon_select
  on public.pos_settings
  for select
  to anon
  using (true);

drop policy if exists pos_settings_auth_select on public.pos_settings;
create policy pos_settings_auth_select
  on public.pos_settings
  for select
  to authenticated
  using (true);

drop policy if exists pos_settings_auth_insert on public.pos_settings;
create policy pos_settings_auth_insert
  on public.pos_settings
  for insert
  to authenticated
  with check (true);

drop policy if exists pos_settings_auth_update on public.pos_settings;
create policy pos_settings_auth_update
  on public.pos_settings
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists pos_settings_auth_delete on public.pos_settings;
create policy pos_settings_auth_delete
  on public.pos_settings
  for delete
  to authenticated
  using (true);

-- 4.2 Policies for public.pos_menu_items
drop policy if exists pos_menu_items_anon_select on public.pos_menu_items;
create policy pos_menu_items_anon_select
  on public.pos_menu_items
  for select
  to anon
  using (true);

drop policy if exists pos_menu_items_auth_select on public.pos_menu_items;
create policy pos_menu_items_auth_select
  on public.pos_menu_items
  for select
  to authenticated
  using (true);

drop policy if exists pos_menu_items_auth_insert on public.pos_menu_items;
create policy pos_menu_items_auth_insert
  on public.pos_menu_items
  for insert
  to authenticated
  with check (true);

drop policy if exists pos_menu_items_auth_update on public.pos_menu_items;
create policy pos_menu_items_auth_update
  on public.pos_menu_items
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists pos_menu_items_auth_delete on public.pos_menu_items;
create policy pos_menu_items_auth_delete
  on public.pos_menu_items
  for delete
  to authenticated
  using (true);

-- 4.3 Policies for public.pos_orders
-- Customers (`anon`) may ONLY read active orders; historical `paid`/`void` sales are hidden.
drop policy if exists pos_orders_anon_select_active on public.pos_orders;
create policy pos_orders_anon_select_active
  on public.pos_orders
  for select
  to anon
  using (status in ('new', 'cooking', 'served'));

drop policy if exists pos_orders_auth_select on public.pos_orders;
create policy pos_orders_auth_select
  on public.pos_orders
  for select
  to authenticated
  using (true);

drop policy if exists pos_orders_auth_insert on public.pos_orders;
create policy pos_orders_auth_insert
  on public.pos_orders
  for insert
  to authenticated
  with check (true);

drop policy if exists pos_orders_auth_update on public.pos_orders;
create policy pos_orders_auth_update
  on public.pos_orders
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists pos_orders_auth_delete on public.pos_orders;
create policy pos_orders_auth_delete
  on public.pos_orders
  for delete
  to authenticated
  using (true);

-- 4.4 Policies for public.pos_staff_config (authenticated staff ONLY — no anon policies)
drop policy if exists pos_staff_config_auth_select on public.pos_staff_config;
create policy pos_staff_config_auth_select
  on public.pos_staff_config
  for select
  to authenticated
  using (true);

drop policy if exists pos_staff_config_auth_insert on public.pos_staff_config;
create policy pos_staff_config_auth_insert
  on public.pos_staff_config
  for insert
  to authenticated
  with check (true);

drop policy if exists pos_staff_config_auth_update on public.pos_staff_config;
create policy pos_staff_config_auth_update
  on public.pos_staff_config
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists pos_staff_config_auth_delete on public.pos_staff_config;
create policy pos_staff_config_auth_delete
  on public.pos_staff_config
  for delete
  to authenticated
  using (true);

-- ----------------------------------------------------------------------------
-- 5. SECURITY DEFINER RPC: public.create_customer_order
-- ----------------------------------------------------------------------------
-- Validates table number against pos_settings (1..table_count), verifies each
-- menu item exists & is available, computes authoritative unit price
-- (base price + size extra: regular +0, special +15, jumbo +30 when has_size),
-- sanitizes line fields, and guarantees idempotent retries via p_client_ref.

create or replace function public.create_customer_order(
  p_store_id text,
  p_table_no text,
  p_items jsonb,
  p_client_ref uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_store_id text;
  v_table_count integer;
  v_disabled_noodles jsonb := '[]'::jsonb;
  v_multi_noodle_categories jsonb := null;
  v_max_noodles integer := 2;
  v_raw_table text;
  v_table_num integer;
  v_table_no text;
  v_existing public.pos_orders%rowtype;
  v_inserted public.pos_orders%rowtype;
  v_item jsonb;
  v_item_id text;
  v_menu public.pos_menu_items%rowtype;
  v_qty integer;
  v_takeaway boolean;
  v_raw_size text;
  v_size text;
  v_size_label text;
  v_size_extra numeric(10,2);
  v_custom_price_text text;
  v_unit_price numeric(10,2);
  v_raw_noodle text;
  v_noodle text;
  v_noodle_label text;
  v_noodles jsonb;
  v_noodle_labels jsonb;
  v_noodle_candidates jsonb;
  v_resolved_noodle text;
  v_resolved_noodle_label text;
  v_custom_opt jsonb;
  v_raw_meat text;
  v_meat text;
  v_opt_text text;
  v_options jsonb;
  v_note text;
  v_clean_item jsonb;
  v_sanitized_items jsonb := '[]'::jsonb;
  v_created_at bigint;
begin
  v_store_id := coalesce(nullif(btrim(p_store_id), ''), 'default');

  -- Idempotent retry check: return existing order if client_ref already persisted
  if p_client_ref is not null then
    select *
      into v_existing
      from public.pos_orders
     where client_ref = p_client_ref
       and store_id = v_store_id;

    if found then
      return to_jsonb(v_existing);
    end if;
  end if;

  -- Load table_count bounds, disabled_noodles, and multi_noodle_categories from pos_settings (fallback to default 8)
  select table_count,
         coalesce(disabled_noodles, '[]'::jsonb),
         coalesce(multi_noodle_categories, archived_summary->'_multiNoodleCategories')
    into v_table_count, v_disabled_noodles, v_multi_noodle_categories
    from public.pos_settings
   where store_id = v_store_id;

  if not found or v_table_count is null then
    v_table_count := 8;
    v_disabled_noodles := '[]'::jsonb;
    v_multi_noodle_categories := null;
  end if;

  -- Validate table number within 1..table_count and normalize to 2-digit text ('01'..'50')
  v_raw_table := btrim(coalesce(p_table_no, ''));
  if v_raw_table !~ '^\d{1,2}$' then
    raise exception 'Invalid table number: %', p_table_no
      using errcode = '22023';
  end if;

  v_table_num := v_raw_table::integer;
  if v_table_num < 1 or v_table_num > v_table_count then
    raise exception 'Table number % is out of range (1..%)', v_table_num, v_table_count
      using errcode = '22023';
  end if;
  v_table_no := lpad(v_table_num::text, 2, '0');

  -- Validate non-empty items JSON array
  if p_items is null
     or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'Order items must be a non-empty JSON array'
      using errcode = '22023';
  end if;

  if jsonb_array_length(p_items) > 100 then
    raise exception 'Order exceeds maximum allowed line items (100)'
      using errcode = '22023';
  end if;

  -- Validate and sanitize every item against authoritative pos_menu_items
  for v_item in
    select value from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'Each order item must be a JSON object'
        using errcode = '22023';
    end if;

    v_item_id := nullif(btrim(coalesce(v_item->>'itemId', v_item->>'id', '')), '');
    if v_item_id is null then
      raise exception 'Order item is missing itemId'
        using errcode = '22023';
    end if;

    select *
      into v_menu
      from public.pos_menu_items
     where id = v_item_id
       and store_id = v_store_id
       and available = true;

    if not found then
      raise exception 'Menu item "%" is unavailable or does not exist', v_item_id
        using errcode = 'P0002';
    end if;

    -- Sanitize quantity (>= 1, capped at 999)
    if jsonb_typeof(v_item->'qty') = 'number' then
      v_qty := floor((v_item->>'qty')::numeric)::integer;
    elsif jsonb_typeof(v_item->'qty') = 'string'
          and btrim(v_item->>'qty') ~ '^\d+$' then
      v_qty := btrim(v_item->>'qty')::integer;
    else
      v_qty := 1;
    end if;

    if v_qty is null or v_qty < 1 then
      v_qty := 1;
    elsif v_qty > 999 then
      v_qty := 999;
    end if;

    -- Sanitize takeaway flag & enforce allow_takeaway
    v_takeaway := case
      when jsonb_typeof(v_item->'takeaway') = 'boolean' then (v_item->>'takeaway')::boolean
      when lower(btrim(coalesce(v_item->>'takeaway', ''))) in ('true', '1', 'yes') then true
      else false
    end;

    if v_takeaway and (
      coalesce(v_menu.allow_takeaway, true) = false
      or (jsonb_typeof(v_menu.i18n->'_allowTakeaway') = 'boolean' and (v_menu.i18n->>'_allowTakeaway')::boolean = false)
    ) then
      raise exception 'Menu item "%" is dine-in only (takeaway not allowed)', v_item_id
        using errcode = 'P0002';
    end if;

    -- Sanitize size & compute authoritative size extra (only when menu.has_size = true)
    v_size_label := null;
    if v_menu.has_size then
      v_raw_size := btrim(coalesce(v_item->>'size', ''));
      v_custom_opt := null;
      if lower(v_raw_size) in ('regular', 'special', 'jumbo') then
        v_size := lower(v_raw_size);
      else
        select elem into v_custom_opt
          from jsonb_array_elements(
            case
              when jsonb_typeof(v_menu.custom_sizes) = 'array' and jsonb_array_length(v_menu.custom_sizes) > 0 then v_menu.custom_sizes
              when jsonb_typeof(v_menu.i18n->'_customSizes') = 'array' then v_menu.i18n->'_customSizes'
              else '[]'::jsonb
            end
          ) as elem
         where elem->>'id' = v_raw_size
         limit 1;
        if v_custom_opt is not null then
          v_size := v_raw_size;
          v_size_label := left(btrim(coalesce(v_custom_opt->>'label', '')), 40);
        else
          v_size := 'regular';
        end if;
      end if;

      if (jsonb_typeof(v_menu.hidden_sizes) = 'array' and v_menu.hidden_sizes ? v_size)
         or (jsonb_typeof(v_menu.i18n->'_hiddenSizes') = 'array' and (v_menu.i18n->'_hiddenSizes') ? v_size) then
        raise exception 'Size "%" is not available for this item', v_size
          using errcode = 'P0002';
      end if;

      if (jsonb_typeof(v_menu.disabled_sizes) = 'array' and v_menu.disabled_sizes ? v_size)
         or (jsonb_typeof(v_menu.i18n->'_disabledSizes') = 'array' and (v_menu.i18n->'_disabledSizes') ? v_size) then
        raise exception 'Size "%" is currently sold out for this item', v_size
          using errcode = 'P0002';
      end if;

      if v_takeaway and (
        (jsonb_typeof(v_menu.takeaway_disabled_sizes) = 'array' and v_menu.takeaway_disabled_sizes ? v_size)
        or (jsonb_typeof(v_menu.i18n->'_takeawayDisabledSizes') = 'array' and (v_menu.i18n->'_takeawayDisabledSizes') ? v_size)
      ) then
        raise exception 'Size "%" is dine-in only (takeaway not allowed)', v_size
          using errcode = 'P0002';
      end if;

      if v_custom_opt is not null then
        v_custom_price_text := btrim(coalesce(v_custom_opt->>'price', ''));
        if v_custom_price_text ~ '^\d+(\.\d+)?$' and (v_custom_price_text)::numeric > 0 then
          v_unit_price := round((v_custom_price_text)::numeric, 2);
        else
          v_unit_price := round((v_menu.price)::numeric, 2);
        end if;
      else
        v_size_extra := case v_size
          when 'special' then 15::numeric
          when 'jumbo' then 30::numeric
          else 0::numeric
        end;

        v_custom_price_text := btrim(coalesce(v_menu.size_prices->>v_size, v_menu.i18n->'_sizePrices'->>v_size, ''));
        if v_custom_price_text ~ '^\d+(\.\d+)?$' and (v_custom_price_text)::numeric > 0 then
          v_unit_price := round((v_custom_price_text)::numeric, 2);
        else
          v_unit_price := round((v_menu.price + v_size_extra)::numeric, 2);
        end if;
      end if;

      if v_takeaway then
        v_custom_price_text := btrim(coalesce(v_menu.takeaway_size_prices->>v_size, v_menu.i18n->'_takeawaySizePrices'->>v_size, ''));
        if v_custom_price_text ~ '^\d+(\.\d+)?$' and (v_custom_price_text)::numeric > 0 then
          v_unit_price := round((v_custom_price_text)::numeric, 2);
        end if;
      end if;
    else
      v_size := null;
      v_size_extra := 0::numeric;
      v_unit_price := round((v_menu.price)::numeric, 2);
      if v_takeaway then
        v_custom_price_text := btrim(coalesce(v_menu.takeaway_price::text, v_menu.i18n->>'_takeawayPrice', ''));
        if v_custom_price_text ~ '^\d+(\.\d+)?$' and (v_custom_price_text)::numeric > 0 then
          v_unit_price := round((v_custom_price_text)::numeric, 2);
        end if;
      end if;
    end if;

    -- Sanitize noodle choices (up to 2 distinct noodles when menu.has_noodle = true)
    v_noodle := null;
    v_noodle_label := null;
    v_noodles := '[]'::jsonb;
    v_noodle_labels := '{}'::jsonb;
    if v_menu.has_noodle then
      v_max_noodles := case
        when jsonb_typeof(v_multi_noodle_categories) = 'array' then
          case when v_multi_noodle_categories ? v_menu.category then 2 else 1 end
        else 2
      end;
      if jsonb_typeof(v_item->'noodles') = 'array' and jsonb_array_length(v_item->'noodles') > 0 then
        v_noodle_candidates := v_item->'noodles';
      else
        v_noodle_candidates := jsonb_build_array(coalesce(v_item->>'noodle', ''));
      end if;

      for v_raw_noodle in
        select btrim(elem)
          from jsonb_array_elements_text(v_noodle_candidates) as elem
         where btrim(elem) <> ''
      loop
        exit when jsonb_array_length(v_noodles) >= v_max_noodles;
        v_resolved_noodle := null;
        v_resolved_noodle_label := null;
        v_custom_opt := null;

        if lower(v_raw_noodle) in ('sen-lek', 'sen-mee', 'bamee', 'sen-yai', 'woonsen', 'gaolao') then
          v_resolved_noodle := lower(v_raw_noodle);
        else
          select elem into v_custom_opt
            from jsonb_array_elements(
              case
                when jsonb_typeof(v_menu.custom_noodles) = 'array' and jsonb_array_length(v_menu.custom_noodles) > 0 then v_menu.custom_noodles
                when jsonb_typeof(v_menu.i18n->'_customNoodles') = 'array' then v_menu.i18n->'_customNoodles'
                else '[]'::jsonb
              end
            ) as elem
           where elem->>'id' = v_raw_noodle
           limit 1;
          if v_custom_opt is not null then
            v_resolved_noodle := v_raw_noodle;
            v_resolved_noodle_label := left(btrim(coalesce(v_custom_opt->>'label', '')), 40);
          end if;
        end if;

        if v_resolved_noodle is not null and not (v_noodles ? v_resolved_noodle) then
          if (jsonb_typeof(v_menu.hidden_noodles) = 'array' and v_menu.hidden_noodles ? v_resolved_noodle)
             or (jsonb_typeof(v_menu.i18n->'_hiddenNoodles') = 'array' and (v_menu.i18n->'_hiddenNoodles') ? v_resolved_noodle) then
            raise exception 'Noodle type "%" is not available for this item', v_resolved_noodle
              using errcode = 'P0002';
          end if;
          if (jsonb_typeof(v_menu.disabled_noodles) = 'array' and v_menu.disabled_noodles ? v_resolved_noodle)
             or (jsonb_typeof(v_menu.i18n->'_disabledNoodles') = 'array' and (v_menu.i18n->'_disabledNoodles') ? v_resolved_noodle) then
            raise exception 'Noodle type "%" is currently sold out for this item', v_resolved_noodle
              using errcode = 'P0002';
          end if;
          if jsonb_typeof(v_disabled_noodles) = 'array' and v_disabled_noodles ? v_resolved_noodle then
            raise exception 'Noodle type "%" is currently sold out', v_resolved_noodle
              using errcode = 'P0002';
          end if;

          v_noodles := v_noodles || jsonb_build_array(to_jsonb(v_resolved_noodle));
          if v_resolved_noodle_label is not null and v_resolved_noodle_label <> '' then
            v_noodle_labels := v_noodle_labels || jsonb_build_object(v_resolved_noodle, v_resolved_noodle_label);
          end if;
        end if;
      end loop;

      if jsonb_array_length(v_noodles) = 0 then
        v_resolved_noodle := 'sen-lek';
        if (jsonb_typeof(v_menu.hidden_noodles) = 'array' and v_menu.hidden_noodles ? v_resolved_noodle)
           or (jsonb_typeof(v_menu.i18n->'_hiddenNoodles') = 'array' and (v_menu.i18n->'_hiddenNoodles') ? v_resolved_noodle) then
          raise exception 'Noodle type "%" is not available for this item', v_resolved_noodle
            using errcode = 'P0002';
        end if;
        if (jsonb_typeof(v_menu.disabled_noodles) = 'array' and v_menu.disabled_noodles ? v_resolved_noodle)
           or (jsonb_typeof(v_menu.i18n->'_disabledNoodles') = 'array' and (v_menu.i18n->'_disabledNoodles') ? v_resolved_noodle) then
          raise exception 'Noodle type "%" is currently sold out for this item', v_resolved_noodle
            using errcode = 'P0002';
        end if;
        if jsonb_typeof(v_disabled_noodles) = 'array' and v_disabled_noodles ? v_resolved_noodle then
          raise exception 'Noodle type "%" is currently sold out', v_resolved_noodle
            using errcode = 'P0002';
        end if;
        v_noodles := jsonb_build_array(to_jsonb(v_resolved_noodle));
      end if;

      v_noodle := v_noodles->>0;
      v_noodle_label := nullif(v_noodle_labels->>v_noodle, '');
    end if;

    -- Sanitize options array (max 20 non-empty strings, max 100 chars each), stripping internal tokens
    v_raw_meat := lower(btrim(coalesce(v_item->>'meat', '')));
    v_options := '[]'::jsonb;
    if jsonb_typeof(v_item->'options') = 'array' then
      for v_opt_text in
        select left(btrim(elem), 100)
          from jsonb_array_elements_text(v_item->'options') as elem
         where btrim(elem) <> ''
         limit 20
      loop
        if lower(v_opt_text) in ('meat:pork', 'meat:beef') then
          if v_raw_meat = '' then
            v_raw_meat := substring(lower(v_opt_text) from 6);
          end if;
        elsif lower(v_opt_text) = 'noodle:gaolao'
           or lower(v_opt_text) like 'cnoodle:%'
           or lower(v_opt_text) like 'noodle2:%'
           or lower(v_opt_text) like 'cnoodle2:%'
           or lower(v_opt_text) like 'csize:%' then
          null;
        else
          v_options := v_options || jsonb_build_array(to_jsonb(v_opt_text));
        end if;
      end loop;
    end if;

    -- Sanitize meat choice (only when menu.has_meat = true)
    if v_menu.has_meat then
      if v_raw_meat in ('pork', 'beef') then
        v_meat := v_raw_meat;
      else
        v_meat := 'pork';
      end if;
    else
      v_meat := null;
    end if;

    -- Sanitize customer note (max 300 chars)
    v_note := left(btrim(coalesce(v_item->>'note', '')), 300);

    -- Construct sanitized order item matching frontend buildOrderItems() schema
    v_clean_item := jsonb_build_object(
      'itemId', v_menu.id,
      'name', v_menu.name,
      'price', v_unit_price,
      'image', v_menu.image,
      'qty', v_qty,
      'takeaway', v_takeaway,
      'size', v_size,
      'noodle', v_noodle,
      'meat', v_meat,
      'options', v_options,
      'note', v_note
    );
    if v_size_label is not null and v_size_label <> '' then
      v_clean_item := v_clean_item || jsonb_build_object('sizeLabel', v_size_label);
    end if;
    if v_noodles is not null and jsonb_array_length(v_noodles) > 0 then
      v_clean_item := v_clean_item || jsonb_build_object('noodles', v_noodles);
    end if;
    if v_noodle_label is not null and v_noodle_label <> '' then
      v_clean_item := v_clean_item || jsonb_build_object('noodleLabel', v_noodle_label);
    end if;
    if v_noodle_labels is not null and v_noodle_labels <> '{}'::jsonb then
      v_clean_item := v_clean_item || jsonb_build_object('noodleLabels', v_noodle_labels);
    end if;

    if v_menu.image_url is not null and btrim(v_menu.image_url) <> '' then
      v_clean_item := v_clean_item || jsonb_build_object('imageUrl', btrim(v_menu.image_url));
    end if;

    if v_menu.i18n is not null
       and jsonb_typeof(v_menu.i18n) = 'object'
       and v_menu.i18n <> '{}'::jsonb then
      v_clean_item := v_clean_item || jsonb_build_object('i18n', v_menu.i18n);
    end if;

    v_sanitized_items := v_sanitized_items || jsonb_build_array(v_clean_item);
  end loop;

  v_created_at := (extract(epoch from now()) * 1000)::bigint;

  insert into public.pos_orders (
    store_id,
    client_ref,
    table_no,
    status,
    payment_method,
    items,
    created_at
  )
  values (
    v_store_id,
    p_client_ref,
    v_table_no,
    'new',
    null,
    v_sanitized_items,
    v_created_at
  )
  on conflict (client_ref) do nothing
  returning * into v_inserted;

  -- Handle concurrent idempotent retry with identical client_ref
  if not found and p_client_ref is not null then
    select *
      into v_inserted
      from public.pos_orders
     where client_ref = p_client_ref
       and store_id = v_store_id;

    if not found then
      raise exception 'Order client_ref conflict'
        using errcode = '23505';
    end if;
  end if;

  return to_jsonb(v_inserted);
end;
$$;

revoke all on function public.create_customer_order(text, text, jsonb, uuid) from public;
grant execute on function public.create_customer_order(text, text, jsonb, uuid) to anon, authenticated;

-- 5.2 Staff-only RPC to clear test orders, reset archived sales totals to 0,
-- and restart pos_orders identity sequence at 1 when the table becomes empty.
create or replace function public.reset_store_orders(
  p_store_id text default 'default'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_store_id text;
  v_deleted integer := 0;
  v_remaining integer := 0;
  v_sequence_reset boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Authentication required'
      using errcode = '42501';
  end if;

  v_store_id := coalesce(nullif(btrim(p_store_id), ''), 'default');

  delete from public.pos_orders
   where store_id = v_store_id;
  get diagnostics v_deleted = row_count;

  update public.pos_settings
     set archived_summary = coalesce(archived_summary, '{}'::jsonb) || jsonb_build_object(
           'orderCount', 0,
           'voidOrderCount', 0,
           'dishCount', 0,
           'totalRevenue', 0,
           'cashRevenue', 0,
           'qrRevenue', 0,
           'lastArchivedAt', null
         ),
         updated_at = now()
   where store_id = v_store_id;

  select count(*)::integer into v_remaining from public.pos_orders;
  if v_remaining = 0 then
    perform setval(pg_get_serial_sequence('public.pos_orders', 'id'), 1, false);
    v_sequence_reset := true;
  end if;

  return jsonb_build_object(
    'deleted', v_deleted,
    'sequenceReset', v_sequence_reset
  );
end;
$$;

revoke all on function public.reset_store_orders(text) from public;
grant execute on function public.reset_store_orders(text) to authenticated;

-- ----------------------------------------------------------------------------
-- 6. REALTIME PUBLICATION (IDEMPOTENT)
-- ----------------------------------------------------------------------------

do $$
begin
  begin
    alter publication supabase_realtime add table public.pos_settings;
  exception
    when duplicate_object then null;
    when undefined_object then null;
  end;

  begin
    alter publication supabase_realtime add table public.pos_menu_items;
  exception
    when duplicate_object then null;
    when undefined_object then null;
  end;

  begin
    alter publication supabase_realtime add table public.pos_orders;
  exception
    when duplicate_object then null;
    when undefined_object then null;
  end;

  begin
    alter publication supabase_realtime add table public.pos_staff_config;
  exception
    when duplicate_object then null;
    when undefined_object then null;
  end;
end
$$;
