import type { Metadata } from 'next';

import { WatchAlertsView } from '@/components/watchlist/WatchAlertsView';

export const metadata: Metadata = {
  title: 'Watch alerts',
};

// Signed-out visitors are redirected to /login by src/proxy.ts.
export default function AlertsPage() {
  return <WatchAlertsView />;
}
