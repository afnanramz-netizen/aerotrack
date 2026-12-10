-- AEROTRACK: proximity alerts ("notify me when a flight is near me").
-- Run this once in the Supabase SQL editor (or with `supabase db push`), after
-- 0003_watch_alerts_notifications.sql.
--
--   user_locations   the signed-in user's last known device location, kept
--                    fresh by the browser (via the Geolocation API) whenever
--                    they have AeroTrack open. There is no true background
--                    location access from a website, so the scheduled job
--                    checks against this last-known point rather than a live
--                    one when the app itself is closed.
--
-- Also adds one column to the existing `notification_preferences` table
-- (from 0003) so proximity alerts share the same email/push/in-app delivery
-- preferences as every other alert type.

alter table public.notification_preferences
  add column if not exists proximity_alerts_enabled boolean not null default false;

create table if not exists public.user_locations (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  accuracy_meters double precision check (accuracy_meters is null or accuracy_meters >= 0),
  last_triggered_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.user_locations enable row level security;

drop policy if exists "user_locations_select_own" on public.user_locations;
create policy "user_locations_select_own"
  on public.user_locations for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_locations_insert_own" on public.user_locations;
create policy "user_locations_insert_own"
  on public.user_locations for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_locations_update_own" on public.user_locations;
create policy "user_locations_update_own"
  on public.user_locations for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_locations_delete_own" on public.user_locations;
create policy "user_locations_delete_own"
  on public.user_locations for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.user_locations from anon;
grant select, insert, update, delete on public.user_locations to authenticated;
