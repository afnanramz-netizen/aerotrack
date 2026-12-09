import type { Metadata } from 'next';

import { WatchAlertSettingsView } from '@/components/watchlist/WatchAlertSettingsView';

export const metadata: Metadata = {
  title: 'Alert settings',
};

export default function AlertSettingsPage() {
  return <WatchAlertSettingsView />;
}
