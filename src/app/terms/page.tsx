import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Terms of Service',
};

const EFFECTIVE_DATE = '10 December 2026';
const CONTACT_EMAIL = '[your contact email]';

export default function TermsPage() {
  return (
    <div className="mx-auto min-h-dvh max-w-2xl bg-night-900 px-4 py-12 text-ink">
      <div className="card p-6 md:p-8">
        <h1 className="font-display text-2xl font-bold text-ink">Terms of Service</h1>
        <p className="mt-1 text-xs text-ink-3">Effective {EFFECTIVE_DATE}</p>

        <Section title="1. Agreement to these terms">
          <p>
            These Terms of Service (&quot;Terms&quot;) govern your access to and use of ARCTIC GLASS (the
            &quot;Service&quot;). By creating an account or using the Service, you agree to these Terms. If you
            do not agree, do not use the Service.
          </p>
        </Section>

        <Section title="2. What ARCTIC GLASS is">
          <p>
            ARCTIC GLASS is a live aircraft-tracking dashboard. Flight positions, routes, and aircraft identity
            come from third-party sources, principally the OpenSky Network and public aircraft registries. This
            data is provided by those sources on a best-effort basis and may be delayed, incomplete, estimated,
            or (in limited demo contexts) simulated.
          </p>
          <p className="mt-2 font-bold text-ink">
            ARCTIC GLASS is not an aviation safety, navigation, or air traffic control tool. Do not use it to make
            any decision affecting the safety of a flight, and do not rely on it as your sole source of aviation
            information.
          </p>
        </Section>

        <Section title="3. Accounts">
          <p>
            You need an account to save flights, watch alerts, or receive notifications. You&apos;re responsible
            for keeping your password confidential and for all activity under your account. Provide accurate
            information when you sign up, and tell us if you believe your account has been compromised.
          </p>
        </Section>

        <Section title="4. Acceptable use">
          <p>You agree not to:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Use the Service for any unlawful purpose, or to harass, stalk, or endanger anyone.</li>
            <li>
              Scrape, bulk-download, or systematically extract data from the Service in a way that could
              degrade it for other users or exhaust the data limits we&apos;re given by upstream providers like
              the OpenSky Network.
            </li>
            <li>Attempt to bypass sign-in requirements, rate limits, or other access controls.</li>
            <li>Reverse engineer, decompile, or interfere with the Service&apos;s normal operation.</li>
          </ul>
        </Section>

        <Section title="5. Notifications and location-based alerts">
          <p>
            Watch alerts and proximity alerts are opt-in, best-effort features. Proximity alerts rely on your
            device sharing its location with your browser while ARCTIC GLASS is open; there is no continuous
            background tracking, so alerts are evaluated against your last known position rather than your
            real-time location when the app isn&apos;t open. We don&apos;t guarantee that any alert will be
            delivered, or delivered in time to be useful.
          </p>
        </Section>

        <Section title="6. Content you provide">
          <p>
            Saved flights, watch alerts, and preferences you create remain associated with your account. You
            can remove them yourself within the app at any time (or request deletion, see our{' '}
            <Link href="/privacy" className="font-bold text-accent hover:underline">
              Privacy Policy
            </Link>
            ).
          </p>
        </Section>

        <Section title="7. The Service is provided &quot;as is&quot;">
          <p>
            ARCTIC GLASS is provided without warranties of any kind, express or implied, including accuracy,
            availability, or fitness for a particular purpose. To the fullest extent permitted by law, we are
            not liable for any damages arising from your use of, or inability to use, the Service, including
            reliance on inaccurate or delayed flight data.
          </p>
        </Section>

        <Section title="8. Changes and termination">
          <p>
            We may update these Terms from time to time; continued use after a change means you accept the
            updated Terms. We may suspend or terminate accounts that violate these Terms.
          </p>
        </Section>

        <Section title="9. Contact">
          <p>Questions about these Terms? Contact {CONTACT_EMAIL}.</p>
        </Section>

        <p className="mt-8 text-sm text-ink-2">
          <Link href="/" className="font-bold text-accent hover:underline">
            Back to ARCTIC GLASS
          </Link>
        </p>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="text-sm font-bold text-ink">{title}</h2>
      <div className="mt-2 space-y-2 text-sm text-ink-2">{children}</div>
    </section>
  );
}
