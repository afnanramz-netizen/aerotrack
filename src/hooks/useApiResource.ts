'use client';

import { useCallback, useEffect, useState } from 'react';

import { fetchApi, isAbortError, toFailure, type ApiFailure } from '@/lib/api-client';

interface Settled<T> {
  url: string;
  nonce: number;
  data: T | null;
  error: ApiFailure | null;
}

export interface ApiResource<T> {
  /** Latest data for the current URL. Kept on screen while reloading. */
  data: T | null;
  error: ApiFailure | null;
  loading: boolean;
  reload: () => void;
}

/**
 * Loads one API resource and tracks its loading and error state. Pass null
 * to load nothing. Changing the URL cancels the request in flight.
 */
export function useApiResource<T>(url: string | null): ApiResource<T> {
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (url === null) return;
    const controller = new AbortController();
    fetchApi<T>(url, controller.signal).then(
      (data) => setSettled({ url, nonce, data, error: null }),
      (error: unknown) => {
        if (isAbortError(error) || controller.signal.aborted) return;
        // Keep showing the previous data for this URL if a reload fails.
        setSettled((previous) => ({
          url,
          nonce,
          data: previous !== null && previous.url === url ? previous.data : null,
          error: toFailure(error),
        }));
      },
    );
    return () => controller.abort();
  }, [url, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  const matchesUrl = settled !== null && settled.url === url;
  const isCurrent = matchesUrl && settled.nonce === nonce;

  return {
    data: matchesUrl ? settled.data : null,
    error: isCurrent ? settled.error : null,
    loading: url !== null && !isCurrent,
    reload,
  };
}
