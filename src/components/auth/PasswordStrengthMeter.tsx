'use client';

import { passwordStrength, type PasswordStrength } from '@/lib/auth/passwordStrength';
import { cn } from '@/lib/cn';
import type { TranslationKey } from '@/lib/i18n/dictionaries';
import { useLocale } from '@/lib/i18n/useLocale';

const BAR_CLASS: Record<PasswordStrength, string> = {
  weak: 'w-1/3 bg-alert',
  fair: 'w-2/3 bg-caution',
  strong: 'w-full bg-live',
};

const LABEL_KEY: Record<PasswordStrength, TranslationKey> = {
  weak: 'auth.passwordStrengthWeak',
  fair: 'auth.passwordStrengthFair',
  strong: 'auth.passwordStrengthStrong',
};

export function PasswordStrengthMeter({ password }: { password: string }) {
  const { t } = useLocale();
  if (password.length === 0) return null;
  const strength = passwordStrength(password);
  return (
    <div className="mt-1.5" aria-live="polite">
      <div className="h-1 w-full overflow-hidden rounded-full bg-night-700">
        <div className={cn('h-full rounded-full transition-all duration-200', BAR_CLASS[strength])} />
      </div>
      <p className="mt-1 text-2xs text-ink-3">{t(LABEL_KEY[strength])}</p>
    </div>
  );
}
