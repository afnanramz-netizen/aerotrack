import type { SupabaseClient } from '@supabase/supabase-js';

import type { NotificationPreferences, NotificationRow, PushSubscriptionRow, UserLocation } from '../notifications/types';
import { DataError } from './data';

/**
 * Database access for the notification centre, notification preferences and
 * browser push subscriptions. Every query runs as the signed-in user through
 * the browser client; row-level security (see
 * supabase/migrations/0003_watch_alerts_notifications.sql) guarantees people
 * only ever touch their own rows. Notifications themselves are only ever
 * INSERTed by the server (the cron job, via its service-role client) — the
 * browser can select, update (mark read) and delete, never insert.
 */

const NOTIFICATION_COLUMNS = 'id, user_id, notification_type, title, message, related_identifier, read_at, created_at';
const PREFERENCES_COLUMNS = 'user_id, email_enabled, push_enabled, in_app_enabled, proximity_alerts_enabled, updated_at';
const PUSH_SUBSCRIPTION_COLUMNS = 'id, user_id, endpoint, p256dh, auth, created_at';
const USER_LOCATION_COLUMNS = 'user_id, latitude, longitude, accuracy_meters, last_triggered_at, updated_at';

function toNotification(row: unknown): NotificationRow | null {
  if (typeof row !== 'object' || row === null) return null;
  const raw = row as Record<string, unknown>;
  if (typeof raw.id !== 'string' || typeof raw.user_id !== 'string') return null;
  return {
    id: raw.id,
    userId: raw.user_id,
    notificationType: typeof raw.notification_type === 'string' ? raw.notification_type : 'unknown',
    title: typeof raw.title === 'string' ? raw.title : '',
    message: typeof raw.message === 'string' ? raw.message : '',
    relatedIdentifier: typeof raw.related_identifier === 'string' ? raw.related_identifier : null,
    readAt: typeof raw.read_at === 'string' ? raw.read_at : null,
    createdAt: typeof raw.created_at === 'string' ? raw.created_at : '',
  };
}

function toPreferences(row: unknown, userId: string): NotificationPreferences | null {
  if (typeof row !== 'object' || row === null) return null;
  const raw = row as Record<string, unknown>;
  return {
    userId,
    emailEnabled: raw.email_enabled !== false,
    pushEnabled: raw.push_enabled === true,
    inAppEnabled: raw.in_app_enabled !== false,
    proximityAlertsEnabled: raw.proximity_alerts_enabled === true,
    updatedAt: typeof raw.updated_at === 'string' ? raw.updated_at : '',
  };
}

function toUserLocation(row: unknown): UserLocation | null {
  if (typeof row !== 'object' || row === null) return null;
  const raw = row as Record<string, unknown>;
  if (typeof raw.user_id !== 'string' || typeof raw.latitude !== 'number' || typeof raw.longitude !== 'number') {
    return null;
  }
  return {
    userId: raw.user_id,
    latitude: raw.latitude,
    longitude: raw.longitude,
    accuracyMeters: typeof raw.accuracy_meters === 'number' ? raw.accuracy_meters : null,
    lastTriggeredAt: typeof raw.last_triggered_at === 'string' ? raw.last_triggered_at : null,
    updatedAt: typeof raw.updated_at === 'string' ? raw.updated_at : '',
  };
}

function toPushSubscription(row: unknown): PushSubscriptionRow | null {
  if (typeof row !== 'object' || row === null) return null;
  const raw = row as Record<string, unknown>;
  if (typeof raw.id !== 'string' || typeof raw.endpoint !== 'string') return null;
  return {
    id: raw.id,
    userId: typeof raw.user_id === 'string' ? raw.user_id : '',
    endpoint: raw.endpoint,
    p256dh: typeof raw.p256dh === 'string' ? raw.p256dh : '',
    auth: typeof raw.auth === 'string' ? raw.auth : '',
    createdAt: typeof raw.created_at === 'string' ? raw.created_at : '',
  };
}

