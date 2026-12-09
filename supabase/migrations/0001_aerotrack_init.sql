-- AEROTRACK database schema.
-- Run this once in the Supabase SQL editor (or with `supabase db push`).
--
-- Two tables, both private per user through row-level security (RLS):
--   saved_flights     aircraft a user has saved as favourites
--   user_preferences  display and map settings, one row per user

-- ---------------------------------------------------------------------------
-- saved_flights
-- ---------------------------------------------------------------------------
create table if not exists public.saved_flights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- 24-bit ICAO transponder address, lowercase hex. Identifies the airframe.
  icao24 text not null check (icao24 ~ '^[0-9a-f]{6}$'),
  -- Callsign in use when the flight was saved (callsigns change per flight).
  callsign text check (callsign is null or char_length(callsign) <= 16),
  origin_country text check (origin_country is null or char_length(origin_country) <= 80),
  note text check (note is null or char_length(note) <= 280),
  created_at timestamptz not null default now(),
  unique (user_id, icao24)
);

create index if not exists saved_flights_user_created_idx
  on public.saved_flights (user_id, created_at desc);

alter table public.saved_flights enable row level security;

drop policy if exists "saved_flights_select_own" on public.saved_flights;
create policy "saved_flights_select_own"
  on public.saved_flights for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "saved_flights_insert_own" on public.saved_flights;
create policy "saved_flights_insert_own"
  on public.saved_flights for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "saved_flights_update_own" on public.saved_flights;
create policy "saved_flights_update_own"
  on public.saved_flights for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "saved_flights_delete_own" on public.saved_flights;
create policy "saved_flights_delete_own"
  on public.saved_flights for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- user_preferences
-- ---------------------------------------------------------------------------
create table if not exists public.user_preferences (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  units text not null default 'aviation' check (units in ('aviation', 'metric', 'imperial')),
  refresh_seconds integer not null default 30 check (refresh_seconds in (0, 15, 30, 60, 120)),
  show_ground_traffic boolean not null default true,
  smooth_motion boolean not null default true,
  color_mode text not null default 'altitude' check (color_mode in ('altitude', 'uniform')),
  projection text not null default 'globe' check (projection in ('globe', 'mercator')),
  show_labels boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.user_preferences enable row level security;

drop policy if exists "user_preferences_select_own" on public.user_preferences;
create policy "user_preferences_select_own"
  on public.user_preferences for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_preferences_insert_own" on public.user_preferences;
create policy "user_preferences_insert_own"
  on public.user_preferences for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_preferences_update_own" on public.user_preferences;
create policy "user_preferences_update_own"
  on public.user_preferences for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_preferences_delete_own" on public.user_preferences;
create policy "user_preferences_delete_own"
  on public.user_preferences for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Signed-out visitors get no access at all; signed-in users get table
-- privileges, and the RLS policies above narrow those to their own rows.
revoke all on public.saved_flights from anon;
revoke all on public.user_preferences from anon;
grant select, insert, update, delete on public.saved_flights to authenticated;
grant select, insert, update, delete on public.user_preferences to authenticated;
