# ARCTIC GLASS

Live flight tracking on data from the OpenSky Network: an interactive world map with
aircraft markers, a flight panel with flight-deck style instruments, traffic statistics,
airport pages, accounts and saved flights.

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Mapbox GL JS v3
and Supabase.

## Quick start

You need Node.js 22 or newer.

```bash
npm install
cp .env.example .env.local   # then fill it in, see "Configuration"
npm run dev                  # http://localhost:3000
```

ARCTIC GLASS starts with an empty `.env.local` too. Each missing integration degrades on its own:

| Missing | What happens |
| --- | --- |
| OpenSky API client | Data is requested anonymously, with a much smaller daily credit allowance. |
| Mapbox token | The map is replaced by the list view and a setup notice. |
| Supabase | Accounts, saved flights and synced settings are unavailable. Everything else works. |

## Configuration

All settings live in `.env.local` (git-ignored). `.env.example` documents each one.

### 1. OpenSky Network (server only)

1. Create an account at opensky-network.org and open your account page.
2. Create an **API client** and copy its client id and client secret.
3. Set `OPENSKY_CLIENT_ID` and `OPENSKY_CLIENT_SECRET`.

OpenSky no longer accepts username and password. ARCTIC GLASS uses the OAuth2 client-credentials
flow: the server exchanges the client id and secret for a bearer token (valid 30 minutes),
caches it, refreshes it before expiry, and retries once if OpenSky answers 401.

These two variables have no `NEXT_PUBLIC_` prefix on purpose, and they are read in exactly one
file (`src/lib/server/opensky.ts`, guarded by `server-only`). The browser only ever calls
ARCTIC GLASS's own `/api/*` routes.

**Terms of use.** OpenSky offers its live API for research and non-commercial purposes. To run
ARCTIC GLASS as a commercial product you need to contact OpenSky for a commercial data licence,
or point the data layer at another provider.

### 2. Mapbox (public token)

1. Create a Mapbox account and copy your default public token (it starts with `pk.`).
2. Set `NEXT_PUBLIC_MAPBOX_TOKEN`.
3. In the Mapbox dashboard, restrict the token to your site's URLs before you deploy.

A `pk.` token is designed to be used in the browser. Never put a secret `sk.` token here.

### 3. Supabase (accounts, saved flights, preferences)

1. Create a Supabase project.
2. Open the SQL editor and run `supabase/migrations/0001_aerotrack_init.sql`. It creates the
   `saved_flights` and `user_preferences` tables with row-level security, so each user can
   only read and write their own rows.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   (Project settings, API keys). The legacy `anon` key also works, as
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. In Authentication, URL configuration: set the site URL (for local work,
   `http://localhost:3000`) and add `http://localhost:3000/auth/callback` to the redirect URLs.
   Add your production URLs the same way when you deploy.

The secret / `service_role` key is not used anywhere in ARCTIC GLASS. Do not add it.

Optional: if you prefer token-hash confirmation links, change the "Confirm signup" email
template link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`. The
`/auth/confirm` route already handles it.

### 4. Airport database (optional but recommended)

The repository ships a seed list of 97 major airports so airport search works out of the box.
Its coordinates are approximate reference points. For the full, authoritative data set run:

```bash
npm run airports:build
```

This downloads the public-domain OurAirports database and writes every large airport, plus
medium airports with scheduled service, to `src/data/airports.json`.

## Features

- **Live map**: aircraft markers rotated to their track and coloured by altitude band, callsign
  labels when zoomed in, hover details, globe or flat projection, major airports.
- **Flight panel**: heading rose, speed and altitude tapes and vertical speed drawn from the
  aircraft's reported state; full state details; flown track with altitude profile; recent
  flights with estimated airports.
- **Search** (Ctrl/Cmd+K or `/`): flights by callsign, ICAO 24-bit address or country across the
  whole network; airports by name, city, IATA or ICAO code.
- **Statistics**: aircraft tracked, airborne and on the ground, altitude and speed
  distributions, countries of registration, position sources, categories, session trend. Every
  chart has a table view.
- **Airports**: aircraft near an airport right now; arrivals and departures for the latest
  complete UTC day.
- **Accounts**: email sign-up and sign-in, saved flights with notes, preferences synced to the
  account.
- **List view**: the traffic as a sortable, filterable table. It is the keyboard and screen
  reader friendly alternative to the map.
- **Responsive**: navigation rail and side panel on desktop; tab bar and bottom sheet on phones.

## How the data layer works

```
Browser ──> /api/flights, /api/flights/search, /api/flights/:id/track ...   (Next.js route handlers)
                 │
                 ▼
        TrafficService (src/lib/opensky/service.ts)
          • shared cache, one upstream call per area per TTL
          • viewport answered from a fresh global snapshot when possible
          • per-minute budget on upstream calls
          • last good snapshot served as "stale" when OpenSky fails
                 │
                 ▼
        OpenSkyClient (src/lib/opensky/client.ts) ──> opensky-network.org
          • OAuth2 bearer token, 401 refresh-and-retry
          • 429 handling per credit bucket, timeouts, typed errors