export async function listNotifications(client: SupabaseClient): Promise<NotificationRow[]> {
  const { data, error } = await client
    .from('notifications')
    .select(NOTIFICATION_COLUMNS)
    .order('created_at', { ascending: false });
  if (error) throw new DataError('Could not load your notifications.', { cause: error });
  const rows: unknown[] = Array.isArray(data) ? data : [];
  return rows.map(toNotification).filter((item): item is NotificationRow => item !== null);
}

export async function markNotificationRead(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new DataError('Could not mark this notification as read.', { cause: error });
}

export async function markAllNotificationsRead(client: SupabaseClient): Promise<void> {
  const { error } = await client
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .is('read_at', null);
  if (error) throw new DataError('Could not mark all notifications as read.', { cause: error });
}

export async function deleteNotification(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.from('notifications').delete().eq('id', id);
  if (error) throw new DataError('Could not delete this notification.', { cause: error });
}

/** Sensible defaults (matching the table's column defaults) for a user with no row yet. */
export async function getNotificationPreferences(client: SupabaseClient, userId: string): Promise<NotificationPreferences> {
  const { data, error } = await client
    .from('notification_preferences')
    .select(PREFERENCES_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new DataError('Could not load your notification preferences.', { cause: error });
  const preferences = data === null || data === undefined ? null : toPreferences(data, userId);
  return (
    preferences ?? {
      userId,
      emailEnabled: true,
      pushEnabled: false,
      inAppEnabled: true,
      proximityAlertsEnabled: false,
      updatedAt: '',
    }
  );
}

export async function saveNotificationPreferences(
  client: SupabaseClient,
  userId: string,
  prefs: Pick<NotificationPreferences, 'emailEnabled' | 'pushEnabled' | 'inAppEnabled' | 'proximityAlertsEnabled'>,
): Promise<void> {
  const { error } = await client.from('notification_preferences').upsert(
    {
      user_id: userId,
      email_enabled: prefs.emailEnabled,
      push_enabled: prefs.pushEnabled,
      in_app_enabled: prefs.inAppEnabled,
      proximity_alerts_enabled: prefs.proximityAlertsEnabled,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) throw new DataError('Could not save your notification preferences.', { cause: error });
}

/** Null when the user has never shared a location (or location sharing is off). */
export async function getUserLocation(client: SupabaseClient): Promise<UserLocation | null> {
  const { data, error } = await client.from('user_locations').select(USER_LOCATION_COLUMNS).maybeSingle();
  if (error) throw new DataError('Could not load your last known location.', { cause: error });
  return data === null || data === undefined ? null : toUserLocation(data);
}

export async function upsertUserLocation(
  client: SupabaseClient,
  userId: string,
  input: { latitude: number; longitude: number; accuracyMeters: number | null },
): Promise<void> {
  const { error } = await client.from('user_locations').upsert(
    {
      user_id: userId,
      latitude: input.latitude,
      longitude: input.longitude,
      accuracy_meters: input.accuracyMeters,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) throw new DataError('Could not update your location.', { cause: error });
}

export async function listPushSubscriptions(client: SupabaseClient): Promise<PushSubscriptionRow[]> {
  const { data, error } = await client.from('push_subscriptions').select(PUSH_SUBSCRIPTION_COLUMNS);
  if (error) throw new DataError('Could not load your push subscriptions.', { cause: error });
  const rows: unknown[] = Array.isArray(data) ? data : [];
  return rows.map(toPushSubscription).filter((item): item is PushSubscriptionRow => item !== null);
}

export async function addPushSubscription(
  client: SupabaseClient,
  input: { endpoint: string; p256dh: string; auth: string },
): Promise<void> {
  const { error } = await client
    .from('push_subscriptions')
    .upsert({ endpoint: input.endpoint, p256dh: input.p256dh, auth: input.auth }, { onConflict: 'endpoint' });
  if (error) throw new DataError('Could not enable push notifications.', { cause: error });
}

export async function removePushSubscription(client: SupabaseClient, endpoint: string): Promise<void> {
  const { error } = await client.from('push_subscriptions').delete().eq('endpoint', endpoint);
  if (error) throw new DataError('Could not disable push notifications.', { cause: error });
}
