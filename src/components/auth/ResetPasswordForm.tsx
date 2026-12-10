'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { useLocale } from '@/lib/i18n/useLocale';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';

import { Button, IconButton } from '../ui/Button';
import { TextField } from '../ui/controls';
import { CheckIcon, EyeIcon, EyeOffIcon } from '../ui/icons';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

const MIN_PASSWORD_LENGTH = 8;

export function ResetPasswordForm() {
  const { t } = useLocale();
  const configured = isSupabaseConfigured();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Use a password of at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError('Those passwords do not match.');
      return;
    }
    const supabase = getBrowserSupabase();
    if (supabase === null) return;
    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError('Could not update your password. The reset link may have expired — request a new one.');
        return;
      }
      setSuccess(true);
    } catch {
      setError('Could not reach the sign-in service. Check your connection.');
    } finally {
      setBusy(false);
    }
  };

  if (success) {
    return (
      <div role="status">
        <CheckIcon size={28} className="text-live" />
        <h1 className="font-display mt-4 text-2xl font-bold text-ink">{t('auth.resetPasswordTitle')}</h1>
        <p className="mt-2 text-sm text-ink-2">{t('auth.resetPasswordSuccess')}</p>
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
      <h1 className="font-display text-2xl font-bold text-ink">{t('auth.resetPasswordTitle')}</h1>
      <p className="mt-2 text-sm text-ink-2">{t('auth.resetPasswordIntro')}</p>

      <form onSubmit={(event) => void onSubmit(event)} className="mt-6 space-y-4">
        <div>
          <TextField
            label={t('auth.newPasswordLabel')}
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
            disabled={!configured || busy}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            trailing={
              <IconButton
                label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
              </IconButton>
            }
          />
          <PasswordStrengthMeter password={password} />
        </div>
        <TextField
          label={t('auth.confirmPasswordLabel')}
          type={showPassword ? 'text' : 'password'}
          name="confirm-password"
          autoComplete="new-password"
          required
          disabled={!configured || busy}
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />

        {error !== null ? (
          <p role="alert" className="rounded-md border border-alert/40 bg-alert/5 px-3 py-2 text-sm text-ink">
            {error}
          </p>
        ) : null}

        <Button type="submit" variant="primary" className="h-11 w-full" disabled={!configured || busy}>
          {busy ? t('auth.resetPasswordBusy') : t('auth.resetPasswordSubmit')}
        </Button>
      </form>
    </div>
  );
}
