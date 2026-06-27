-- Migration CrossDock Trace : sécurité/RGPD/documents générés
-- À exécuter sur un projet Supabase existant avant d'activer la persistance Supabase des documents.

create extension if not exists "pgcrypto";

do $$ begin
  create type public.document_type as enum ('delivery_note', 'reception_report');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.document_status as enum ('genere', 'archive');
exception when duplicate_object then null; end $$;

alter table public.profiles
  add column if not exists identifiant_anonyme text,
  add column if not exists code_interne text,
  add column if not exists initiales text;

create unique index if not exists profiles_identifiant_anonyme_idx
  on public.profiles(identifiant_anonyme)
  where identifiant_anonyme is not null;

create table if not exists public.generated_documents (
  id uuid primary key default gen_random_uuid(),
  type public.document_type not null,
  numero text not null unique,
  title text not null,
  related_type text not null check (related_type in ('expedition', 'reception')),
  related_id text not null,
  payload jsonb not null default '{}'::jsonb,
  statut public.document_status not null default 'genere',
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists generated_documents_type_idx on public.generated_documents(type);
create index if not exists generated_documents_numero_idx on public.generated_documents(numero);
create index if not exists generated_documents_created_idx on public.generated_documents(created_at desc);
create index if not exists audit_logs_created_idx on public.audit_logs(created_at desc);
create index if not exists audit_logs_entity_idx on public.audit_logs(entity_type, entity_id);

alter table public.generated_documents enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "generated_documents_read_authenticated" on public.generated_documents;
create policy "generated_documents_read_authenticated" on public.generated_documents for select to authenticated using (true);

drop policy if exists "generated_documents_create_operations" on public.generated_documents;
create policy "generated_documents_create_operations" on public.generated_documents for insert to authenticated
with check (public.current_role() in ('prestataire', 'admin'));

drop policy if exists "generated_documents_archive_admin" on public.generated_documents;
create policy "generated_documents_archive_admin" on public.generated_documents for update to authenticated
using (public.current_role() = 'admin') with check (public.current_role() = 'admin');

drop policy if exists "audit_logs_read_admin" on public.audit_logs;
create policy "audit_logs_read_admin" on public.audit_logs for select to authenticated
using (public.current_role() = 'admin');

drop policy if exists "audit_logs_create_authenticated" on public.audit_logs;
create policy "audit_logs_create_authenticated" on public.audit_logs for insert to authenticated
with check (public.current_role() in ('prestataire', 'jtekt', 'admin'));

grant select, insert, update on public.generated_documents to authenticated;
grant select, insert on public.audit_logs to authenticated;
