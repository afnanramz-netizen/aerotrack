import 'server-only';

import type { NotificationRow } from './types';
import { renderNotificationEmailHtml } from './templates/notificationEmail';

export interface DeliveryResult {
  status: 'sent' | 'failed' | 'skipped_not_configured';
  errorMessage?: string;
}

/**
 * Sends one notification by email via Resend. No-ops (reporting
 * "skipped_not_configured") when RESEND_API_KEY is unset, so watch-alert
 * notifications still work in-app even on a deployment with no email
 * provider configured. The Resend client is constructed lazily, inside this
 * function, so a missing key never fails at module load.
 */
export async function sendNotificationEmail(params: { to: string; notification: NotificationRow }): Promise<DeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.NOTIFICATION_FROM_EMAIL?.trim();
  if (!apiKey || !from) return { status: 'skipped_not_configured' };

  try {
    const { Resend } = await import('resend');
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to: params.to,
      subject: params.notification.title,
      html: renderNotificationEmailHtml(params.notification),
    });
    if (error) return { status: 'failed', errorMessage: error.message };
    return { status: 'sent' };
  } catch (error) {
    return { status: 'failed', errorMessage: error instanceof Error ? error.message : String(error) };
  }
}