```

### Spending OpenSky credits carefully

OpenSky meters the API in credits, and a state query costs more the larger the area. ARCTIC GLASS:

- asks only for the area on screen once you zoom in, snapped to a grid so nearby viewports
  share one cache entry;
- shares every upstream answer between all visitors for `OPENSKY_CACHE_TTL_SECONDS`
  (default 15 s with credentials, 30 s anonymous);
- pauses polling while the browser tab is hidden;
- stops calling a credit bucket that answered 429 until OpenSky's retry delay has passed;
- caps upstream state requests per minute (`OPENSKY_MAX_REQUESTS_PER_MINUTE`, default 20), so
  heavy use of your public API routes cannot drain the allowance;
- loads flight history and airport schedules only on request, and caches them for three hours.

The remaining credits are shown in the status popover in the top bar.

### Data honesty

Every piece of traffic on screen is in exactly one of these states, shown in the top bar:

| State | Meaning |
| --- | --- |
| **Live** | The latest answer from OpenSky. |
| **Stale** | OpenSky failed; the last good answer is shown with its time, under a banner. |
| **No data** | Nothing could be loaded. The error is explained, with retry. |
| **Simulated** | Demo mode. Generated aircraft, under a permanent amber banner. |

Simulated traffic is never mixed with live data and is only shown after someone turns it on
(from the error card or Settings). Simulated aircraft use amber markers, `SIM` callsigns, the
country "Simulated", and ids that cannot collide with a real ICAO address, and they cannot be
saved.

Values OpenSky does not report are shown as a dash, never filled in.

One estimate is on by default and labelled in the legend and settings: with **Smooth motion**,
markers move between updates along each aircraft's last reported speed and track. Turn it off
to see only reported positions.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server. |
| `npm run build` / `npm start` | Production build and server. |
| `npm test` | Unit tests for the data layer (Node's test runner via `tsx`). |
| `npm run typecheck` | `tsc --noEmit`. |
| `npm run lint` | ESLint. |
| `npm run airports:build` | Rebuild the airport index from OurAirports. |

## Project structure

```
src/
  app/
    (app)/            pages inside the app shell: map, dashboard, airports, saved, settings
    (auth)/           sign-in and sign-up
    api/              route handlers (the only code that talks to OpenSky)
    auth/             Supabase confirmation callbacks
  components/
    map/              Mapbox map, toolbar, legend, list view
    flight/           flight panel, instruments, favourite button
    dashboard/        statistics page and chart primitives
    airports/ saved/ settings/ auth/ search/ shell/ ui/ providers/
  lib/
    opensky/          token manager, client, parsers, credit pricing, traffic service
    supabase/         browser/server clients, session proxy, data access
    server/           server-only wiring (env access lives here)
    *.ts              geo maths, units, statistics, search, simulation, preferences
  proxy.ts            Next.js 16 proxy: refreshes the session, guards /saved
supabase/migrations/  database schema and row-level security policies
tests/                unit tests
scripts/              airport index builder
```

## Security notes

- OpenSky credentials are server-side only; the browser never sees them or the bearer token.
- API routes validate every parameter (bounding boxes, ICAO addresses, airport codes, query
  length) and return a uniform `{ ok, data | error }` envelope without upstream internals.
- Database access is constrained by row-level security, not by client code.
- Post-login redirects accept same-site paths only.
- Network-supplied text (callsigns) is always inserted as text, never as HTML.
- `next.config.ts` sets `nosniff`, `Referrer-Policy`, `X-Frame-Options` and a
  `Permissions-Policy`. Add a Content-Security-Policy that fits your hosting before launch.

## What was verified before delivery

This project was written in an environment without access to the npm registry, so
`npm install`, `next build` and calls to the real OpenSky, Mapbox and Supabase services could
not be run there. What was run:

- **96 unit tests** covering parsing of OpenSky responses, OAuth token caching and refresh,
  client error handling (401 retry, 429 back-off, timeouts), caching and the request budget,
  credit pricing and viewport snapping, geo maths, units, statistics, search, simulation,
  validation and the airport index. Run them with `npm test`.
- **The real API route handlers**, end to end against a local fake of OpenSky's HTTP API.
- **13 browser scenarios** in headless Chromium at desktop and phone sizes, running the real
  React components: map and panel, search, list view, statistics, airports, settings,
  sign-in, saving flights, notes, preference sync, stale data, outage with simulated traffic,
  rate limiting, and the unconfigured state. In that harness Next.js routing, Mapbox GL and
  the Supabase client were replaced by small stand-ins, and Tailwind was compiled with the
  real Tailwind v4 compiler.
- A full TypeScript check of the project against stand-in type definitions.

What that leaves for the first run on your machine: the dependency versions in
`package.json` resolving, the production build's type check against the real Next.js, Mapbox
and Supabase types, the real map rendering, and the live services. Run `npm run dev` first
(the dev server does not stop on type errors), then `npm run typecheck`.

## Data sources and attribution

- Aircraft data: The OpenSky Network, https://opensky-network.org
- Map: Mapbox and OpenStreetMap contributors (attribution is shown on the map)
- Airports: OurAirports (public domain) when built with `npm run airports:build`
- Typeface: B612, designed for aircraft cockpit displays (SIL Open Font License)
