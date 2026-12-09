'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ComponentType } from 'react';

import { cn } from '@/lib/cn';
import type { TranslationKey } from '@/lib/i18n/dictionaries';
import { useLocale } from '@/lib/i18n/useLocale';
import { useUnreadNotificationsCount } from '@/lib/notifications/useUnreadCount';

import { BellIcon, ChartIcon, GearIcon, GlobeIcon, MoreIcon, StarIcon, TowerIcon, type IconProps } from '../ui/icons';

interface NavItem {
  href: string;
  labelKey: TranslationKey;
  icon: ComponentType<IconProps>;
  badge?: 'unread';
}

// Full set, used by the desktop rail. "Settings" stays last so the rail's
// mt-auto trick keeps pinning it to the bottom regardless of list length.
const NAV_ITEMS: readonly NavItem[] = [
  { href: '/', labelKey: 'nav.map', icon: GlobeIcon },
  { href: '/dashboard', labelKey: 'nav.statistics', icon: ChartIcon },
  { href: '/airports', labelKey: 'nav.airports', icon: TowerIcon },
  { href: '/saved', labelKey: 'nav.saved', icon: StarIcon },
  { href: '/alerts', labelKey: 'nav.alerts', icon: BellIcon },
  { href: '/notifications', labelKey: 'nav.notifications', icon: BellIcon, badge: 'unread' },
  { href: '/settings', labelKey: 'nav.settings', icon: GearIcon },
];

// Mobile tab bar keeps the original 5 primary destinations; "Watch Alerts"
// and "Notifications" live behind a "More" overflow sheet instead of
// cramming 7 icons into one row.
const PRIMARY_HREFS = new Set(['/', '/dashboard', '/airports', '/saved', '/settings']);
const PRIMARY_TAB_ITEMS = NAV_ITEMS.filter((item) => PRIMARY_HREFS.has(item.href));
const OVERFLOW_TAB_ITEMS = NAV_ITEMS.filter((item) => !PRIMARY_HREFS.has(item.href));

function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

/** Floating vertical rail shown from the md breakpoint up. */
export function NavRail() {
  const pathname = usePathname();
  const { t } = useLocale();
  const unread = useUnreadNotificationsCount();
  return (
    <nav
      aria-label="Main"
      className="hidden w-20 shrink-0 flex-col rounded-2xl bg-night-800 py-4 shadow-[0_1px_2px_rgba(16,36,61,0.06),0_16px_32px_-16px_rgba(16,36,61,0.18)] md:flex"
    >
      <ul className="flex flex-1 flex-col gap-1.5 px-2.5">
        {NAV_ITEMS.map((item, index) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          const showBadge = item.badge === 'unread' && unread > 0;
          return (
            <li key={item.href} className={index === NAV_ITEMS.length - 1 ? 'mt-auto' : undefined}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex flex-col items-center gap-1 rounded-xl px-1 py-2.5 text-2xs transition-all duration-200',
                  active ? 'bg-accent/10 text-accent' : 'text-ink-3 hover:bg-night-700 hover:text-ink',
                )}
              >
                {active ? (
                  <span aria-hidden="true" className="absolute top-2 bottom-2 -left-1.5 w-1 rounded-full bg-accent" />
                ) : null}
                <span className="relative">
                  <Icon size={20} />
                  {showBadge ? (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-alert ring-2 ring-night-800"
                    />
                  ) : null}
                </span>
                <span className={active ? 'font-bold' : undefined}>{t(item.labelKey)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Floating bottom tab bar shown below the md breakpoint. */
export function TabBar() {
  const pathname = usePathname();
  const { t } = useLocale();
  const unread = useUnreadNotificationsCount();
  const [moreOpen, setMoreOpen] = useState(false);
  const overflowActive = OVERFLOW_TAB_ITEMS.some((item) => isActive(pathname, item.href));

  return (
    <nav aria-label="Main" className="pb-safe relative shrink-0 bg-night-900 px-3 pb-3 md:hidden">
      {moreOpen ? (
        <>
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-30 bg-night-950/40"
            onClick={() => setMoreOpen(false)}
          />
          <ul className="glass absolute right-3 bottom-[calc(100%+0.5rem)] z-40 w-48 overflow-hidden rounded-2xl p-1.5">
            {OVERFLOW_TAB_ITEMS.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;
              const showBadge = item.badge === 'unread' && unread > 0;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors',
                      active ? 'bg-accent/10 text-accent font-bold' : 'text-ink-2 hover:bg-night-700 hover:text-ink',
                    )}
                  >
                    <Icon size={18} />
                    {t(item.labelKey)}
                    {showBadge ? (
                      <span aria-hidden="true" className="ml-auto h-2 w-2 rounded-full bg-alert" />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
      <ul className="grid h-14 grid-cols-6 rounded-2xl bg-night-800 shadow-[0_1px_2px_rgba(16,36,61,0.06),0_16px_32px_-16px_rgba(16,36,61,0.18)]">
        {PRIMARY_TAB_ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-full flex-col items-center justify-center gap-0.5 text-2xs transition-colors',
                  active ? 'text-accent' : 'text-ink-3',
                )}
              >
                <Icon size={20} />
                <span className={active ? 'font-bold' : undefined}>{t(item.labelKey)}</span>
              </Link>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((open) => !open)}
            className={cn(
              'flex h-full w-full flex-col items-center justify-center gap-0.5 text-2xs transition-colors',
              overflowActive ? 'text-accent' : 'text-ink-3',
            )}
          >
            <span className="relative">
              <MoreIcon size={20} />
              {unread > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-alert ring-2 ring-night-800"
                />
              ) : null}
            </span>
            <span className={overflowActive ? 'font-bold' : undefined}>{t('nav.more')}</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
