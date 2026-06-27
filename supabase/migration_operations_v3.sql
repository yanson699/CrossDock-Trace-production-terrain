-- Migration CrossDock Trace production : opérations multi-fournisseurs / références
-- Prépare la base Supabase pour les réceptions et expéditions métier.

do $$ begin
  create type public.operation_status as enum ('brouillon', 'en_cours', 'validee', 'annulee');
exception when duplicate_object then null; end $$;

alter table public.palettes
  add column if not exists reception_id uuid,
  add column if not exists reception_number text,
  add column if not exists expedition_id uuid,
  add column if not exists expedition_number text,
  add column if not exists destination text,
  add column if not exists shipped_at timestamptz;

do $$ begin
  alter type public.statut_palette add value if not exists 'annulee';
exception when duplicate_object then null; end $$;

create table if not exists public.receptions (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique,
  statut public.operation_status not null default 'en_cours',
  numero_bl text not null default '',
  transporteur text not null default '',
  travee public.travee_type not null default 'JAPA',
  commentaires text,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  validated_at timestamptz,
  cancelled_at timestamptz
);

create table if not exists public.reception_fournisseurs (
  id uuid primary key default gen_random_uuid(),
  reception_id uuid not null references public.receptions(id) on delete cascade,
  fournisseur text not null,
  sort_order integer not null default 0
);

create table if not exists public.reception_references (
  id uuid primary key default gen_random_uuid(),
  fournisseur_id uuid not null references public.reception_fournisseurs(id) on delete cascade,
  reference_article text not null,
  nombre_palettes integer not null check (nombre_palettes > 0),
  quantite integer not null check (quantite > 0),
  etat_palette public.etat_palette not null default 'conforme',
  commentaires text,
  sort_order integer not null default 0
);

create table if not exists public.expedition_operations (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique,
  statut public.operation_status not null default 'en_cours',
  destination text not null default '',
  numero_bl text not null default '',
  transporteur text not null default '',
  numero_tournee text not null default '',
  commentaires text,
  palette_ids uuid[] not null default '{}',
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  validated_at timestamptz,
  cancelled_at timestamptz
);

create table if not exists public.expedition_fournisseurs (
  id uuid primary key default gen_random_uuid(),
  expedition_id uuid not null references public.expedition_operations(id) on delete cascade,
  fournisseur text not null,
  sort_order integer not null default 0
);

create table if not exists public.expedition_references (
  id uuid primary key default gen_random_uuid(),
  fournisseur_id uuid not null references public.expedition_fournisseurs(id) on delete cascade,
  reference_article text not null,
  nombre_palettes integer not null check (nombre_palettes > 0),
  quantite integer not null check (quantite > 0),
  commentaires text,
  sort_order integer not null default 0
);

create index if not exists receptions_numero_idx on public.receptions(numero);
create index if not exists receptions_statut_idx on public.receptions(statut);
create index if not exists reception_fournisseurs_reception_idx on public.reception_fournisseurs(reception_id);
create index if not exists reception_references_fournisseur_idx on public.reception_references(fournisseur_id);
create index if not exists expedition_operations_numero_idx on public.expedition_operations(numero);
create index if not exists expedition_operations_statut_idx on public.expedition_operations(statut);
create index if not exists expedition_fournisseurs_expedition_idx on public.expedition_fournisseurs(expedition_id);
create index if not exists expedition_references_fournisseur_idx on public.expedition_references(fournisseur_id);

alter table public.receptions enable row level security;
alter table public.reception_fournisseurs enable row level security;
alter table public.reception_references enable row level security;
alter table public.expedition_operations enable row level security;
alter table public.expedition_fournisseurs enable row level security;
alter table public.expedition_references enable row level security;

create policy "receptions_read_authenticated" on public.receptions for select to authenticated using (true);
create policy "receptions_write_operations" on public.receptions for all to authenticated using (public.current_role() in ('prestataire', 'admin')) with check (public.current_role() in ('prestataire', 'admin'));
create policy "reception_fournisseurs_read_authenticated" on public.reception_fournisseurs for select to authenticated using (true);
create policy "reception_fournisseurs_write_operations" on public.reception_fournisseurs for all to authenticated using (public.current_role() in ('prestataire', 'admin')) with check (public.current_role() in ('prestataire', 'admin'));
create policy "reception_references_read_authenticated" on public.reception_references for select to authenticated using (true);
create policy "reception_references_write_operations" on public.reception_references for all to authenticated using (public.current_role() in ('prestataire', 'admin')) with check (public.current_role() in ('prestataire', 'admin'));

create policy "expedition_operations_read_authenticated" on public.expedition_operations for select to authenticated using (true);
create policy "expedition_operations_write_operations" on public.expedition_operations for all to authenticated using (public.current_role() in ('prestataire', 'admin')) with check (public.current_role() in ('prestataire', 'admin'));
create policy "expedition_fournisseurs_read_authenticated" on public.expedition_fournisseurs for select to authenticated using (true);
create policy "expedition_fournisseurs_write_operations" on public.expedition_fournisseurs for all to authenticated using (public.current_role() in ('prestataire', 'admin')) with check (public.current_role() in ('prestataire', 'admin'));
create policy "expedition_references_read_authenticated" on public.expedition_references for select to authenticated using (true);
create policy "expedition_references_write_operations" on public.expedition_references for all to authenticated using (public.current_role() in ('prestataire', 'admin')) with check (public.current_role() in ('prestataire', 'admin'));

grant select, insert, update, delete on public.receptions to authenticated;
grant select, insert, update, delete on public.reception_fournisseurs to authenticated;
grant select, insert, update, delete on public.reception_references to authenticated;
grant select, insert, update, delete on public.expedition_operations to authenticated;
grant select, insert, update, delete on public.expedition_fournisseurs to authenticated;
grant select, insert, update, delete on public.expedition_references to authenticated;
