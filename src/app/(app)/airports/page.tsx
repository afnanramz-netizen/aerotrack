import type { Metadata } from 'next';
import { Suspense } from 'react';

import { AirportsView } from '@/components/airports/AirportsView';

export const metadata: Metadata = {
  title: 'Airports',
  description: 'Search airports and see nearby aircraft, arrivals and departures.',
};

export default function AirportsPage() {
  return (
    <Suspense fallback={null}>
      <AirportsView />
    </Suspense>
  );
}
