'use client';

import { useState, type ReactNode } from 'react';

import type { AircraftAlertConditions, AirportAlertConditions } from '@/lib/notifications/types';
import { usePushSubscription } from '@/lib/notifications/usePushSubscription';

import { useAuth } from '../providers/AuthProvider';
import { useNotifications } from '../providers/NotificationsProvider';
import { useToast } from '../providers/ToastProvider';
import { useWatchAlerts } from '../providers/WatchAlertsProvider';
import { ButtonLink } from '../ui/Button';
import { Switch } from '../ui/controls';
import { EmptyState, LoadingBlock } from '../ui/feedback';

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="text-base font-bold text-ink">{title}</h2>
      {description ? <p className="mt-1 text-sm text-ink-2">{description}</p> : null}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

export function WatchAlertSettingsView() {
  const { user, configured } = useAuth();
  const { items, updateConditions, loading } = useWatchAlerts();
  const { preferences, savePreferences } = useNotifications();
  const { notify } = useToast();
  const push = usePushSubscription();
  const [saving, setSaving] = useState(false);

  if (!configured) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="mx-auto max-w-2xl px-4 py-6 md:px-6 md:py-8">
          <EmptyState title="Accounts are not set up yet">
            Alert settings need a Supabase project configured for this deployment.
          </EmptyState>
        </div>
      </div>
    );
  }

  if (user === null) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="mx-auto max-w-2xl px-4 py-6 md:px-6 md:py-8">
          <EmptyState
            title="Sign in to manage alert settings"
            action={
              <ButtonLink href="/login?next=/alerts/settings" variant="primary" size="sm">
                Sign in
              </ButtonLink>
            }
          >
            Alert conditions and notification preferences are kept in your account.
          </EmptyState>
        </div>
      </div>
    );
  }

  const save = async (
    next: Partial<{ emailEnabled: boolean; pushEnabled: boolean; inAppEnabled: boolean; proximityAlertsEnabled: boolean }>,
  ) => {
    setSaving(true);
    await savePreferences({
      emailEnabled: preferences?.emailEnabled ?? true,
      pushEnabled: preferences?.pushEnabled ?? false,
      inAppEnabled: preferences?.inAppEnabled ?? true,
      proximityAlertsEnabled: preferences?.proximityAlertsEnabled ?? false,
      ...next,
    });
    setSaving(false);
  };

  const enableProximityAlerts = (value: boolean) => {
    if (!value) {
      void save({ proximityAlertsEnabled: false });
      return;
    }
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      notify('info', 'Location is not available in this browser.');
      return;
    }
    // Prompt for permission right away, so a denial is obvious immediately
    // rather than silently failing the first time the background tracker runs.
    navigator.geolocation.getCurrentPosition(
      () => void save({ proximityAlertsEnabled: true }),
      () => notify('error', 'Location permission was not granted, so nearby-aircraft alerts stayed off.'),
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 20_000 },
    );
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-6 md:px-6 md:py-8">
        <header>
          <h1 className="font-display text-2xl font-bold text-ink">Alert settings</h1>
          <p className="mt-1 text-sm text-ink-2">What to watch for, and how to hear about it.</p>
        </header>

        <Section
          title="Notification channels"
          description="How you want to be told when a qualifying event happens. In-app notifications always appear in the notification centre."
        >
          <Switch
            label="Email notifications"
            checked={preferences?.emailEnabled ?? true}
            disabled={saving}
            onChange={(value) => void save({ emailEnabled: value })}
          />
          <Switch
            label="In-app notifications"
            checked={preferences?.inAppEnabled ?? true}
            disabled={saving}
            onChange={(value) => void save({ inAppEnabled: value })}
          />
          <Switch
            label="Browser push notifications"
            description={
              !push.supported
                ? 'Not supported in this browser.'
                : push.subscribed
                  ? 'This browser is subscribed to push notifications.'
                  : 'Turning this on will ask your browser for permission to show notifications.'
            }
            checked={preferences?.pushEnabled ?? false}
            disabled={saving || push.busy || !push.supported}
            onChange={(value) => {
              void save({ pushEnabled: value });
              if (value) void push.subscribe();
              else void push.unsubscribe();
            }}
          />
        </Section>

        <Section
          title="Nearby aircraft"
          description="Notify me whenever any aircraft comes within 10 km of my last known location, even when ARCTIC GLASS isn't open."
        >
          <Switch
            label="Nearby aircraft alerts"
            description="Uses your device's location (with permission) to keep a last-known position on file, which the scheduled monitoring job checks even when the app is closed. There's no true background GPS tracking from a website, so this reflects wherever you last had ARCTIC GLASS open, not a live position."
            checked={preferences?.proximityAlertsEnabled ?? false}
            disabled={saving}
            onChange={enableProximityAlerts}
          />
        </Section>

        <Section title="Per-watch conditions" description="Choose what counts as activity for each aircraft or airport you watch.">
          {loading ? (
            <LoadingBlock label="Loading your watch alerts" />
          ) : items.length === 0 ? (
            <p className="text-sm text-ink-2">
              Nothing watched yet. <ButtonLink href="/alerts" size="sm">Go to watch alerts</ButtonLink>
            </p>
          ) : (
            <ul className="space-y-4">
              {items.map((item) =>
                item.targetType === 'aircraft' ? (
                  <AircraftConditionRow
                    key={item.id}
                    title={item.targetName ?? item.targetIdentifier.toUpperCase()}
                    conditions={item.alertConditions as AircraftAlertConditions}
                    onChange={(conditions) => void updateConditions(item.id, conditions)}
                  />
                ) : (
                  <AirportConditionRow
                    key={item.id}
                    title={item.targetName ?? item.targetIdentifier}
                    conditions={item.alertConditions as AirportAlertConditions}
                    onChange={(conditions) => void updateConditions(item.id, conditions)}
                  />
                ),
              )}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}

function AircraftConditionRow({
  title,
  conditions,
  onChange,
}: {
  title: string;
  conditions: AircraftAlertConditions;
  onChange: (conditions: AircraftAlertConditions) => void;
}) {
  return (
    <li className="border-t border-line pt-3 first:border-t-0 first:pt-0">
      <p className="text-sm font-bold text-ink">{title}</p>
      <div className="mt-2 space-y-2">
        <Switch
          label="Becomes active"
          checked={conditions.becomesActive ?? false}
          onChange={(value) => onChange({ ...conditions, becomesActive: value })}
        />
        <Switch
          label="Becomes inactive"
          checked={conditions.becomesInactive ?? false}
          onChange={(value) => onChange({ ...conditions, becomesInactive: value })}
        />
        <Switch
          label="Appears in the available tracking area"
          checked={conditions.appearsInArea ?? false}
          onChange={(value) => onChange({ ...conditions, appearsInArea: value })}
        />
      </div>
    </li>
  );
}

function AirportConditionRow({
  title,
  conditions,
  onChange,
}: {
  title: string;
  conditions: AirportAlertConditions;
  onChange: (conditions: AirportAlertConditions) => void;
}) {
  return (
    <li className="border-t border-line pt-3 first:border-t-0 first:pt-0">
      <p className="text-sm font-bold text-ink">{title}</p>
      <div className="mt-2 space-y-2">
        <Switch
          label="Activity detected near airport"
          checked={conditions.activityNearby ?? false}
          onChange={(value) => onChange({ ...conditions, activityNearby: value })}
        />
        <Switch
          label="Departures or arrivals"
          description="Best-effort only: OpenSky does not provide a reliable departure/arrival event, so this may under- or over-report."
          checked={conditions.departuresArrivals ?? false}
          onChange={(value) => onChange({ ...conditions, departuresArrivals: value })}
        />
      </div>
    </li>
  );
}
