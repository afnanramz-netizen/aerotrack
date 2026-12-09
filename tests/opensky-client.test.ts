import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createOpenSkyClient, OPENSKY_API_BASE } from '../src/lib/opensky/client';
import { OpenSkyError } from '../src/lib/opensky/errors';
import { createTokenManager, OPENSKY_TOKEN_URL } from '../src/lib/opensky/token';
import { fakeClock, json, mockFetch, stateRow } from './helpers';

const CREDS = { clientId: 'test-client', clientSecret: 'test-secret' };

function tokenResponse(token: string, expiresIn = 1800): Response {
  return json({ access_token: token, expires_in: expiresIn, token_type: 'Bearer' });
}

async function rejectsWith(promise: Promise<unknown>, code: string): Promise<OpenSkyError> {
  try {
    await promise;
  } catch (error) {
    assert.ok(error instanceof OpenSkyError, `expected OpenSkyError, got ${String(error)}`);
    assert.equal(error.code, code);
    return error;
  }
  assert.fail(`expected rejection with ${code}`);
}

describe('token manager (OAuth2 client credentials)', () => {
  it('posts the client credentials as a form and caches the token', async () => {
    const clock = fakeClock();
    const { fetch, calls } = mockFetch(() => tokenResponse('tok-1'));
    const tokens = createTokenManager({ ...CREDS, fetch, now: clock.now });

    assert.equal(await tokens.getToken(), 'tok-1');
    assert.equal(await tokens.getToken(), 'tok-1');
    assert.equal(calls.length, 1, 'second call is served from cache');

    const call = calls[0];
    assert.ok(call);
    assert.equal(call.url, OPENSKY_TOKEN_URL);
    assert.equal(call.init?.method, 'POST');
    const body = new URLSearchParams(String(call.init?.body));
    assert.equal(body.get('grant_type'), 'client_credentials');
    assert.equal(body.get('client_id'), 'test-client');
    assert.equal(body.get('client_secret'), 'test-secret');
    const headers = call.init?.headers as Record<string, string>;
    assert.equal(headers['Content-Type'], 'application/x-www-form-urlencoded');
  });

  it('refreshes shortly before the 30 minute expiry', async () => {
    const clock = fakeClock();
    let issued = 0;
    const { fetch, calls } = mockFetch(() => tokenResponse(`tok-${++issued}`));
    const tokens = createTokenManager({ ...CREDS, fetch, now: clock.now });

    assert.equal(await tokens.getToken(), 'tok-1');
    clock.advance(28 * 60_000);
    assert.equal(await tokens.getToken(), 'tok-1', 'still valid at 28 min');
    clock.advance(90_000);
    assert.equal(await tokens.getToken(), 'tok-2', 'refreshed inside the safety margin');
    assert.equal(calls.length, 2);
  });

  it('shares one refresh between concurrent callers', async () => {
    const { fetch, calls } = mockFetch(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return tokenResponse('tok-shared');
    });
    const tokens = createTokenManager({ ...CREDS, fetch });
    const results = await Promise.all([tokens.getToken(), tokens.getToken(), tokens.getToken()]);
    assert.deepEqual(results, ['tok-shared', 'tok-shared', 'tok-shared']);
    assert.equal(calls.length, 1);
  });

  it('works anonymously when no credentials are configured', async () => {
    const { fetch, calls } = mockFetch(() => tokenResponse('unused'));
    const tokens = createTokenManager({ clientId: '', clientSecret: undefined, fetch });
    assert.equal(tokens.hasCredentials, false);
    assert.equal(await tokens.getToken(), null);
    assert.equal(calls.length, 0);
  });

  it('reports rejected credentials without leaking the secret', async () => {
    const { fetch } = mockFetch(() => json({ error: 'unauthorized_client' }, { status: 401 }));
    const tokens = createTokenManager({ ...CREDS, fetch });
    const error = await rejectsWith(tokens.getToken(), 'AUTH_FAILED');
    assert.ok(!error.message.includes('test-secret'));
  });

  it('maps network failures and bad answers', async () => {
    const offline = createTokenManager({
      ...CREDS,
      fetch: mockFetch(() => {
        throw new TypeError('fetch failed');
      }).fetch,
    });
    await rejectsWith(offline.getToken(), 'NETWORK_ERROR');

    const garbage = createTokenManager({ ...CREDS, fetch: mockFetch(() => json({ nope: true })).fetch });
    await rejectsWith(garbage.getToken(), 'UPSTREAM_ERROR');

    const down = createTokenManager({ ...CREDS, fetch: mockFetch(() => json({}, { status: 503 })).fetch });
    await rejectsWith(down.getToken(), 'UPSTREAM_ERROR');
  });
});

