'use client';

import { useEffect, useState } from 'react';

/**
 * The current time (epoch ms), updated on an interval. Returns null during
 * server rendering and the first client render so clocks never cause a
 * hydration mismatch.
 */
export function useNow(intervalMs = 1000): number | null {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const update = () => setNow(Date.now());
    const first = window.setTimeout(update, 0);
    const interval = window.setInterval(update, intervalMs);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
    };
  }, [intervalMs]);

  return now;
}
