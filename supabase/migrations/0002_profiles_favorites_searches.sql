-- AEROTRACK: profiles, favourites and saved searches.
-- Run this once in the Supabase SQL editor (or with `supabase db push`), after
-- 0001_aerotrack_init.sql. Four tables, all private per user through
-- row-level security (RLS):
--   profiles           one row per account: username, email, avatar
--   favorite_aircraft   aircraft a user has favourited, by ICAO 24-bit address
--   favorite_airports   airports a user has favourited, by ICAO/IATA code
--   saved_searches      search queries a user has chosen to keep
--
-- Note: this project's `user_preferences` table already exists from
-- 0001_aerotrack_init.sql, with columns the frontend already reads and
-- writes (units, refresh_seconds, show_ground_traffic, smooth_motion,
-- color_mode, projection, show_labels). This migration does not touch it —
-- see the message accompanying this file for why.

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text check (username is null or char_length(username) between 1 and 40),
  email text check (email is null or char_length(email) <= 320),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 2048),
  created_at timestamptz not null default now(),
  unique (username)
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  to authenticated
  using ((select auth.uid()) = id);

-- Creates a profile row automatically when someone signs up, so the app
-- never has to handle a signed-in user with no profile row.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- favorite_aircraft
-- ---------------------------------------------------------------------------
create table if not exists public.favorite_aircraft (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- 24-bit ICAO transponder address, lowercase hex. Identifies the airframe.
  icao24 text not null check (icao24 ~ '^[0-9a-f]{6}$'),
  -- Callsign in use when the aircraft was favourited (callsigns change per flight).
  callsign text check (callsign is null or char_length(callsign) <= 16),
  created_at timestamptz not null default now(),
  unique (user_id, icao24)
);

create index if not exists favorite_aircraft_user_created_idx
  on public.favorite_aircraft (user_id, created_at desc);

alter table public.favorite_aircraft enable row level security;

drop policy if exists "favorite_aircraft_select_own" on public.favorite_aircraft;
create policy "favorite_aircraft_select_own"
  on public.favorite_aircraft for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "favorite_aircraft_insert_own" on public.favorite_aircraft;
create policy "favorite_aircraft_insert_own"
  on public.favorite_aircraft for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "favorite_aircraft_update_own" on public.favorite_aircraft;
create policy "favorite_aircraft_update_own"
  on public.favorite_aircraft for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "favorite_aircraft_delete_own" on public.favorite_aircraft;
create policy "favorite_aircraft_delete_own"
  on public.favorite_aircraft for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- favorite_airports
-- ---------------------------------------------------------------------------
create table if not exists public.favorite_airports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- ICAO (4 chars) or IATA (3 chars) airport code, upper case.
  airport_code text not null check (airport_code ~ '^[A-Z0-9]{3,4}$'),
  airport_name text not null check (char_length(airport_name) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (user_id, airport_code)
);

create index if not exists favorite_airports_user_created_idx
  on public.favorite_airports (user_id, created_at desc);

alter table public.favorite_airports enable row level security;

drop policy if exists "favorite_airports_select_own" on public.favorite_airports;
create policy "favorite_airports_select_own"
  on public.favorite_airports for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "favorite_airports_insert_own" on public.favorite_airports;
create policy "favorite_airports_insert_own"
  on public.favorite_airports for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "favorite_airports_update_own" on public.favorite_airports;
create policy "favorite_airports_update_own"
  on public.favorite_airports for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "favorite_airports_delete_own" on public.favorite_airports;
create policy "favorite_airports_delete_own"
  on public.favorite_airports for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- saved_searches
-- ---------------------------------------------------------------------------
create table if not exists public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  search_query text not null check (char_length(search_query) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (user_id, search_query)
);

create index if not exists saved_searches_user_created_idx
  on public.saved_searches (user_id, created_at desc);

alter table public.saved_searches enable row level security;

drop policy if exists "saved_searches_select_own" on public.saved_searches;
create policy "saved_searches_select_own"
  on public.saved_searches for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "saved_searches_insert_own" on public.saved_searches;
create policy "saved_searches_insert_own"
  on public.saved_searches for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "saved_searches_update_own" on public.saved_searches;
create policy "saved_searches_update_own"
  on public.saved_searches for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "saved_searches_delete_own" on public.saved_searches;
create policy "saved_searches_delete_own"
  on public.saved_searches for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Signed-out visitors get no access at all; signed-in users get table
-- privileges, and the RLS policies above narrow those to their own rows.
revoke all on public.profiles from anon;
revoke all on public.favorite_aircraft from anon;
revoke all on public.favorite_airports from anon;
revoke all on public.saved_searches from anon;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.favorite_aircraft to authenticated;
grant select, insert, update, delete on public.favorite_airports to authenticated;
grant select, insert, update, delete on public.saved_searches to authenticated;
