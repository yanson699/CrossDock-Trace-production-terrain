-- CrossDock Trace production schema
-- À exécuter dans Supabase > SQL Editor sur un projet neuf.
-- L'application utilise NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY.

create extension if not exists "pgcrypto";

do $$ begin
  create type public.operation_status as enum ('brouillon', 'en_cours', 'validee', 'annulee');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.pallet_condition as enum ('conforme', 'abimee', 'litige');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.pallet_status as enum ('recue', 'en_attente', 'prete', 'expediee', 'ajout_manuel_hors_stock', 'litige', 'retard', 'annulee');
exception when duplicate_object then null; end $$;

do $$ begin
  alter type public.pallet_status add value if not exists 'ajout_manuel_hors_stock';
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.bay_code as enum ('JAPA', 'JAPL', 'JADI');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.generated_document_type as enum ('delivery_note', 'reception_report');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.generated_document_status as enum ('genere', 'archive');
exception when duplicate_object then null; end $$;

create table if not exists public.receptions (
  id text primary key,
  number text not null unique,
  status public.operation_status not null default 'en_cours',
  delivery_note text not null default '',
  carrier text not null default '',
  bay public.bay_code not null default 'JAPA',
  comments text,
  pallet_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  validated_at timestamptz,
  cancelled_at timestamptz
);

create table if not exists public.reception_suppliers (
  id text primary key,
  reception_id text not null references public.receptions(id) on delete cascade,
  supplier_name text not null,
  sort_order integer not null default 0
);

create table if not exists public.reception_items (
  id text primary key,
  supplier_id text not null references public.reception_suppliers(id) on delete cascade,
  reference text not null,
  pallet_count integer not null check (pallet_count > 0),
  quantity integer not null check (quantity > 0),
  condition public.pallet_condition not null default 'conforme',
  comments text,
  sort_order integer not null default 0
);

create table if not exists public.shipments (
  id text primary key,
  number text not null unique,
  status public.operation_status not null default 'en_cours',
  destination text not null default '',
  delivery_note text not null default '',
  carrier text not null default '',
  tour_number text not null default '',
  comments text,
  pallet_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  validated_at timestamptz,
  cancelled_at timestamptz
);

create table if not exists public.shipment_suppliers (
  id text primary key,
  shipment_id text not null references public.shipments(id) on delete cascade,
  supplier_name text not null,
  sort_order integer not null default 0
);

create table if not exists public.shipment_items (
  id text primary key,
  supplier_id text not null references public.shipment_suppliers(id) on delete cascade,
  reference text not null,
  pallet_count integer not null check (pallet_count > 0),
  quantity integer not null check (quantity > 0),
  condition public.pallet_condition not null default 'conforme',
  comments text,
  sort_order integer not null default 0
);

create table if not exists public.pallets (
  id text primary key,
  code text not null unique,
  supplier text not null,
  received_at timestamptz not null,
  article_reference text not null,
  quantity integer not null check (quantity > 0),
  condition public.pallet_condition not null default 'conforme',
  dispute_photo text,
  carrier text not null default '',
  delivery_note text not null default '',
  bay public.bay_code not null default 'JAPA',
  status public.pallet_status not null default 'en_attente',
  reception_id text references public.receptions(id) on delete set null,
  reception_number text,
  shipment_id text references public.shipments(id) on delete set null,
  shipment_number text,
  destination text,
  manual_out_of_stock boolean not null default false,
  created_at timestamptz not null default now(),
  shipped_at timestamptz
);

create table if not exists public.pallet_items (
  id text primary key,
  pallet_id text not null references public.pallets(id) on delete cascade,
  reference text not null,
  quantity integer not null check (quantity > 0),
  condition public.pallet_condition not null default 'conforme',
  comments text,
  sort_order integer not null default 0
);

