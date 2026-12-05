-- ============================================================================
-- TapReview Manager — Complete Supabase Setup SQL
-- Paste this entire script into the Supabase SQL Editor and click "Run".
-- ============================================================================

-- 1. Cards table
create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique,
  business_name text not null,
  client_phone text,
  destination_url text not null,
  logo_url text,
  qr_color text not null default '#0F172A',
  qr_label text,
  scan_count integer not null default 0 check (scan_count >= 0),
  is_active boolean not null default true,
  start_date date,
  end_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes for fast owner queries and sorted dashboard views
create index if not exists cards_user_id_created_at_idx
  on public.cards (user_id, created_at desc);

-- Auto-update updated_at on row modification
create or replace function public.set_cards_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists cards_set_updated_at on public.cards;
create trigger cards_set_updated_at
  before update on public.cards
  for each row
  execute function public.set_cards_updated_at();

-- 2. Row-Level Security (RLS) on public.cards
alter table public.cards enable row level security;

-- Owners can read only their own cards (prevents anonymous enumeration / PII leaks)
drop policy if exists "Public can read cards by slug" on public.cards;
drop policy if exists "Authenticated users can read own cards" on public.cards;
create policy "Authenticated users can read own cards"
  on public.cards
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Authenticated resellers can insert only their own cards
drop policy if exists "Authenticated users can insert own cards" on public.cards;
create policy "Authenticated users can insert own cards"
  on public.cards
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- Authenticated resellers can update only their own cards
drop policy if exists "Authenticated users can update own cards" on public.cards;
create policy "Authenticated users can update own cards"
  on public.cards
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Authenticated resellers can delete only their own cards
drop policy if exists "Authenticated users can delete own cards" on public.cards;
create policy "Authenticated users can delete own cards"
  on public.cards
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Minimal public RPCs for /[slug] redirects (no client_phone/user_id exposure)
drop function if exists public.resolve_card_destination(text);
create or replace function public.resolve_card_destination(card_slug text)
returns table(
  destination_url text,
  is_active boolean,
  business_name text,
  start_date date,
  end_date date
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  select
    case
      when c.is_active
        and (c.start_date is null or c.start_date <= (now() + interval '14 hours')::date)
        and (c.end_date is null or c.end_date >= (now() - interval '14 hours')::date)
      then c.destination_url
      else ''
    end as destination_url,
    c.is_active,
    c.business_name,
    c.start_date,
    c.end_date
  from public.cards c
  where c.slug = card_slug
  limit 1;
end;
$$;

revoke all on function public.resolve_card_destination(text) from public;
grant execute on function public.resolve_card_destination(text) to anon, authenticated;

-- Atomic scan counter RPC for public /[slug] redirects
-- Runs as SECURITY DEFINER so anonymous scanners can increment scan_count
-- without exposing direct UPDATE privileges on public.cards.
create or replace function public.increment_card_scan(card_slug text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.cards
  set scan_count = scan_count + 1
  where slug = card_slug
    and is_active = true
    and (start_date is null or start_date <= (now() + interval '14 hours')::date)
    and (end_date is null or end_date >= (now() - interval '14 hours')::date);
end;
$$;

revoke all on function public.increment_card_scan(text) from public;
grant execute on function public.increment_card_scan(text) to anon, authenticated;

-- 4. Supabase Storage: public bucket "business-logos"
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'business-logos',
  'business-logos',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public read access for business logos
drop policy if exists "Public can view business logos" on storage.objects;
create policy "Public can view business logos"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'business-logos');

-- Authenticated users can upload, replace, and delete logos in their own user folder
drop policy if exists "Authenticated users can upload business logos" on storage.objects;
create policy "Authenticated users can upload business logos"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'business-logos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Authenticated users can update own business logos" on storage.objects;
create policy "Authenticated users can update own business logos"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'business-logos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'business-logos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Authenticated users can delete own business logos" on storage.objects;
create policy "Authenticated users can delete own business logos"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'business-logos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
