import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Terms of Service',
};

/**
 * Placeholder draft copy, not reviewed legal text — replace before relying
 * on this page. It exists so the signup form's required terms checkbox has
 * somewhere real to link to.
 */
export default function TermsPage() {
  return (
    <div className="mx-auto min-h-dvh max-w-2xl bg-night-900 px-4 py-12 text-ink">
      <div className="card p-6 md:p-8">
        <p className="mb-4 inline-block rounded-md border border-caution/50 bg-caution/5 px-3 py-1.5 text-xs font-bold text-caution">
          Draft — placeholder text, not reviewed legal terms
        </p>
        <h1 className="font-display text-2xl font-bold text-ink">Terms of Service</h1>
        <p className="mt-4 text-sm text-ink-2">
          This is placeholder copy for AeroTrack&apos;s Terms of Service. Replace this page with real, reviewed
          terms before relying on it. In the meantime: don&apos;t misuse the service, respect other users&apos;
          data, and understand that live flight data is provided as-is from third-party sources (the OpenSky
          Network) and may be delayed, incomplete, or simulated when the upstream source is unavailable.
        </p>
        <p className="mt-6 text-sm text-ink-2">
          <Link href="/" className="font-bold text-accent hover:underline">
            Back to AeroTrack
          </Link>
        </p>
      </div>
    </div>
  );
}
