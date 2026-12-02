-- ============================================================================
-- TapReview Manager — Isolated Billing & Invoice Tables Setup SQL
-- Run this in Supabase SQL Editor. Completely separate from public.cards.
-- Safe to re-run: includes IF NOT EXISTS for tables and columns.
-- ============================================================================

-- Shared updated_at trigger function
create or replace function public.set_billing_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Reusable Brand / Billing Profiles (1 per reseller user)
create table if not exists public.billing_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  brand_name text not null default '',
  tagline text not null default '',
  logo_url text,
  accent_color text not null default '#D4F408',
  contact_email text not null default '',
  phone text not null default '',
  website text not null default '',
  upi_id text not null default '',
  bank_name text not null default '',
  account_number text not null default '',
  ifsc text not null default '',
  default_terms jsonb not null default '[]'::jsonb,
  cover_pillars jsonb not null default '[]'::jsonb,
  service_tiles jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists billing_profiles_set_updated_at on public.billing_profiles;
create trigger billing_profiles_set_updated_at
  before update on public.billing_profiles
  for each row
  execute function public.set_billing_updated_at();

alter table public.billing_profiles enable row level security;

drop policy if exists "Users can manage own billing profile" on public.billing_profiles;
create policy "Users can manage own billing profile"
  on public.billing_profiles
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 2. Invoices (isolated from public.cards)
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  invoice_number text not null,
  doc_type text not null default 'INVOICE',
  issue_date date not null default current_date,
  due_date date,
  start_date date,
  delivery_date date,
  project_title text not null default '',
  client_name text not null,
  client_email text,
  client_phone text,
  client_address text,
  client_gstin text,
  linked_card_slug text,
  primary_service_category text not null default 'mixed',
  gst_enabled boolean not null default true,
  gst_rate numeric(5,2) not null default 18,
  discount_amount numeric(12,2) not null default 0,
  subtotal numeric(12,2) not null default 0,
  tax_amount numeric(12,2) not null default 0,
  total_amount numeric(12,2) not null default 0,
  advance_amount numeric(12,2) not null default 0,
  balance_due numeric(12,2) not null default 0,
  payment_reference text,
  status text not null default 'unpaid',
  payment_status text not null default 'unpaid',
  delivery_status text not null default 'pending',
  notes text,
  template_id text not null default 'trifold-agency',
  brand_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint invoices_user_number_unique unique (user_id, invoice_number)
);

-- Safe incremental migrations for existing billing installations
alter table public.invoices add column if not exists start_date date;
alter table public.invoices add column if not exists delivery_date date;
alter table public.invoices add column if not exists primary_service_category text not null default 'mixed';
alter table public.invoices add column if not exists advance_amount numeric(12,2) not null default 0;
alter table public.invoices add column if not exists balance_due numeric(12,2) not null default 0;
alter table public.invoices add column if not exists payment_reference text;
alter table public.invoices add column if not exists payment_status text not null default 'unpaid';
alter table public.invoices add column if not exists delivery_status text not null default 'pending';

create index if not exists invoices_user_id_created_at_idx
  on public.invoices (user_id, created_at desc);

drop trigger if exists invoices_set_updated_at on public.invoices;
create trigger invoices_set_updated_at
  before update on public.invoices
  for each row
  execute function public.set_billing_updated_at();

alter table public.invoices enable row level security;

drop policy if exists "Users can manage own invoices" on public.invoices;
create policy "Users can manage own invoices"
  on public.invoices
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 3. Invoice Line Items
create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  sort_order integer not null default 0,
  description text not null,
  service_category text not null default 'video_editing',
  quantity numeric(10,2) not null default 1,
  unit_rate numeric(12,2) not null default 0,
  line_total numeric(12,2) not null default 0,
  metadata_json jsonb not null default '{}'::jsonb
);

create index if not exists invoice_items_invoice_id_sort_idx
  on public.invoice_items (invoice_id, sort_order);

alter table public.invoice_items enable row level security;

drop policy if exists "Users can manage own invoice items" on public.invoice_items;
create policy "Users can manage own invoice items"
  on public.invoice_items
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
