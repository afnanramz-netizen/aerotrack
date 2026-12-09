import 'server-only';

/**
 * Signed admin session tokens: a JSON payload plus an HMAC-SHA256 signature,
 * both base64url. Built on the Web Crypto API (not Node's `crypto` module)
 * so it works unchanged whether this runs in the Node or Edge runtime, since
 * the proxy (src/proxy.ts) verifies this token on every request and proxies
 * can run on either.
 */

export const ADMIN_COOKIE_NAME = 'arcticglass_admin_session';
export const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export interface AdminSession {
  email: string;
  exp: number;
}

function getSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (secret === undefined || secret.trim() === '') {
    throw new Error('ADMIN_SESSION_SECRET is not configured.');
  }
  return secret;
}

function toBase64Url(bytes: Uint8Array): string {
  const binary = String.fromCharCode(...bytes);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function sign(payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(getSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return toBase64Url(new Uint8Array(signature));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createAdminSessionToken(email: string): Promise<string> {
  const session: AdminSession = { email, exp: Date.now() + ADMIN_SESSION_TTL_MS };
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify(session)));
  const signature = await sign(payload);
  return `${payload}.${signature}`;
}

/** Verifies the signature and expiry. Returns null for any invalid, forged or expired token. */
export async function verifyAdminSessionToken(token: string | undefined | null): Promise<AdminSession | null> {
  if (token === undefined || token === null || token === '') return null;
  const [payload, signature] = token.split('.');
  if (payload === undefined || signature === undefined) return null;

  const expected = await sign(payload);
  if (!timingSafeEqual(expected, signature)) return null;

  try {
    const json = new TextDecoder().decode(fromBase64Url(payload));
    const session: unknown = JSON.parse(json);
    if (
      typeof session !== 'object' ||
      session === null ||
      typeof (session as AdminSession).email !== 'string' ||
      typeof (session as AdminSession).exp !== 'number'
    ) {
      return null;
    }
    const parsed = session as AdminSession;
    return Date.now() < parsed.exp ? parsed : null;
  } catch {
    return null;
  }
}
