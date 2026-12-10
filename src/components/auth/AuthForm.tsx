'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { ApiClientError, fetchApi } from '@/lib/api-client';
import type { TranslationKey } from '@/lib/i18n/dictionaries';
import { useLocale } from '@/lib/i18n/useLocale';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { safeRedirectPath } from '@/lib/validation';

import { Button, IconButton } from '../ui/Button';
import { TextField } from '../ui/controls';
import { CheckIcon, EyeIcon, EyeOffIcon, WarningIcon } from '../ui/icons';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

type Mode = 'login' | 'signup';

const MIN_PASSWORD_LENGTH = 8;

const COPY_KEYS: Record<Mode, { title: TranslationKey; intro: TranslationKey; submit: TranslationKey; busy: TranslationKey }> = {
  login: { title: 'auth.loginTitle', intro: 'auth.loginIntro', submit: 'auth.loginSubmit', busy: 'auth.loginBusy' },
  signup: {
    title: 'auth.signupTitle',
    intro: 'auth.signupIntro',
    submit: 'auth.signupSubmit',
    busy: 'auth.signupBusy',
  },
};

/** Turns Supabase auth errors into plain guidance. */
function describeAuthError(message: string, mode: Mode): string {
  const text = message.toLowerCase();
  if (text.includes('invalid login credentials')) return 'That email and password do not match an account.';
  if (text.includes('email not confirmed')) return 'Confirm your email first: open the link we sent you, then sign in.';
  if (text.includes('already registered') || text.includes('already been registered')) {
    return 'An account with this email already exists. Sign in instead.';
  }
  if (text.includes('rate limit') || text.includes('too many')) return 'Too many attempts. Wait a minute and try again.';
  if (text.includes('password')) return `Choose a stronger password of at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (text.includes('fetch') || text.includes('network')) return 'Could not reach the sign-in service. Check your connection.';
  return mode === 'login' ? 'Could not sign in. Try again.' : 'Could not create the account. Try again.';
}

interface AuthFormProps {
  mode: Mode;
  /**
   * When provided, a successful login/signup calls this instead of
   * navigating to `next` — used by the inline auth gate, which already
   * shows the live page behind it and must not trigger a real navigation
   * or `router.refresh()`. `AuthProvider`'s own `onAuthStateChange`
   * subscription updates `user` reactively, which is what actually drives
   * the gate's exit. The admin short-circuit below is a deliberate domain
   * switch to /admin and is unaffected by this prop.
   */
  onAuthenticated?: () => void;
  /** When provided, the mode-switch link becomes a local toggle instead of a route navigation. */
  onSwitchMode?: () => void;
}

export function AuthForm({ mode, onAuthenticated, onSwitchMode }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeRedirectPath(searchParams.get('next'));
  const linkFailed = searchParams.get('error') === 'link';
  const { t } = useLocale();
  const copyKeys = COPY_KEYS[mode];
  const configured = isSupabaseConfigured();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  // Supabase's browser client already persists sessions by default (that's
  // what "checked" matches); unchecking this is cosmetic for now — making it
  // real would mean rewriting @supabase/ssr's own session cookie, which
  // depends on an internal naming convention, not a public per-login toggle.
  const [rememberMe, setRememberMe] = useState(true);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null);

  const otherHref = `${mode === 'login' ? '/signup' : '/login'}${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const address = email.trim();

    // The admin account is not a Supabase user. Try it first on every sign-in
    // attempt: a mismatched email returns immediately (see /api/admin/login),
    // so this costs ordinary logins nothing beyond one extra round trip.
    if (mode === 'login') {
      setBusy(true);
      try {
        await fetchApi('/api/admin/login', undefined, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: address, password }),
        });
        router.replace('/admin');
        router.refresh();
        return;
      } catch (adminError) {
        if (adminError instanceof ApiClientError && adminError.code === 'RATE_LIMITED') {
          setError('Too many attempts. Wait a minute and try again.');
          setBusy(false);
          return;
        }
        // Anything else just means these are not the admin's credentials.
      }
      setBusy(false);
    }

    const supabase = getBrowserSupabase();
    if (supabase === null) return;
    if (mode === 'signup') {
      if (password.length < MIN_PASSWORD_LENGTH) {
        setError(`Use a password of at least ${MIN_PASSWORD_LENGTH} characters.`);
        return;
      }
      if (password !== confirmPassword) {
        setError('Those passwords do not match.');
        return;
      }
      if (!termsAccepted) {
        setError('Agree to the Terms of Service to continue.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: address, password });
        if (signInError) {
          setError(describeAuthError(signInError.message, mode));
          return;
        }
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: address,
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
          },
        });
        if (signUpError) {
          setError(describeAuthError(signUpError.message, mode));
          return;
        }
        if (data.session === null) {
          // Email confirmation is on: there is no session until the link is opened.
          setConfirmationSentTo(address);
          return;
        }
      }
      if (onAuthenticated) {
        onAuthenticated();
      } else {
        router.replace(next);
        router.refresh();
      }
    } catch {
      setError('Could not reach the sign-in service. Check your connection.');
    } finally {
      setBusy(false);
    }
  };

  if (confirmationSentTo !== null) {
    return (
      <div role="status">
        <CheckIcon size={28} className="text-live" />
        <h1 className="font-display mt-4 text-2xl font-bold text-ink">Check your inbox</h1>
        <p className="mt-2 text-sm text-ink-2">
          We sent a confirmation link to <span className="font-bold text-ink">{confirmationSentTo}</span>. Open
          it on this device to finish creating your account.
        </p>
        <p className="mt-6 text-sm text-ink-2">
          Already confirmed?{' '}
          <Link href="/login" className="font-bold text-accent hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-display text-2xl font-bold text-ink">{t(copyKeys.title)}</h1>
      <p className="mt-2 text-sm text-ink-2">{t(copyKeys.intro)}</p>

      {!configured ? (
        <div className="mt-6 rounded-lg border border-caution/50 bg-caution/5 p-4 text-sm">
          <div className="flex items-start gap-3">
            <WarningIcon size={18} className="mt-0.5 shrink-0 text-caution" />
            <div>
              <p className="font-bold text-ink">Accounts are not set up yet</p>
              <p className="mt-1 text-ink-2">
                Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local, then restart
                the server. Everything else in ARCTIC GLASS works without an account.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {linkFailed ? (
        <p role="alert" className="mt-6 rounded-lg border border-alert/40 bg-alert/5 px-4 py-3 text-sm text-ink">
          That link is no longer valid. Sign in, or create the account again to get a new link.
        </p>
      ) : null}

      <form onSubmit={(event) => void onSubmit(event)} className="mt-6 space-y-4">
        {mode === 'signup' ? (
          <TextField
            label={t('auth.fullNameLabel')}
            type="text"
            name="name"
            autoComplete="name"
            required
            disabled={!configured || busy}
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
          />
        ) : null}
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
        <div>
          <TextField
            label={t('auth.passwordLabel')}
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            required
            minLength={mode === 'signup' ? MIN_PASSWORD_LENGTH : undefined}
            hint={mode === 'signup' ? `At least ${MIN_PASSWORD_LENGTH} characters.` : undefined}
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
          {mode === 'signup' ? <PasswordStrengthMeter password={password} /> : null}
        </div>
        {mode === 'signup' ? (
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
        ) : null}

        {mode === 'login' ? (
          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-ink-2">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
                disabled={!configured || busy}
                className="h-4 w-4 rounded border-line-strong accent-accent"
              />
              {t('auth.rememberMe')}
            </label>
            <Link href="/forgot-password" className="text-xs font-bold text-accent hover:underline">
              {t('auth.forgotPasswordLink')}
            </Link>
          </div>
        ) : (
          <label className="flex items-start gap-2 text-xs text-ink-2">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(event) => setTermsAccepted(event.target.checked)}
              disabled={!configured || busy}
              required
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-line-strong accent-accent"
            />
            <span>
              {t('auth.termsAgreementPrefix')}{' '}
              <Link href="/terms" target="_blank" className="font-bold text-accent hover:underline">
                {t('auth.termsLink')}
              </Link>{' '}
              {t('auth.and')}{' '}
              <Link href="/privacy" target="_blank" className="font-bold text-accent hover:underline">
                {t('auth.privacyLink')}
              </Link>
            </span>
          </label>
        )}

        {error !== null ? (
          <p role="alert" className="rounded-md border border-alert/40 bg-alert/5 px-3 py-2 text-sm text-ink">
            {error}
          </p>
        ) : null}

        <Button
          type="submit"
          variant="primary"
          className="h-11 w-full"
          disabled={!configured || busy || (mode === 'signup' && !termsAccepted)}
        >
          {busy ? t(copyKeys.busy) : t(copyKeys.submit)}
        </Button>
      </form>

      <p className="mt-6 text-sm text-ink-2">
        {mode === 'login' ? t('auth.newToApp') : t('auth.alreadyHaveAccount')}{' '}
        {onSwitchMode ? (
          <button type="button" onClick={onSwitchMode} className="font-bold text-accent hover:underline">
            {mode === 'login' ? t('auth.createAccountLink') : t('auth.signInLink')}
          </button>
        ) : (
          <Link href={otherHref} className="font-bold text-accent hover:underline">
            {mode === 'login' ? t('auth.createAccountLink') : t('auth.signInLink')}
          </Link>
        )}
      </p>
    </div>
  );
}
