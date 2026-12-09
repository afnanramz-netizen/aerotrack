/**
 * Small in-memory building blocks for the server data layer:
 *
 * - TtlCache: one upstream answer is shared by every visitor for a short
 *   time, concurrent requests for the same key share one upstream call, and
 *   the last good answer can be served (flagged as stale) when upstream fails.
 * - RequestBudget: a hard ceiling on upstream calls per minute, so a burst
 *   of visitors (or abuse of our public API routes) cannot drain the
 *   OpenSky credit allowance.
 *
 * State lives in process memory. On serverless hosts each instance keeps its
 * own copy, which is fine for this purpose: it only makes caching less
 * effective, never incorrect.
 */

export interface CacheOptions {
  /** How long an entry is served without asking upstream again. */
  ttlMs: number;
  /** How long after storage an entry may still be served if upstream fails. */
  staleIfErrorMs?: number;
  /** After a failure, wait this long before calling the loader again. */
  failureCooldownMs?: number;
}

export interface CacheResult<T> {
  value: T;
  /** Epoch ms when the value was loaded from upstream. */
  storedAt: number;
  /** True when no upstream call was made for this request. */
  fromCache: boolean;
  /** True when upstream failed and this is the last good value. */
  stale: boolean;
  /** The failure that caused a stale answer, if any. */
  error: unknown;
}

interface Entry<T> {
  value: T;
  storedAt: number;
}

interface Failure {
  at: number;
  error: unknown;
}

export class TtlCache<T> {
  private readonly entries = new Map<string, Entry<T>>();
  private readonly inflight = new Map<string, Promise<T>>();
  private readonly failures = new Map<string, Failure>();
  private readonly now: () => number;
  private readonly maxEntries: number;

  constructor(options: { now?: () => number; maxEntries?: number } = {}) {
    this.now = options.now ?? Date.now;
    this.maxEntries = options.maxEntries ?? 200;
  }

  peek(key: string): Entry<T> | undefined {
    return this.entries.get(key);
  }

  async get(key: string, options: CacheOptions, loader: () => Promise<T>): Promise<CacheResult<T>> {
    const { ttlMs, staleIfErrorMs = 0, failureCooldownMs = 5_000 } = options;
    const existing = this.entries.get(key);
    const startedAt = this.now();

    if (existing !== undefined && startedAt - existing.storedAt < ttlMs) {
      return { value: existing.value, storedAt: existing.storedAt, fromCache: true, stale: false, error: null };
    }

    const lastFailure = this.failures.get(key);
    if (lastFailure !== undefined && startedAt - lastFailure.at < failureCooldownMs) {
      return this.settleFailure(existing, lastFailure.error, staleIfErrorMs);
    }

    let pending = this.inflight.get(key);
    const joined = pending !== undefined;
    if (pending === undefined) {
      pending = loader().finally(() => {
        this.inflight.delete(key);
      });
      this.inflight.set(key, pending);
    }

    try {
      const value = await pending;
      if (!joined) {
        this.failures.delete(key);
        this.store(key, value);
      }
      const stored = this.entries.get(key);
      return {
        value,
        storedAt: stored?.storedAt ?? this.now(),
        fromCache: joined,
        stale: false,
        error: null,
      };
    } catch (error) {
      if (!joined) this.failures.set(key, { at: this.now(), error });
      return this.settleFailure(this.entries.get(key), error, staleIfErrorMs);
    }
  }

  private settleFailure(
    existing: Entry<T> | undefined,
    error: unknown,
    staleIfErrorMs: number,
  ): CacheResult<T> {
    if (existing !== undefined && this.now() - existing.storedAt < staleIfErrorMs) {
      return { value: existing.value, storedAt: existing.storedAt, fromCache: true, stale: true, error };
    }
    throw error;
  }

  private store(key: string, value: T): void {
    this.entries.delete(key);
    this.entries.set(key, { value, storedAt: this.now() });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();
      if (oldest.done) break;
      this.entries.delete(oldest.value);
    }
  }
}

/** Sliding one-minute window limiter. */
export class RequestBudget {
  private readonly stamps: number[] = [];
  private readonly now: () => number;

  constructor(
    private readonly maxPerMinute: number,
    options: { now?: () => number } = {},
  ) {
    this.now = options.now ?? Date.now;
  }

  private prune(): void {
    const cutoff = this.now() - 60_000;
    while (this.stamps.length > 0 && (this.stamps[0] ?? 0) <= cutoff) this.stamps.shift();
  }

  /** Records a request and returns true, or returns false when over budget. */
  tryAcquire(): boolean {
    this.prune();
    if (this.stamps.length >= this.maxPerMinute) return false;
    this.stamps.push(this.now());
    return true;
  }

  /** Seconds until the next request would be allowed (0 if allowed now). */
  secondsUntilAvailable(): number {
    this.prune();
    if (this.stamps.length < this.maxPerMinute) return 0;
    const oldest = this.stamps[0] ?? this.now();
    return Math.max(1, Math.ceil((oldest + 60_000 - this.now()) / 1000));
  }
}
