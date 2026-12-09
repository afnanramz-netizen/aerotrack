import type { SupabaseClient } from '@supabase/supabase-js';

import { isIcao24 } from '../aircraft-meta';
import type { AlertConditions, WatchAlert, WatchTargetType } from '../notifications/types';
import { DataError } from './data';

/**
 * Database access for watch alerts. Every query runs as the signed-in user
 * through the browser client; row-level security (see
 * supabase/migrations/0003_watch_alerts_notifications.sql) guarantees people
 * only ever touch their own rows.
 */

const AIRPORT_CODE_PATTERN = /^[A-Z0-9]{3,4}$/;

const WATCH_ALERT_COLUMNS =
  'id, user_id, target_type, target_identifier, target_name, enabled, alert_conditions, last_triggered_at, created_at, updated_at';

function toWatchAlert(row: unknown): WatchAlert | null {
  if (typeof row !== 'object' || row === null) return null;
  const raw = row as Record<string, unknown>;
  if (typeof raw.id !== 'string' || typeof raw.user_id !== 'string') return null;
  if (raw.target_type !== 'aircraft' && raw.target_type !== 'airport') return null;
  if (typeof raw.target_identifier !== 'string') return null;
  return {
    id: raw.id,
    userId: raw.user_id,
    targetType: raw.target_type,
    targetIdentifier: raw.target_identifier,
    targetName: typeof raw.target_name === 'string' ? raw.target_name : null,
    enabled: raw.enabled !== false,
    alertConditions: typeof raw.alert_conditions === 'object' && raw.alert_conditions !== null
      ? (raw.alert_conditions as AlertConditions)
      : ({} as AlertConditions),
    lastTriggeredAt: typeof raw.last_triggered_at === 'string' ? raw.last_triggered_at : null,
    createdAt: typeof raw.created_at === 'string' ? raw.created_at : '',
    updatedAt: typeof raw.updated_at === 'string' ? raw.updated_at : '',
  };
}

function assertValidTarget(targetType: WatchTargetType, targetIdentifier: string): void {
  if (targetType === 'aircraft' && !isIcao24(targetIdentifier)) {
    throw new DataError('Only real aircraft can be watched. Simulated traffic has no ICAO address.');
  }
  if (targetType === 'airport' && !AIRPORT_CODE_PATTERN.test(targetIdentifier)) {
    throw new DataError('That does not look like a valid airport code.');
  }
}

export async function listWatchAlerts(client: SupabaseClient): Promise<WatchAlert[]> {
  const { data, error } = await client
    .from('watch_alerts')
    .select(WATCH_ALERT_COLUMNS)
    .order('created_at', { ascending: false });
  if (error) throw new DataError('Could not load your watch alerts.', { cause: error });
  const rows: unknown[] = Array.isArray(data) ? data : [];
  return rows.map(toWatchAlert).filter((item): item is WatchAlert => item !== null);
}

export async function addWatchAlert(
  client: SupabaseClient,
  input: {
    targetType: WatchTargetType;
    targetIdentifier: string;
    targetName: string | null;
    alertConditions: AlertConditions;
  },
): Promise<WatchAlert> {
  assertValidTarget(input.targetType, input.targetIdentifier);
  const { data, error } = await client
    .from('watch_alerts')
    .upsert(
      {
        target_type: input.targetType,
        target_identifier: input.targetIdentifier,
        target_name: input.targetName,
        alert_conditions: input.alertConditions,
        enabled: true,
      },
      { onConflict: 'user_id,target_type,target_identifier' },
    )
    .select(WATCH_ALERT_COLUMNS)
    .single();
  const watch = toWatchAlert(data);
  if (error || watch === null) throw new DataError('Could not add this watch alert.', { cause: error });
  return watch;
}

export async function removeWatchAlert(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.from('watch_alerts').delete().eq('id', id);
  if (error) throw new DataError('Could not remove this watch alert.', { cause: error });
}

export async function setWatchAlertEnabled(client: SupabaseClient, id: string, enabled: boolean): Promise<WatchAlert> {
  const { data, error } = await client
    .from('watch_alerts')
    .update({ enabled, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(WATCH_ALERT_COLUMNS)
    .single();
  const watch = toWatchAlert(data);
  if (error || watch === null) throw new DataError('Could not update this watch alert.', { cause: error });
  return watch;
}

export async function updateWatchAlertConditions(
  client: SupabaseClient,
  id: string,
  alertConditions: AlertConditions,
): Promise<WatchAlert> {
  const { data, error } = await client
    .from('watch_alerts')
    .update({ alert_conditions: alertConditions, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(WATCH_ALERT_COLUMNS)
    .single();
  const watch = toWatchAlert(data);
  if (error || watch === null) throw new DataError('Could not update this watch alert.', { cause: error });
  return watch;
}
