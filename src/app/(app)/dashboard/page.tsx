import type { Metadata } from 'next';

import { DashboardView } from '@/components/dashboard/DashboardView';

export const metadata: Metadata = {
  title: 'Traffic statistics',
  description: 'Live statistics for the air traffic the OpenSky Network is receiving.',
};

export default function DashboardPage() {
  return <DashboardView />;
}
