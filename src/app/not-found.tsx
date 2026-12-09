import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-night-900 px-6">
      <div className="max-w-sm text-center">
        <p className="font-mono text-sm text-ink-3">404</p>
        <h1 className="font-display mt-2 text-2xl font-bold text-ink">This page is not on the chart</h1>
        <p className="mt-2 text-sm text-ink-2">The address may be mistyped, or the page may have moved.</p>
        <Link
          href="/"
          className="mt-6 inline-flex h-10 items-center rounded-md bg-accent px-4 text-sm font-bold text-ink-inverse hover:bg-accent-strong"
        >
          Open the live map
        </Link>
      </div>
    </main>
  );
}
