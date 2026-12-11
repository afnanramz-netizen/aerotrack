import type { NotificationRow } from '../types';

/**
 * Plain inline-styled HTML (email clients do not load Tailwind or external
 * CSS), using the ARCTIC GLASS brand palette literally since this renders
 * outside the app's own light/dark theme system.
 */

const COLORS = {
  background: '#050B16',
  secondaryBackground: '#0C1728',
  card: '#101F35',
  cyan: '#00D9FF',
  blue: '#328BFF',
  text: '#EAF4FF',
  textSecondary: '#91A6C0',
};

const timestampFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
});

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function siteUrl(): string {
  // Emails are sent from the server with no request context, so there is no
  // window.location to fall back to; a relative link is the safest default
  // when the deployment URL has not been configured.
  return process.env.NEXT_PUBLIC_SITE_URL?.trim() || '/';
}

export function renderNotificationEmailHtml(notification: NotificationRow): string {
  const timestamp = `${timestampFormat.format(new Date(notification.createdAt))} UTC`;
  const link = siteUrl();

  return `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background:${COLORS.background};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.background};padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" style="max-width:480px;background:${COLORS.card};border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:24px 28px 0;">
                <p style="margin:0;color:${COLORS.cyan};font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">
                  ARCTIC GLASS
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 28px 0;">
                <h1 style="margin:0;color:${COLORS.text};font-size:20px;line-height:1.3;">${escapeHtml(notification.title)}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:12px 28px 0;">
                <p style="margin:0;color:${COLORS.textSecondary};font-size:14px;line-height:1.6;">${escapeHtml(notification.message)}</p>
              </td>
            </tr>
            ${
              notification.relatedIdentifier
                ? `<tr><td style="padding:16px 28px 0;"><span style="display:inline-block;background:${COLORS.secondaryBackground};color:${COLORS.blue};font-family:monospace;font-size:13px;padding:6px 10px;border-radius:8px;">${escapeHtml(notification.relatedIdentifier.toUpperCase())}</span></td></tr>`
                : ''
            }
            <tr>
              <td style="padding:16px 28px 0;">
                <p style="margin:0;color:${COLORS.textSecondary};font-size:12px;">${escapeHtml(timestamp)}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 28px 28px;">
                <a href="${escapeHtml(link)}" style="display:inline-block;background:${COLORS.blue};color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:10px 18px;border-radius:8px;">
                  Open ARCTIC GLASS
                </a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
