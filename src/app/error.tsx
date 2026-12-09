'use client';

import { useEffect } from 'react';

/** Last-resort error boundary for unexpected rendering failures. */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[aerotrack] unhandled UI error', error);
  }, [error]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-night-900 px-6">
      <div role="alert" className="max-w-sm text-center">
        <h1 className="font-display text-2xl font-bold text-ink">Something on this page broke</h1>
        <p className="mt-2 text-sm text-ink-2">
          Reloading the view usually fixes it. Your saved flights and settings are not affected.
        </p>
        {error.digest ? <p className="mt-2 font-mono text-xs text-ink-3">Reference {error.digest}</p> : null}
        <button
          type="button"
          onClick={reset}
          className="mt-6 inline-flex h-10 items-center rounded-md bg-accent px-4 text-sm font-bold text-ink-inverse hover:bg-accent-strong"
        >
          Reload this view
        </button>
      </div>
    </main>
  );
}
