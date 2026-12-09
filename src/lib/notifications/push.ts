import 'server-only';

import webpush from 'web-push';

import type { NotificationRow, PushSubscriptionRow } from './types';

export interface DeliveryResult {
  status: 'sent' | 'failed' | 'skipped_not_configured';
  errorMessage?: string;
}

let vapidConfigured = false;

/**
 * Sends one notification via Web Push (VAPID) to every one of a user's
 * subscribed browsers. No-ops (reporting "skipped_not_configured") when the
 * VAPID keys are unset, so watch-alert notifications still work via email
 * and in-app even on a deployment with no push keys configured.
 */
export async function sendPushNotification(params: {
  subscriptions: PushSubscriptionRow[];
  notification: NotificationRow;
}): Promise<DeliveryResult> {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return { status: 'skipped_not_configured' };

  if (params.subscriptions.length === 0) {
    return { status: 'failed', errorMessage: 'No push subscriptions for this user.' };
  }

  if (!vapidConfigured) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT?.trim() || 'mailto:support@example.com', publicKey, privateKey);
    vapidConfigured = true;
  }

  const payload = JSON.stringify({
    title: params.notification.title,
    body: params.notification.message,
    relatedIdentifier: params.notification.relatedIdentifier,
  });

  const results = await Promise.allSettled(
    params.subscriptions.map((subscription) =>
      webpush.sendNotification(
        { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
        payload,
      ),
    ),
  );

  const anySent = results.some((result) => result.status === 'fulfilled');
  if (anySent) return { status: 'sent' };
  const firstError = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
  return {
    status: 'failed',
    errorMessage: firstError?.reason instanceof Error ? firstError.reason.message : String(firstError?.reason ?? 'unknown error'),
  };
}
