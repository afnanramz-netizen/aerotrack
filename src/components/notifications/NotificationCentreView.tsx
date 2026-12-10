'use client';

import type { NotificationRow } from '@/lib/notifications/types';

import { useAuth } from '../providers/AuthProvider';
import { useNotifications } from '../providers/NotificationsProvider';
import { Button, ButtonLink, IconButton } from '../ui/Button';
import { Chip, EmptyState, LoadingBlock } from '../ui/feedback';
import { BellIcon, CheckIcon, TrashIcon } from '../ui/icons';

const notificationDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

function formatNotificationDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : notificationDate.format(date);
}

const CATEGORY_LABELS: Readonly<Record<string, string>> = {
  aircraft_active: 'Aircraft activity detected',
  aircraft_inactive: 'Aircraft went inactive',
  aircraft_in_area: 'Aircraft entered tracking area',
  airport_activity: 'Airport activity detected',
  proximity_activity: 'Aircraft nearby',
};

function categoryLabel(notificationType: string): string {
  return CATEGORY_LABELS[notificationType] ?? notificationType;
}

export function NotificationCentreView() {
  const { user, configured } = useAuth();
  const { items, unreadCount, loading, error, reload, markRead, markAllRead, remove } = useNotifications();

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-6 md:py-8">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-ink">Notifications</h1>
            <p className="mt-1 text-sm text-ink-2">
              {unreadCount > 0 ? `${unreadCount} unread.` : 'You are all caught up.'}
            </p>
          </div>
          {user !== null && unreadCount > 0 ? (
            <Button size="sm" variant="ghost" onClick={() => void markAllRead()}>
              <CheckIcon size={14} />
              Mark all read
            </Button>
          ) : null}
        </header>

        <div className="mt-6">
          {!configured ? (
            <EmptyState title="Accounts are not set up yet">
              The notification centre needs a Supabase project configured for this deployment.
            </EmptyState>
          ) : user === null ? (
            <EmptyState
              title="Sign in to see your notifications"
              action={
                <ButtonLink href="/login?next=/notifications" variant="primary" size="sm">
                  Sign in
                </ButtonLink>
              }
            >
              Notifications are kept in your account.
            </EmptyState>
          ) : loading ? (
            <LoadingBlock label="Loading your notifications" />
          ) : error !== null ? (
            <EmptyState title="Could not load your notifications" action={<Button size="sm" onClick={reload}>Try again</Button>}>
              {error}
            </EmptyState>
          ) : items.length === 0 ? (
            <EmptyState
              title="Nothing here yet"
              action={
                <ButtonLink href="/alerts" variant="primary" size="sm">
                  Set up a watch alert
                </ButtonLink>
              }
            >
              Add an aircraft or airport to your watchlist to get notified about real activity.
            </EmptyState>
          ) : (
            <ul className="space-y-2.5">
              {items.map((item) => (
                <NotificationRowItem key={item.id} item={item} onMarkRead={markRead} onRemove={remove} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function NotificationRowItem({
  item,
  onMarkRead,
  onRemove,
}: {
  item: NotificationRow;
  onMarkRead: (id: string) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
}) {
  const unread = item.readAt === null;
  return (
    <li className={unread ? 'card border border-accent/30 p-4' : 'card p-4 opacity-80'}>
      <div className="flex items-start gap-3">
        <BellIcon size={18} filled={unread} className={unread ? 'mt-0.5 shrink-0 text-accent' : 'mt-0.5 shrink-0 text-ink-3'} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone={unread ? 'accent' : 'neutral'}>{categoryLabel(item.notificationType)}</Chip>
            {item.relatedIdentifier ? <span className="font-mono text-xs text-ink-3">{item.relatedIdentifier.toUpperCase()}</span> : null}
          </div>
          <p className="mt-1.5 text-sm font-bold text-ink">{item.title}</p>
          <p className="mt-0.5 text-sm text-ink-2">{item.message}</p>
          <p className="mt-1.5 text-2xs text-ink-3">{formatNotificationDate(item.createdAt)}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          {unread ? (
            <IconButton label="Mark as read" onClick={() => void onMarkRead(item.id)} className="h-8 w-8">
              <CheckIcon size={16} />
            </IconButton>
          ) : null}
          <IconButton label="Delete notification" onClick={() => void onRemove(item.id)} className="h-8 w-8">
            <TrashIcon size={16} />
          </IconButton>
        </div>
      </div>
    </li>
  );
}
