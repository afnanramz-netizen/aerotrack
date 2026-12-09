-- AEROTRACK: watch alerts and notifications.
-- Run this once in the Supabase SQL editor (or with `supabase db push`), after
-- 0002_profiles_favorites_searches.sql. Five tables, all private per user
-- through row-level security (RLS):
--   watch_alerts              aircraft/airport a user watches, with alert conditions
--   notification_preferences  per-user email/push/in-app toggles
--   notifications             in-app notification feed
--   push_subscriptions        Web Push subscriptions for browser notifications
--   notification_delivery_logs  delivery attempts per notification/channel
--
-- `notifications` and `notification_delivery_logs` rows are written by the
-- server-side cron job (src/app/api/cron/check-watch-alerts) using the
-- service-role client, which bypasses RLS. Signed-in users can still read
-- (and, for notifications, update/delete) their own rows directly from the
-- browser, same as every other table in this project.

-- ---------------------------------------------------------------------------
-- watch_alerts
-- ---------------------------------------------------------------------------
create table if not exists public.watch_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  target_type text not null check (target_type in ('aircraft', 'airport')),
  -- icao24 (6 lowercase hex chars) for aircraft, ICAO/IATA code (3-4 upper chars) for airports.
  target_identifier text not null check (
    (target_type = 'aircraft' and target_identifier ~ '^[0-9a-f]{6}$')
    or (target_type = 'airport' and target_identifier ~ '^[A-Z0-9]{3,4}$')
  ),
  target_name text check (target_name is null or char_length(target_name) <= 200),
  enabled boolean not null default true,
  alert_conditions jsonb not null default '{}'::jsonb,
  last_triggered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, target_type, target_identifier)
);

create index if not exists watch_alerts_user_created_idx
  on public.watch_alerts (user_id, created_at desc);

alter table public.watch_alerts enable row level security;

drop policy if exists "watch_alerts_select_own" on public.watch_alerts;
create policy "watch_alerts_select_own"
  on public.watch_alerts for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "watch_alerts_insert_own" on public.watch_alerts;
create policy "watch_alerts_insert_own"
  on public.watch_alerts for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "watch_alerts_update_own" on public.watch_alerts;
create policy "watch_alerts_update_own"
  on public.watch_alerts for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "watch_alerts_delete_own" on public.watch_alerts;
create policy "watch_alerts_delete_own"
  on public.watch_alerts for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- notification_preferences
-- ---------------------------------------------------------------------------
create table if not exists public.notification_preferences (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  email_enabled boolean not null default true,
  push_enabled boolean not null default false,
  in_app_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;

drop policy if exists "notification_preferences_select_own" on public.notification_preferences;
create policy "notification_preferences_select_own"
  on public.notification_preferences for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "notification_preferences_insert_own" on public.notification_preferences;
create policy "notification_preferences_insert_own"
  on public.notification_preferences for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "notification_preferences_update_own" on public.notification_preferences;
create policy "notification_preferences_update_own"
  on public.notification_preferences for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "notification_preferences_delete_own" on public.notification_preferences;
create policy "notification_preferences_delete_own"
  on public.notification_preferences for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- notifications
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  notification_type text not null,
  title text not null check (char_length(title) <= 200),
  message text not null check (char_length(message) <= 1000),
  related_identifier text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create index if not exists notifications_user_unread_idx
  on public.notifications (user_id, read_at);

alter table public.notifications enable row level security;

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- No insert policy for `authenticated`: notifications are only ever created
-- by the cron job through the service-role client, which bypasses RLS.

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
  on public.notifications for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_delete_own"
  on public.notifications for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- push_subscriptions
-- ---------------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_created_idx
  on public.push_subscriptions (user_id, created_at desc);

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subscriptions_select_own" on public.push_subscriptions;
create policy "push_subscriptions_select_own"
  on public.push_subscriptions for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "push_subscriptions_insert_own" on public.push_subscriptions;
create policy "push_subscriptions_insert_own"
  on public.push_subscriptions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "push_subscriptions_update_own" on public.push_subscriptions;
create policy "push_subscriptions_update_own"
  on public.push_subscriptions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "push_subscriptions_delete_own" on public.push_subscriptions;
create policy "push_subscriptions_delete_own"
  on public.push_subscriptions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- notification_delivery_logs
-- ---------------------------------------------------------------------------
create table if not exists public.notification_delivery_logs (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications (id) on delete cascade,
  channel text not null check (channel in ('email', 'push')),
  status text not null check (status in ('sent', 'failed', 'skipped_not_configured')),
  error_message text,
  created_at timestamptz not null default now()
);

alter table public.notification_delivery_logs enable row level security;

-- Read-only for signed-in users, scoped through the parent notification's
-- owner. Only the service-role client (cron job) ever writes these rows.
drop policy if exists "notification_delivery_logs_select_own" on public.notification_delivery_logs;
create policy "notification_delivery_logs_select_own"
  on public.notification_delivery_logs for select
  to authenticated
  using (
    exists (
      select 1 from public.notifications n
      where n.id = notification_id and n.user_id = (select auth.uid())
    )
  );

-- ---------------------------------------------------------------------------
-- Signed-out visitors get no access at all; signed-in users get table
-- privileges, and the RLS policies above narrow those to their own rows.
-- ---------------------------------------------------------------------------
revoke all on public.watch_alerts from anon;
revoke all on public.notification_preferences from anon;
revoke all on public.notifications from anon;
revoke all on public.push_subscriptions from anon;
revoke all on public.notification_delivery_logs from anon;

grant select, insert, update, delete on public.watch_alerts to authenticated;
grant select, insert, update, delete on public.notification_preferences to authenticated;
grant select, update, delete on public.notifications to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select on public.notification_delivery_logs to authenticated;
