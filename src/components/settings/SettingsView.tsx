'use client';

import type { ReactNode } from 'react';

import { useApiResource } from '@/hooks/useApiResource';
import { REFRESH_OPTIONS, type RefreshSeconds } from '@/lib/preferences';
import { updatePreferences, usePreferences } from '@/lib/preferences-store';
import type { SystemStatus } from '@/lib/types';
import { formatInteger, type UnitSystem } from '@/lib/units';

import { useAuth } from '../providers/AuthProvider';
import { useFlightData } from '../providers/FlightDataProvider';
import { Button, ButtonLink } from '../ui/Button';
import { SegmentedControl, Switch } from '../ui/controls';
import { Chip, Spinner } from '../ui/feedback';

const UNIT_OPTIONS: ReadonlyArray<{ value: UnitSystem; label: string }> = [
  { value: 'aviation', label: 'Aviation' },
  { value: 'metric', label: 'Metric' },
  { value: 'imperial', label: 'Imperial' },
];

const UNIT_SUMMARY: Record<UnitSystem, string> = {
  aviation: 'Feet, knots, feet per minute, nautical miles.',
  metric: 'Metres, kilometres per hour, metres per second, kilometres.',
  imperial: 'Feet, miles per hour, feet per minute, miles.',
};

function refreshLabel(seconds: RefreshSeconds): string {
  if (seconds === 0) return 'Manual';
  return seconds < 60 ? `${seconds} s` : `${seconds / 60} min`;
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="text-base font-bold text-ink">{title}</h2>
      {description ? <p className="mt-1 text-sm text-ink-2">{description}</p> : null}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <span className="text-sm text-ink">{label}</span>
      {children}
    </div>
  );
}

function StatusRow({ label, tone, value, detail }: { label: string; tone: 'live' | 'caution' | 'neutral'; value: string; detail?: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
      <div className="min-w-0">
        <p className="text-sm text-ink">{label}</p>
        {detail ? <p className="mt-0.5 text-xs text-ink-3">{detail}</p> : null}
      </div>
      <Chip tone={tone}>{value}</Chip>
    </div>
  );
}

