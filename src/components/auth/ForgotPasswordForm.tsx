'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { useLocale } from '@/lib/i18n/useLocale';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';

import { Button } from '../ui/Button';
import { TextField } from '../ui/controls';
import { CheckIcon, WarningIcon } from '../ui/icons';

export function ForgotPasswordForm() {
  const { t } = useLocale();
  const configured = isSupabaseConfigured();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const supabase = getBrowserSupabase();
    if (supabase === null) return;
    setBusy(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (resetError) {
        setError('Could not send a reset link. Check the email address and try again.');
        return;
      }
      setSent(true);
    } catch {
      setError('Could not reach the sign-in service. Check your connection.');
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div role="status">
        <CheckIcon size={28} className="text-live" />
        <h1 className="font-display mt-4 text-2xl font-bold text-ink">{t('auth.forgotPasswordTitle')}</h1>
        <p className="mt-2 text-sm text-ink-2">{t('auth.forgotPasswordSent')}</p>
        <p className="mt-6 text-sm text-ink-2">
          <Link href="/login" className="font-bold text-accent hover:underline">
            {t('auth.backToLogin')}
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-display text-2xl font-bold text-ink">{t('auth.forgotPasswordTitle')}</h1>
      <p className="mt-2 text-sm text-ink-2">{t('auth.forgotPasswordIntro')}</p>

      {!configured ? (
        <div className="mt-6 rounded-lg border border-caution/50 bg-caution/5 p-4 text-sm">
          <div className="flex items-start gap-3">
            <WarningIcon size={18} className="mt-0.5 shrink-0 text-caution" />
            <p className="text-ink-2">Accounts are not set up yet, so password reset isn&apos;t available.</p>
          </div>
        </div>
      ) : null}

      <form onSubmit={(event) => void onSubmit(event)} className="mt-6 space-y-4">
        <TextField
          label={t('auth.emailLabel')}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          required
          disabled={!configured || busy}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        {error !== null ? (
          <p role="alert" className="rounded-md border border-alert/40 bg-alert/5 px-3 py-2 text-sm text-ink">
            {error}
          </p>
        ) : null}
        <Button type="submit" variant="primary" className="h-11 w-full" disabled={!configured || busy}>
          {busy ? t('auth.forgotPasswordBusy') : t('auth.forgotPasswordSubmit')}
        </Button>
      </form>

      <p className="mt-6 text-sm text-ink-2">
        <Link href="/login" className="font-bold text-accent hover:underline">
          {t('auth.backToLogin')}
        </Link>
      </p>
    </div>
  );
}
