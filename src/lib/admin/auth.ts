import 'server-only';

import { RequestBudget } from '../cache';

/**
 * Admin credentials are a single shared email/password pair in environment
 * variables, not a Supabase account — this is a separate, much smaller
 * surface (one operator, not end users) and does not belong in the regular
 * auth system. Login attempts are rate-limited process-wide against brute
 * force; this is a small personal admin panel, not a multi-tenant login.
 */

const MAX_LOGIN_ATTEMPTS_PER_WINDOW = 20;
const loginBudget = new RequestBudget(MAX_LOGIN_ATTEMPTS_PER_WINDOW);

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function isAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_EMAIL?.trim()) && Boolean(process.env.ADMIN_PASSWORD) && Boolean(process.env.ADMIN_SESSION_SECRET?.trim());
}

/**
 * Cheap, no-cost check: does this email even belong to the admin? The
 * regular sign-in form now tries the admin login on every submission (see
 * AuthForm), so this lets the overwhelming majority of ordinary logins skip
 * the rate limiter and password comparison entirely, leaving the login
 * budget meaningful for actual attempts against the admin's own email.
 */
export function isAdminEmail(email: string): boolean {
  const expectedEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return expectedEmail !== undefined && expectedEmail !== '' && email.trim().toLowerCase() === expectedEmail;
}

/** Records one login attempt against the shared budget. False means try again later. */
export function tryAcquireLoginAttempt(): boolean {
  return loginBudget.tryAcquire();
}

export function secondsUntilLoginAllowed(): number {
  return loginBudget.secondsUntilAvailable();
}

export function verifyAdminCredentials(email: string, password: string): boolean {
  const expectedEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const expectedPassword = process.env.ADMIN_PASSWORD;
  if (expectedEmail === undefined || expectedEmail === '' || expectedPassword === undefined || expectedPassword === '') {
    return false;
  }
  const emailMatches = email.trim().toLowerCase() === expectedEmail;
  const passwordMatches = timingSafeEqual(password, expectedPassword);
  return emailMatches && passwordMatches;
}
