'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';

import { useAuth } from '../providers/AuthProvider';
import { CommandSearch } from '../search/CommandSearch';
import { PageFade } from '../ui/motion';
import { DataBanner } from './DataBanner';
import { NavRail, TabBar } from './navigation';
import { TopBar } from './TopBar';

/**
 * The frame around every app page: top bar, data-state banner, navigation
 * (rail on desktop, tab bar on mobile) and the global search dialog.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, configured } = useAuth();
  // `inert` on AuthGate's wrapper blocks pointer/focus on this subtree, but
  // not this document-level shortcut registered from within it — guard it
  // directly so a locked-out visitor can't pop the search dialog open.
  const locked = configured && user === null;
  const [searchOpen, setSearchOpen] = useState(false);
  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (locked) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((value) => !value);
        return;
      }
      // "/" opens search unless the person is already typing somewhere.
      const target = event.target as HTMLElement | null;
      const typing =
        target !== null && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
      if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [locked]);

  return (
    <div className="flex h-dvh flex-col bg-night-900">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[80] focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:font-bold focus:text-ink-inverse"
      >
        Skip to content
      </a>
      <TopBar onOpenSearch={openSearch} />
      <DataBanner />
      <div className="flex min-h-0 flex-1 md:gap-3 md:p-3">
        <NavRail />
        <main
          id="main"
          className="relative min-w-0 flex-1 overflow-hidden md:rounded-2xl md:shadow-[0_1px_2px_rgba(16,36,61,0.06),0_24px_48px_-20px_rgba(16,36,61,0.18)]"
        >
          <PageFade routeKey={pathname}>{children}</PageFade>
        </main>
      </div>
      <TabBar />
      <CommandSearch open={searchOpen && !locked} onClose={closeSearch} />
    </div>
  );
}