describe('OpenSky client', () => {
  function setup(handler: (url: string, init: RequestInit | undefined) => Response | Promise<Response>, creds = CREDS) {
    const clock = fakeClock();
    let issued = 0;
    const mock = mockFetch((url, init) => {
      if (url === OPENSKY_TOKEN_URL) return tokenResponse(`tok-${++issued}`);
      return handler(url, init);
    });
    const tokens = createTokenManager({ ...creds, fetch: mock.fetch, now: clock.now });
    const client = createOpenSkyClient({ tokens, fetch: mock.fetch, now: clock.now });
    const apiCalls = () => mock.calls.filter((c) => c.url !== OPENSKY_TOKEN_URL);
    const tokenCalls = () => mock.calls.filter((c) => c.url === OPENSKY_TOKEN_URL);
    return { client, clock, apiCalls, tokenCalls };
  }

  it('requests states with a bearer token and bounding box', async () => {
    const { client, apiCalls } = setup(() =>
      json({ time: 1_700_000_000, states: [stateRow()] }, { headers: { 'X-Rate-Limit-Remaining': '3987' } }),
    );
    const result = await client.getStates({ lamin: 45, lomin: 5, lamax: 48, lomax: 10 });

    assert.equal(result.aircraft.length, 1);
    assert.equal(result.time, 1_700_000_000);
    assert.equal(result.creditsRemaining, 3987);
    assert.equal(client.authMode, 'oauth');

    const call = apiCalls()[0];
    assert.ok(call);
    const url = new URL(call.url);
    assert.equal(`${url.origin}${url.pathname}`, `${OPENSKY_API_BASE}/states/all`);
    assert.equal(url.searchParams.get('lamin'), '45');
    assert.equal(url.searchParams.get('lomax'), '10');
    assert.equal(url.searchParams.get('extended'), '1');
    assert.equal((call.init?.headers as Record<string, string>).Authorization, 'Bearer tok-1');
  });

  it('sends no Authorization header in anonymous mode', async () => {
    const { client, apiCalls, tokenCalls } = setup(() => json({ time: 1, states: null }), {
      clientId: '',
      clientSecret: '',
    });
    const result = await client.getStates(null);
    assert.equal(result.aircraft.length, 0);
    assert.equal(client.authMode, 'anonymous');
    assert.equal(tokenCalls().length, 0);
    const call = apiCalls()[0];
    assert.ok(call);
    assert.equal((call.init?.headers as Record<string, string>).Authorization, undefined);
    assert.equal(new URL(call.url).searchParams.has('lamin'), false);
  });

  it('refreshes the token once after a 401 and retries', async () => {
    let attempts = 0;
    const { client, apiCalls, tokenCalls } = setup(() => {
      attempts += 1;
      return attempts === 1 ? json({}, { status: 401 }) : json({ time: 2, states: [] });
    });
    const result = await client.getStates(null);
    assert.equal(result.time, 2);
    assert.equal(apiCalls().length, 2);
    assert.equal(tokenCalls().length, 2);
    assert.equal((apiCalls()[1]?.init?.headers as Record<string, string>).Authorization, 'Bearer tok-2');
  });

  it('gives up with AUTH_FAILED when the refreshed token is rejected too', async () => {
    const { client, apiCalls } = setup(() => json({}, { status: 401 }));
    await rejectsWith(client.getStates(null), 'AUTH_FAILED');
    assert.equal(apiCalls().length, 2, 'exactly one retry');
  });

  it('honours 429 and stops calling until the retry delay has passed', async () => {
    let limited = true;
    const { client, clock, apiCalls } = setup(() =>
      limited
        ? json({}, { status: 429, headers: { 'X-Rate-Limit-Retry-After-Seconds': '120' } })
        : json({ time: 3, states: [] }),
    );

    const first = await rejectsWith(client.getStates(null), 'RATE_LIMITED');
    assert.equal(first.retryAfterSeconds, 120);
    assert.equal(client.getBucketState('states').creditsRemaining, 0);

    clock.advance(30_000);
    const second = await rejectsWith(client.getStates(null), 'RATE_LIMITED');
    assert.equal(second.retryAfterSeconds, 90);
    assert.equal(apiCalls().length, 1, 'no request was sent while blocked');

    limited = false;
    clock.advance(91_000);
    assert.equal((await client.getStates(null)).time, 3);
    assert.equal(client.getBucketState('states').blockedUntil, null);
  });

  it('keeps credit buckets independent', async () => {
    const { client } = setup((url) =>
      url.includes('/states/')
        ? json({}, { status: 429, headers: { 'X-Rate-Limit-Retry-After-Seconds': '60' } })
        : json({ icao24: '4b1814', path: [[10, 47, 8, 1000, 90, false]] }),
    );
    await rejectsWith(client.getStates(null), 'RATE_LIMITED');
    const track = await client.getTrack('4b1814');
    assert.equal(track?.path.length, 1);
  });

  it('treats 404 from flights and tracks as "nothing found"', async () => {
    const { client, apiCalls } = setup(() => new Response(null, { status: 404 }));
    assert.deepEqual(await client.getFlightsByAircraft('4b1814', 100.9, 200.2), []);
    assert.deepEqual(await client.getArrivals('EGLL', 100, 200), []);
    assert.deepEqual(await client.getDepartures('EGLL', 100, 200), []);
    assert.equal(await client.getTrack('4b1814'), null);

    const first = new URL(apiCalls()[0]?.url ?? '');
    assert.equal(first.pathname, '/api/flights/aircraft');
    assert.equal(first.searchParams.get('begin'), '100');
    assert.equal(first.searchParams.get('end'), '200');
    const trackUrl = new URL(apiCalls()[3]?.url ?? '');
    assert.equal(trackUrl.pathname, '/api/tracks/all');
    assert.equal(trackUrl.searchParams.get('time'), '0');
  });

  it('maps upstream failures to distinct codes', async () => {
    await rejectsWith(setup(() => json({}, { status: 503 })).client.getStates(null), 'UPSTREAM_ERROR');
    await rejectsWith(setup(() => json({}, { status: 400 })).client.getStates(null), 'BAD_REQUEST');
    await rejectsWith(setup(() => json({ time: 'x' })).client.getStates(null), 'UPSTREAM_ERROR');
    await rejectsWith(
      setup(() => new Response('<html>', { status: 200 })).client.getStates(null),
      'UPSTREAM_ERROR',
    );
    await rejectsWith(
      setup(() => {
        throw new TypeError('fetch failed');
      }).client.getStates(null),
      'NETWORK_ERROR',
    );
    await rejectsWith(
      setup(() => {
        throw new DOMException('timed out', 'TimeoutError');
      }).client.getStates(null),
      'UPSTREAM_TIMEOUT',
    );
  });

  it('explains that credentials are needed when anonymous access is refused', async () => {
    const { client } = setup(() => json({}, { status: 403 }), { clientId: '', clientSecret: '' });
    const error = await rejectsWith(client.getFlightsByAircraft('4b1814', 1, 2), 'AUTH_FAILED');
    assert.match(error.message, /OPENSKY_CLIENT_ID/);
  });
});
