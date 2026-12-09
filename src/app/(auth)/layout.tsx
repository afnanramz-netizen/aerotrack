'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

import { Brand } from '@/components/shell/TopBar';
import { LanguageSwitcher } from '@/components/shell/LanguageSwitcher';
import { SoundToggle } from '@/components/shell/SoundToggle';
import { ThemeToggle } from '@/components/shell/ThemeToggle';
import { useLocale } from '@/lib/i18n/useLocale';

/** Layout for the sign-in and sign-up pages: a single quiet column. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  return (
    <div className="flex min-h-dvh flex-col bg-night-900">
      <header className="flex h-16 items-center justify-between px-4 shadow-[0_1px_0_rgba(16,36,61,0.06)]">
        <Brand />
        <div className="flex items-center gap-3">
          <LanguageSwitcher />
          <SoundToggle />
          <ThemeToggle />
          <Link href="/" className="text-sm font-bold text-ink-2 hover:text-ink">
            {t('auth.backToMap')}
          </Link>
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 py-10 md:items-center">
        <div className="card w-full max-w-sm p-6 md:p-8">{children}</div>
      </main>
    </div>
  );
}
