import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Privacy Policy',
};

const EFFECTIVE_DATE = '10 December 2026';
const CONTACT_EMAIL = '[your contact email]';

export default function PrivacyPage() {
  return (
    <div className="mx-auto min-h-dvh max-w-2xl bg-night-900 px-4 py-12 text-ink">
      <div className="card p-6 md:p-8">
        <h1 className="font-display text-2xl font-bold text-ink">Privacy Policy</h1>
        <p className="mt-1 text-xs text-ink-3">Effective {EFFECTIVE_DATE}</p>

        <Section title="1. What we collect">
          <p>
            <span className="font-bold text-ink">Account information.</span> When you sign up: your name,
            email address, and password. Your password is handled by our authentication provider (Supabase)
            and is never visible to us in plain text.
          </p>
          <p>
            <span className="font-bold text-ink">Your saved content.</span> Flights and airports you save or
            favourite, watch alerts and their conditions, and your display preferences (units, map style, and
            similar settings).
          </p>
          <p>
            <span className="font-bold text-ink">Location (only if you turn on proximity alerts).</span> If
            you enable &quot;notify me when a flight is near me,&quot; your browser shares your device&apos;s
            location with us while ARCTIC GLASS is open, and we store your last known latitude, longitude, and
            accuracy so a scheduled job can check it against live traffic. This is off by default and you can
            turn it off at any time in Watch Alert settings, which stops future location updates.
          </p>
          <p>
            <span className="font-bold text-ink">Push notification subscriptions.</span> If you enable push
            notifications, your browser gives us a subscription endpoint so we can deliver a notification to
            it. We don&apos;t receive anything else about your device through this.
          </p>
        </Section>

        <Section title="2. What we don't do">
          <p>
            We don&apos;t run advertising trackers or sell your personal information. We don&apos;t share your
            account details, saved content, or location with third parties except the service providers
            described below, each of which only processes data on our behalf to run ARCTIC GLASS.
          </p>
        </Section>

        <Section title="3. Service providers we use">
          <p>ARCTIC GLASS is built on a small number of third-party services, each handling a specific job:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <span className="font-bold text-ink">Supabase</span> — authentication and our database. Your
              account and saved data are stored here.
            </li>
            <li>
              <span className="font-bold text-ink">Resend</span> — sends account-related emails (sign-up
              confirmation, password reset). Your email address is shared with it only to deliver these
              messages.
            </li>
            <li>
              <span className="font-bold text-ink">Mapbox</span> — provides the map tiles you see. Loading the
              map sends your general viewport (not your personal account data) to Mapbox under its own privacy
              policy.
            </li>
            <li>
              <span className="font-bold text-ink">OpenSky Network</span> and{' '}
              <span className="font-bold text-ink">adsbdb.com</span> — the public sources of live flight
              positions and aircraft registry/photo data shown in the app. We query them for aircraft
              information; we don&apos;t send them anything about you.
            </li>
            <li>
              <span className="font-bold text-ink">Render</span> — hosts the application itself.
            </li>
          </ul>
        </Section>

        <Section title="4. Cookies">
          <p>
            We use one functional cookie, set by Supabase, to keep you signed in. We don&apos;t use advertising
            or analytics cookies.
          </p>
        </Section>

        <Section title="5. How long we keep your data">
          <p>
            We keep your account and saved content for as long as your account exists. If you enabled
            proximity alerts, your last known location is overwritten each time your browser reports a new one
            and is only ever used to evaluate alerts, never kept as a history of where you&apos;ve been.
          </p>
        </Section>

        <Section title="6. Your rights">
          <p>
            You can review and remove most of your saved content directly in the app. To access, correct, or
            delete your account and all associated data, or to ask us anything about this policy, contact{' '}
            {CONTACT_EMAIL}.
          </p>
        </Section>

        <Section title="7. Children">
          <p>ARCTIC GLASS is not directed at children under 13, and we don&apos;t knowingly collect their data.</p>
        </Section>

        <Section title="8. Changes to this policy">
          <p>
            If we make a meaningful change to how we handle your data, we&apos;ll update the effective date
            above. Continued use of ARCTIC GLASS after a change means you accept the updated policy.
          </p>
        </Section>

        <p className="mt-8 text-sm text-ink-2">
          <Link href="/terms" className="font-bold text-accent hover:underline">
            Terms of Service
          </Link>
          {' · '}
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
