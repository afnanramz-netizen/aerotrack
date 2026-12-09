'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ComponentType } from 'react';

import { cn } from '@/lib/cn';
import type { TranslationKey } from '@/lib/i18n/dictionaries';
import { useLocale } from '@/lib/i18n/useLocale';

import { ChartIcon, GearIcon, GlobeIcon, StarIcon, TowerIcon, type IconProps } from '../ui/icons';

interface NavItem {
  href: string;
  labelKey: TranslationKey;
  icon: ComponentType<IconProps>;
}

const NAV_ITEMS: readonly NavItem[] = [
  { href: '/', labelKey: 'nav.map', icon: GlobeIcon },
  { href: '/dashboard', labelKey: 'nav.statistics', icon: ChartIcon },
  { href: '/airports', labelKey: 'nav.airports', icon: TowerIcon },
  { href: '/saved', labelKey: 'nav.saved', icon: StarIcon },
  { href: '/settings', labelKey: 'nav.settings', icon: GearIcon },
];

function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

/** Floating vertical rail shown from the md breakpoint up. */
export function NavRail() {
  const pathname = usePathname();
  const { t } = useLocale();
  return (
    <nav
      aria-label="Main"
      className="hidden w-20 shrink-0 flex-col rounded-2xl bg-night-800 py-4 shadow-[0_1px_2px_rgba(16,36,61,0.06),0_16px_32px_-16px_rgba(16,36,61,0.18)] md:flex"
    >
      <ul className="flex flex-1 flex-col gap-1.5 px-2.5">
        {NAV_ITEMS.map((item, index) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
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
                <Icon size={20} />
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
  return (
    <nav aria-label="Main" className="pb-safe shrink-0 bg-night-900 px-3 pb-3 md:hidden">
      <ul className="grid h-14 grid-cols-5 rounded-2xl bg-night-800 shadow-[0_1px_2px_rgba(16,36,61,0.06),0_16px_32px_-16px_rgba(16,36,61,0.18)]">
        {NAV_ITEMS.map((item) => {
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
      </ul>
    </nav>
  );
}
