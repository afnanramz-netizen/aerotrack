import { getAirportByIcao } from '@/lib/airports';
import { fail, ok } from '@/lib/server/api';
import { getTrafficService } from '@/lib/server/opensky';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { DEFAULT_COOLDOWN_MS, evaluateAircraftAlert, evaluateAirportAlert } from '@/lib/notifications/evaluateAlerts';
import { sendNotificationEmail } from '@/lib/notifications/email';
import { sendPushNotification } from '@/lib/notifications/push';
import type { NotificationRow, PushSubscriptionRow, WatchAlert } from '@/lib/notifications/types';
import type { Aircraft } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * GET /api/cron/check-watch-alerts
 *
 * Scheduled monitoring job (see vercel.json). Evaluates every enabled
 * watch_alerts row against ONE shared OpenSky snapshot (never one fetch per
 * user), creates notifications for qualifying events, and dispatches
 * email/push per each user's preferences. Authenticated by CRON_SECRET,
 * which Vercel sends automatically as `Authorization: Bearer <value>` once
 * the env var is set on the project; any other scheduler must send the same
 * header.
 */
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret) return fail('INTERNAL', 'CRON_SECRET is not configured.', { status: 503 });
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return fail('AUTH_FAILED', 'Invalid or missing cron secret.', { status: 401 });
  }

  const admin = createAdminSupabase();
  if (admin === null) return fail('INTERNAL', 'Service role key is not configured.', { status: 503 });

  const result = await getTrafficService().getSnapshot(null);
  if (result.stale) {
    // Never treat an upstream OpenSky failure as "the aircraft went quiet".
    return ok({ evaluated: 0, triggered: 0, skipped: true, reason: result.staleReason });
  }

  const aircraftList: Aircraft[] = result.snapshot.aircraft;
  const aircraftByIcao24 = new Map(aircraftList.map((a) => [a.icao24, a]));

  // Reuses the bundled airport index already used by /api/airports. Only
  // 4-character ICAO codes are resolvable this way today; a 3-character
  // IATA-coded watch has no coordinate lookup yet and is skipped (documented
  // limitation, not a fabricated answer).
  function airportCoords(code: string): { lat: number; lon: number } | null {
    if (code.length !== 4) return null;
    const airport = getAirportByIcao(code);
    return airport === null ? null : { lat: airport.latitude, lon: airport.longitude };
  }

  const { data: alertRows, error: alertsError } = await admin.from('watch_alerts').select('*').eq('enabled', true);
  if (alertsError) return fail('INTERNAL', 'Could not load watch alerts.', { status: 500 });

  const alerts: WatchAlert[] = (alertRows ?? []).map((row) => ({
    id: row.id as string,
    userId: row.user_id as string,
    targetType: row.target_type as WatchAlert['targetType'],
    targetIdentifier: row.target_identifier as string,
    targetName: (row.target_name as string | null) ?? null,
    enabled: row.enabled as boolean,
    alertConditions: (row.alert_conditions ?? {}) as WatchAlert['alertConditions'],
    lastTriggeredAt: (row.last_triggered_at as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  }));

  const nowMs = Date.now();
  let triggered = 0;

  for (const alert of alerts) {
    try {
      const decision =
        alert.targetType === 'aircraft'
          ? evaluateAircraftAlert(alert, aircraftByIcao24, nowMs)
          : evaluateAirportAlert(alert, aircraftList, airportCoords, nowMs);
      if (decision === null) continue;

      const { data: inserted, error: insertError } = await admin
        .from('notifications')
        .insert({
          user_id: alert.userId,
          notification_type: decision.notificationType,
          title: decision.title,
          message: decision.message,
          related_identifier: decision.relatedIdentifier,
        })
        .select('*')
        .single();
      if (insertError || !inserted) {
        console.error('[aerotrack] cron: could not insert notification', insertError);
        continue;
      }
      triggered += 1;

      const notification: NotificationRow = {
        id: inserted.id as string,
        userId: inserted.user_id as string,
        notificationType: inserted.notification_type as string,
        title: inserted.title as string,
        message: inserted.message as string,
        relatedIdentifier: (inserted.related_identifier as string | null) ?? null,
        readAt: (inserted.read_at as string | null) ?? null,
        createdAt: inserted.created_at as string,
      };

      await admin
        .from('watch_alerts')
        .update({ last_triggered_at: new Date(nowMs).toISOString() })
        .eq('id', alert.id);

      const { data: prefsRow } = await admin
        .from('notification_preferences')
        .select('*')
        .eq('user_id', alert.userId)
        .maybeSingle();
      const prefs = {
        emailEnabled: (prefsRow?.email_enabled as boolean | undefined) ?? true,
        pushEnabled: (prefsRow?.push_enabled as boolean | undefined) ?? false,
      };

      if (prefs.emailEnabled) {
        const { data: profile } = await admin.from('profiles').select('email').eq('id', alert.userId).maybeSingle();
        const to = profile?.email as string | null | undefined;
        if (to) {
          const emailResult = await sendNotificationEmail({ to, notification });
          await admin.from('notification_delivery_logs').insert({
            notification_id: notification.id,
            channel: 'email',
            status: emailResult.status,
            error_message: emailResult.errorMessage ?? null,
          });
        }
      }

      if (prefs.pushEnabled) {
        const { data: subRows } = await admin.from('push_subscriptions').select('*').eq('user_id', alert.userId);
        const subscriptions: PushSubscriptionRow[] = (subRows ?? []).map((row) => ({
          id: row.id as string,
          userId: row.user_id as string,
          endpoint: row.endpoint as string,
          p256dh: row.p256dh as string,
          auth: row.auth as string,
          createdAt: row.created_at as string,
        }));
        if (subscriptions.length > 0) {
          const pushResult = await sendPushNotification({ subscriptions, notification });
          await admin.from('notification_delivery_logs').insert({
            notification_id: notification.id,
            channel: 'push',
            status: pushResult.status,
            error_message: pushResult.errorMessage ?? null,
          });
        }
      }
    } catch (error) {
      console.error('[aerotrack] cron: watch alert evaluation failed', alert.id, error);
    }
  }

  return ok({ evaluated: alerts.length, triggered, cooldownMs: DEFAULT_COOLDOWN_MS });
}
