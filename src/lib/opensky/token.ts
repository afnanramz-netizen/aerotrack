import { OpenSkyError } from './errors';

/**
 * OAuth2 client-credentials token management for the OpenSky REST API.
 *
 * OpenSky no longer accepts username/password (basic) authentication. An API
 * client id + secret is exchanged for a bearer token at the endpoint below;
 * tokens last 30 minutes. This module caches the token, refreshes it shortly
 * before expiry, and makes sure concurrent requests share one refresh.
 *
 * The client secret must only ever be read on the server.
 */

export const OPENSKY_TOKEN_URL =
  'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token';

/** Refresh this long before the token actually expires. */
const EXPIRY_MARGIN_MS = 60_000;
const DEFAULT_LIFETIME_SECONDS = 30 * 60;
const TOKEN_TIMEOUT_MS = 20_000;

export interface TokenManagerOptions {
  clientId: string | null | undefined;
  clientSecret: string | null | undefined;
  fetch?: typeof fetch;
  now?: () => number;
}

export interface TokenManager {
  /** False means requests go out anonymously. */
  readonly hasCredentials: boolean;
  /** Resolves to a bearer token, or null when no credentials are configured. */
  getToken(options?: { forceRefresh?: boolean }): Promise<string | null>;
  /** Drops the cached token, e.g. after OpenSky answered 401. */
  invalidate(): void;
}

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}

export function createTokenManager(options: TokenManagerOptions): TokenManager {
  const clientId = options.clientId?.trim() || null;
  const clientSecret = options.clientSecret?.trim() || null;
  const doFetch = options.fetch ?? fetch;
  const now = options.now ?? Date.now;
  const hasCredentials = clientId !== null && clientSecret !== null;

  let cached: CachedToken | null = null;
  let inflight: Promise<string> | null = null;

  async function requestToken(): Promise<string> {
    if (clientId === null || clientSecret === null) {
      throw new OpenSkyError('AUTH_FAILED', 'OpenSky API client credentials are not configured.');
    }

    let response: Response;
    try {
      response = await doFetch(OPENSKY_TOKEN_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: clientId,
          client_secret: clientSecret,
        }).toString(),
        cache: 'no-store',
        signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
      });
    } catch (cause) {
      const timedOut =
        cause instanceof Error && (cause.name === 'TimeoutError' || cause.name === 'AbortError');
      throw new OpenSkyError(
        timedOut ? 'UPSTREAM_TIMEOUT' : 'NETWORK_ERROR',
        timedOut
          ? 'The OpenSky sign-in server did not answer in time.'
          : 'Could not reach the OpenSky sign-in server.',
        { cause },
      );
    }

    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw new OpenSkyError(
        'AUTH_FAILED',
        'OpenSky rejected the API client credentials. Check OPENSKY_CLIENT_ID and OPENSKY_CLIENT_SECRET.',
        { status: response.status },
      );
    }
    if (response.status === 429) {
      throw new OpenSkyError('RATE_LIMITED', 'The OpenSky sign-in server is rate limiting requests.', {
        status: 429,
        retryAfterSeconds: 60,
      });
    }
    if (!response.ok) {
      throw new OpenSkyError(
        'UPSTREAM_ERROR',
        `The OpenSky sign-in server answered with HTTP ${response.status}.`,
        { status: response.status },
      );
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch (cause) {
      throw new OpenSkyError('UPSTREAM_ERROR', 'The OpenSky sign-in server sent an unreadable answer.', {
        cause,
      });
    }

    const { access_token: accessToken, expires_in: expiresIn } = (body ?? {}) as {
      access_token?: unknown;
      expires_in?: unknown;
    };
    if (typeof accessToken !== 'string' || accessToken.length === 0) {
      throw new OpenSkyError('UPSTREAM_ERROR', 'The OpenSky sign-in server did not return a token.');
    }

    const lifetimeSeconds =
      typeof expiresIn === 'number' && Number.isFinite(expiresIn) && expiresIn > 0
        ? expiresIn
        : DEFAULT_LIFETIME_SECONDS;
    cached = { accessToken, expiresAt: now() + lifetimeSeconds * 1000 };
    return accessToken;
  }

  return {
    hasCredentials,

    async getToken({ forceRefresh = false } = {}) {
      if (!hasCredentials) return null;
      if (!forceRefresh && cached !== null && cached.expiresAt - EXPIRY_MARGIN_MS > now()) {
        return cached.accessToken;
      }
      if (inflight === null) {
        inflight = requestToken().finally(() => {
          inflight = null;
        });
      }
      return inflight;
    },

    invalidate() {
      cached = null;
    },
  };
}