export function SettingsView() {
  const preferences = usePreferences();
  const { user, configured, signOut } = useAuth();
  const { demoMode, setDemoMode } = useFlightData();
  const status = useApiResource<SystemStatus>('/api/status');
  const mapboxConfigured = Boolean(process.env.NEXT_PUBLIC_MAPBOX_TOKEN?.trim());

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-6 md:px-6 md:py-8">
        <header>
          <h1 className="font-display text-2xl font-bold text-ink">Settings</h1>
          <p className="mt-1 text-sm text-ink-2">
            {user !== null
              ? 'Saved to your account and applied on every device you sign in on.'
              : 'Saved on this device. Sign in to keep them in your account.'}
          </p>
        </header>

        <Section title="Units" description={UNIT_SUMMARY[preferences.units]}>
          <SegmentedControl
            label="Units"
            value={preferences.units}
            options={UNIT_OPTIONS}
            onChange={(units) => updatePreferences({ units })}
          />
        </Section>

        <Section
          title="Live updates"
          description="How often ARCTIC GLASS asks for new traffic. Shorter intervals use the OpenSky credit allowance faster. Updates pause while this tab is in the background."
        >
          <SegmentedControl<RefreshSeconds>
            label="Update interval"
            value={preferences.refreshSeconds}
            options={REFRESH_OPTIONS.map((value) => ({ value, label: refreshLabel(value) }))}
            onChange={(refreshSeconds) => updatePreferences({ refreshSeconds })}
          />
          <Switch
            label="Smooth motion"
            description="Move markers between updates using each aircraft's last reported speed and track. These in-between positions are estimates."
            checked={preferences.smoothMotion}
            onChange={(smoothMotion) => updatePreferences({ smoothMotion })}
          />
        </Section>

        <Section title="Map">
          <Row label="Projection">
            <SegmentedControl
              label="Map projection"
              value={preferences.projection}
              options={[
                { value: 'globe', label: 'Globe' },
                { value: 'mercator', label: 'Flat' },
              ]}
              onChange={(projection) => updatePreferences({ projection })}
            />
          </Row>
          <Switch
            label="Colour aircraft by altitude"
            description="One blue hue, lighter with height."
            checked={preferences.colorMode === 'altitude'}
            onChange={(on) => updatePreferences({ colorMode: on ? 'altitude' : 'uniform' })}
          />
          <Switch
            label="Show aircraft on the ground"
            checked={preferences.showGroundTraffic}
            onChange={(showGroundTraffic) => updatePreferences({ showGroundTraffic })}
          />
          <Switch
            label="Callsign labels"
            description="Shown on the map when zoomed in."
            checked={preferences.showLabels}
            onChange={(showLabels) => updatePreferences({ showLabels })}
          />
        </Section>

        <Section
          title="Simulated traffic"
          description="Replace live data with generated aircraft, for demonstrations or when OpenSky is unavailable. A banner stays on screen for as long as this is on."
        >
          <Switch label="Show simulated traffic" checked={demoMode} onChange={setDemoMode} />
        </Section>

        <Section title="Connections" description="What this deployment is connected to. Credentials are never shown here.">
          {status.loading && status.data === null ? (
            <div className="flex items-center gap-3 text-sm text-ink-2">
              <Spinner />
              Checking connections
            </div>
          ) : status.data === null ? (
            <div className="text-sm text-ink-2">
              <p>The status could not be loaded{status.error ? `: ${status.error.message}` : '.'}</p>
              <Button size="sm" className="mt-3" onClick={status.reload}>
                Try again
              </Button>
            </div>
          ) : (
            <>
              <StatusRow
                label="OpenSky Network"
                tone={status.data.opensky.authMode === 'oauth' ? 'live' : 'caution'}
                value={status.data.opensky.authMode === 'oauth' ? 'API client' : 'Anonymous'}
                detail={
                  status.data.opensky.authMode === 'oauth'
                    ? `Signed in with OAuth2 client credentials. ${
                        status.data.opensky.creditsRemaining !== null
                          ? `${formatInteger(status.data.opensky.creditsRemaining)} credits left.`
                          : 'Credits left are reported after the first request.'
                      } Answers are shared for ${status.data.opensky.cacheTtlSeconds} s.`
                    : `No API client configured, so the smaller anonymous allowance applies. Answers are shared for ${status.data.opensky.cacheTtlSeconds} s.`
                }
              />
              <StatusRow
                label="Mapbox"
                tone={mapboxConfigured ? 'live' : 'caution'}
                value={mapboxConfigured ? 'Token set' : 'No token'}
                detail={mapboxConfigured ? undefined : 'Without a token the map is replaced by the list view.'}
              />
              <StatusRow
                label="Supabase"
                tone={status.data.supabaseConfigured ? 'live' : 'caution'}
                value={status.data.supabaseConfigured ? 'Connected' : 'Not configured'}
                detail={status.data.supabaseConfigured ? undefined : 'Accounts, saved flights and synced settings are unavailable.'}
              />
              <StatusRow
                label="Airport index"
                tone="neutral"
                value={`${formatInteger(status.data.airportIndex.count)} airports`}
                detail={
                  status.data.airportIndex.source === 'seed'
                    ? 'Built-in list of major airports. Run "npm run airports:build" for the full OurAirports database.'
                    : 'Generated from OurAirports.'
                }
              />
            </>
          )}
        </Section>

        <Section title="Account">
          {!configured ? (
            <p className="text-sm text-ink-2">Accounts are unavailable because Supabase is not configured.</p>
          ) : user !== null ? (
            <Row label={user.email ?? 'Signed in'}>
              <Button size="sm" onClick={() => void signOut()}>
                Sign out
              </Button>
            </Row>
          ) : (
            <Row label="You are browsing as a guest.">
              <div className="flex gap-2">
                <ButtonLink href="/login?next=/settings" variant="primary" size="sm">
                  Sign in
                </ButtonLink>
                <ButtonLink href="/signup?next=/settings" size="sm">
                  Create an account
                </ButtonLink>
              </div>
            </Row>
          )}
        </Section>
      </div>
    </div>
  );
}