create table if not exists public.generated_documents (
  id text primary key,
  type public.generated_document_type not null,
  number text not null unique,
  title text not null,
  related_type text not null check (related_type in ('reception', 'expedition')),
  related_id text not null,
  status public.generated_document_status not null default 'genere',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.action_logs (
  id text primary key,
  created_at timestamptz not null default now(),
  action text not null,
  entity_type text not null,
  entity_id text,
  user_label text not null default 'OPERATEUR',
  details text
);

create table if not exists public.app_users (
  id text primary key,
  anonymous_id text not null unique,
  internal_code text,
  initials text,
  role text not null default 'lecture',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists receptions_number_idx on public.receptions(number);
create index if not exists receptions_status_idx on public.receptions(status);
create index if not exists receptions_created_idx on public.receptions(created_at desc);
create index if not exists reception_suppliers_reception_idx on public.reception_suppliers(reception_id);
create index if not exists reception_items_supplier_idx on public.reception_items(supplier_id);
create index if not exists reception_items_reference_idx on public.reception_items(reference);

create index if not exists shipments_number_idx on public.shipments(number);
create index if not exists shipments_status_idx on public.shipments(status);
create index if not exists shipments_created_idx on public.shipments(created_at desc);
create index if not exists shipment_suppliers_shipment_idx on public.shipment_suppliers(shipment_id);
create index if not exists shipment_items_supplier_idx on public.shipment_items(supplier_id);
create index if not exists shipment_items_reference_idx on public.shipment_items(reference);

create index if not exists pallets_code_idx on public.pallets(code);
create index if not exists pallets_supplier_idx on public.pallets(supplier);
create index if not exists pallets_reference_idx on public.pallets(article_reference);
create index if not exists pallets_delivery_note_idx on public.pallets(delivery_note);
create index if not exists pallets_status_idx on public.pallets(status);
create index if not exists pallets_reception_idx on public.pallets(reception_id);
create index if not exists pallets_shipment_idx on public.pallets(shipment_id);
create index if not exists pallets_manual_out_of_stock_idx on public.pallets(manual_out_of_stock);
create index if not exists pallet_items_pallet_idx on public.pallet_items(pallet_id);
create index if not exists pallet_items_reference_idx on public.pallet_items(reference);

create index if not exists generated_documents_number_idx on public.generated_documents(number);
create index if not exists generated_documents_related_idx on public.generated_documents(related_type, related_id);
create index if not exists action_logs_created_idx on public.action_logs(created_at desc);
create index if not exists action_logs_entity_idx on public.action_logs(entity_type, entity_id);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists receptions_touch_updated_at on public.receptions;
create trigger receptions_touch_updated_at before update on public.receptions
for each row execute function public.touch_updated_at();

drop trigger if exists shipments_touch_updated_at on public.shipments;
create trigger shipments_touch_updated_at before update on public.shipments
for each row execute function public.touch_updated_at();

drop trigger if exists app_users_touch_updated_at on public.app_users;
create trigger app_users_touch_updated_at before update on public.app_users
for each row execute function public.touch_updated_at();

alter table public.receptions enable row level security;
alter table public.reception_suppliers enable row level security;
alter table public.reception_items enable row level security;
alter table public.shipments enable row level security;
alter table public.shipment_suppliers enable row level security;
alter table public.shipment_items enable row level security;
alter table public.pallets enable row level security;
alter table public.pallet_items enable row level security;
alter table public.generated_documents enable row level security;
alter table public.action_logs enable row level security;
alter table public.app_users enable row level security;

-- Phase actuelle : l'application est protégée par le code d'accès CrossDock.
-- Les politiques ci-dessous permettent au client anon Supabase de lire/écrire les données métier.
-- Pour une étape ultérieure, remplacer ces politiques par Supabase Auth / Azure AD + rôles RLS.
create policy "anon_read_receptions" on public.receptions for select to anon using (true);
create policy "anon_write_receptions" on public.receptions for all to anon using (true) with check (true);
create policy "anon_read_reception_suppliers" on public.reception_suppliers for select to anon using (true);
create policy "anon_write_reception_suppliers" on public.reception_suppliers for all to anon using (true) with check (true);
create policy "anon_read_reception_items" on public.reception_items for select to anon using (true);
create policy "anon_write_reception_items" on public.reception_items for all to anon using (true) with check (true);

create policy "anon_read_shipments" on public.shipments for select to anon using (true);
create policy "anon_write_shipments" on public.shipments for all to anon using (true) with check (true);
create policy "anon_read_shipment_suppliers" on public.shipment_suppliers for select to anon using (true);
create policy "anon_write_shipment_suppliers" on public.shipment_suppliers for all to anon using (true) with check (true);
create policy "anon_read_shipment_items" on public.shipment_items for select to anon using (true);
create policy "anon_write_shipment_items" on public.shipment_items for all to anon using (true) with check (true);

create policy "anon_read_pallets" on public.pallets for select to anon using (true);
create policy "anon_write_pallets" on public.pallets for all to anon using (true) with check (true);
create policy "anon_read_pallet_items" on public.pallet_items for select to anon using (true);
create policy "anon_write_pallet_items" on public.pallet_items for all to anon using (true) with check (true);
create policy "anon_read_documents" on public.generated_documents for select to anon using (true);
create policy "anon_write_documents" on public.generated_documents for all to anon using (true) with check (true);
create policy "anon_read_logs" on public.action_logs for select to anon using (true);
create policy "anon_write_logs" on public.action_logs for insert to anon with check (true);
create policy "anon_read_app_users" on public.app_users for select to anon using (true);
create policy "anon_write_app_users" on public.app_users for all to anon using (true) with check (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.receptions to anon, authenticated;
grant select, insert, update, delete on public.reception_suppliers to anon, authenticated;
grant select, insert, update, delete on public.reception_items to anon, authenticated;
grant select, insert, update, delete on public.shipments to anon, authenticated;
grant select, insert, update, delete on public.shipment_suppliers to anon, authenticated;
grant select, insert, update, delete on public.shipment_items to anon, authenticated;
grant select, insert, update, delete on public.pallets to anon, authenticated;
grant select, insert, update, delete on public.pallet_items to anon, authenticated;
grant select, insert, update, delete on public.generated_documents to anon, authenticated;
grant select, insert on public.action_logs to anon, authenticated;
grant select, insert, update, delete on public.app_users to anon, authenticated;
