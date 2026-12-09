import { Suspense } from 'react';

import { LiveMapView } from '@/components/map/LiveMapView';

export default function LiveMapPage() {
  return (
    <>
      <h1 className="sr-only">Live flight map</h1>
      {/* The view reads the selected flight from the URL, which needs a Suspense boundary. */}
      <Suspense fallback={<div className="absolute inset-0 bg-night-900" />}>
        <LiveMapView />
      </Suspense>
    </>
  );
}
