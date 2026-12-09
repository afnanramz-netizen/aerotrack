import type { Metadata } from 'next';

import { NotificationCentreView } from '@/components/notifications/NotificationCentreView';

export const metadata: Metadata = {
  title: 'Notifications',
};

// Signed-out visitors are redirected to /login by src/proxy.ts.
export default function NotificationsPage() {
  return <NotificationCentreView />;
}
