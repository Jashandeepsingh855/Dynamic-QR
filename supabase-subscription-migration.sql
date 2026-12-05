-- ============================================================================
-- TapReview Manager — Subscription Start Date & End Date Migration
-- Paste this script into the Supabase SQL Editor and click "Run".
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- 1. Add nullable start_date and end_date columns to public.cards
alter table public.cards
  add column if not exists start_date date,
  add column if not exists end_date date;

-- 2. Recreate public.resolve_card_destination with subscription metadata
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

-- 3. Update increment_card_scan so expired or future-scheduled cards do not count scans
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
