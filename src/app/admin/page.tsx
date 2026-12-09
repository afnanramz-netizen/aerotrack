'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';

import { StatTile } from '@/components/dashboard/charts';
import { LanguageSwitcher } from '@/components/shell/LanguageSwitcher';
import { SoundToggle } from '@/components/shell/SoundToggle';
import { ThemeToggle } from '@/components/shell/ThemeToggle';
import { Button } from '@/components/ui/Button';
import { Chip, EmptyState, ErrorState, LoadingBlock } from '@/components/ui/feedback';
import { Reveal } from '@/components/ui/motion';
import { useApiResource } from '@/hooks/useApiResource';
import { fetchApi } from '@/lib/api-client';
import { useLocale } from '@/lib/i18n/useLocale';
import type { AdminStats } from '@/lib/types';
import { formatInteger, formatZulu } from '@/lib/units';

function formatCount(value: number | null): string {
  return value === null ? '—' : formatInteger(value);
}

function formatTimestamp(value: string | null): string {
  if (value === null) return 'Never';
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? formatZulu(ms / 1000) : '—';
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { t } = useLocale();
  const [loggingOut, setLoggingOut] = useState(false);
  const stats = useApiResource<AdminStats>('/api/admin/stats');

  const onLogout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await fetchApi('/api/admin/logout', undefined, { method: 'POST' });
    } finally {
      router.replace('/login');
      router.refresh();
    }
  }, [router]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-6 md:py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">{t('admin.title')}</h1>
          <p className="mt-1 text-sm text-ink-2">{t('admin.subtitle')}</p>
        </div>
        <div className="flex items-center gap-3">
          <LanguageSwitcher />
          <SoundToggle />
          <ThemeToggle />
          <Button variant="secondary" onClick={() => void onLogout()} disabled={loggingOut}>
            {loggingOut ? t('admin.signingOut') : t('admin.logOut')}
          </Button>
        </div>
      </header>

      {stats.loading && stats.data === null ? (
        <div className="mt-8">
          <LoadingBlock label="Loading admin stats" />
        </div>
      ) : stats.error !== null && stats.data === null ? (
        <div className="mt-8">
          <ErrorState failure={stats.error} onRetry={stats.reload} />
        </div>
      ) : stats.data === null ? null : (
        <AdminDashboard data={stats.data} />
      )}
    </div>
  );
}

function AdminDashboard({ data }: { data: AdminStats }) {
  return (
    <div className="mt-6 space-y-6">
      {!data.serviceRoleConfigured ? (
        <div className="rounded-lg border border-caution/50 bg-caution/5 p-4 text-sm">
          <p className="font-bold text-ink">Real user data is not available yet</p>
          <p className="mt-1 text-ink-2">
            Add SUPABASE_SERVICE_ROLE_KEY to .env.local (from your Supabase project&apos;s API settings) and
            restart the server to see signups and logins here. Everything else on this page already works.
          </p>
        </div>
      ) : null}

      <section>
        <h2 className="text-sm font-bold text-ink-2">Users</h2>
        <Reveal className="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-5">
          <Reveal.Item>
            <StatTile
              label="Total users"
              value={formatCount(data.totalUsers)}
              animateValue={data.totalUsers ?? undefined}
              detail={data.truncated ? 'Showing a limited sample' : undefined}
            />
          </Reveal.Item>
          <Reveal.Item>
            <StatTile label="New today" value={formatCount(data.newUsersToday)} animateValue={data.newUsersToday ?? undefined} />
          </Reveal.Item>
          <Reveal.Item>
            <StatTile
              label="New this week"
              value={formatCount(data.newUsersThisWeek)}
              animateValue={data.newUsersThisWeek ?? undefined}
            />
          </Reveal.Item>
          <Reveal.Item>
            <StatTile
              label="Active, last 24h"
              value={formatCount(data.activeLast24h)}
              animateValue={data.activeLast24h ?? undefined}
              detail="Signed in at least once"
            />
          </Reveal.Item>
          <Reveal.Item>
            <StatTile
              label="Active, last 7 days"
              value={formatCount(data.activeLast7d)}
              animateValue={data.activeLast7d ?? undefined}
              detail="Signed in at least once"
            />
          </Reveal.Item>
        </Reveal>
      </section>

      <section>
        <h2 className="text-sm font-bold text-ink-2">Saved data</h2>
        <Reveal className="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Reveal.Item>
            <StatTile label="Saved flights" value={formatCount(data.usage.savedFlights)} />
          </Reveal.Item>
          <Reveal.Item>
            <StatTile label="Favourite aircraft" value={formatCount(data.usage.favoriteAircraft)} />
          </Reveal.Item>
          <Reveal.Item>
            <StatTile label="Favourite airports" value={formatCount(data.usage.favoriteAirports)} />
          </Reveal.Item>
          <Reveal.Item>
            <StatTile label="Saved searches" value={formatCount(data.usage.savedSearches)} />
          </Reveal.Item>
        </Reveal>
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-bold text-ink">System health</h2>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm lg:grid-cols-4">
          <div>
            <dt className="text-2xs text-ink-3">OpenSky access</dt>
            <dd className="text-ink">{data.system.opensky.authMode === 'oauth' ? 'Authenticated' : 'Anonymous'}</dd>
          </div>
          <div>
            <dt className="text-2xs text-ink-3">OpenSky credits remaining</dt>
            <dd className="tabular text-ink">
              {data.system.opensky.creditsRemaining === null ? 'Unknown' : formatInteger(data.system.opensky.creditsRemaining)}
            </dd>
          </div>
          <div>
            <dt className="text-2xs text-ink-3">Cache lifetime</dt>
            <dd className="tabular text-ink">{data.system.opensky.cacheTtlSeconds} s</dd>
          </div>
          <div>
            <dt className="text-2xs text-ink-3">Rate limited</dt>
            <dd className="text-ink">
              {data.system.opensky.rateLimitedUntil === null ? (
                <Chip tone="live">No</Chip>
              ) : (
                <Chip tone="caution">Until {formatZulu(data.system.opensky.rateLimitedUntil)}</Chip>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-2xs text-ink-3">Supabase</dt>
            <dd className="text-ink">{data.system.supabaseConfigured ? 'Configured' : 'Not configured'}</dd>
          </div>
          <div>
            <dt className="text-2xs text-ink-3">Airport index</dt>
            <dd className="tabular text-ink">
              {formatInteger(data.system.airportIndex.count)} ({data.system.airportIndex.source})
            </dd>
          </div>
        </dl>
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-bold text-ink">
          Recent users {data.recentUsers.length > 0 ? `(${formatInteger(data.recentUsers.length)})` : ''}
        </h2>
        {data.recentUsers.length === 0 ? (
          <EmptyState title="No users yet" className="mt-2">
            {data.serviceRoleConfigured
              ? 'Nobody has created an account yet.'
              : 'Connect the service role key to see real accounts here.'}
          </EmptyState>
        ) : (
          <table className="mt-3 w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs text-ink-3">
                <th scope="col" className="pb-1.5 font-normal">
                  Email
                </th>
                <th scope="col" className="pb-1.5 font-normal">
                  Joined
                </th>
                <th scope="col" className="pb-1.5 font-normal">
                  Last sign-in
                </th>
              </tr>
            </thead>
            <tbody>
              {data.recentUsers.map((user) => (
                <tr key={user.id} className="border-t border-line/60">
                  <td className="truncate py-2 pr-3 font-bold text-ink">{user.email ?? 'No email'}</td>
                  <td className="tabular py-2 pr-3 text-ink-2">{formatTimestamp(user.createdAt)}</td>
                  <td className="tabular py-2 text-ink-2">{formatTimestamp(user.lastSignInAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
