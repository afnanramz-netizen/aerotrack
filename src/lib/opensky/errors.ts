import type { ApiErrorCode } from '../types';

export type OpenSkyErrorCode = Extract<
  ApiErrorCode,
  | 'RATE_LIMITED'
  | 'AUTH_FAILED'
  | 'UPSTREAM_ERROR'
  | 'UPSTREAM_TIMEOUT'
  | 'NETWORK_ERROR'
  | 'BAD_REQUEST'
  | 'BUDGET_EXCEEDED'
>;

/** Error raised by the OpenSky client. `message` is safe to show to users. */
export class OpenSkyError extends Error {
  readonly code: OpenSkyErrorCode;
  /** HTTP status OpenSky answered with, when there was an answer. */
  readonly status: number | null;
  readonly retryAfterSeconds: number | null;

  constructor(
    code: OpenSkyErrorCode,
    message: string,
    options: { status?: number | null; retryAfterSeconds?: number | null; cause?: unknown } = {},
  ) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'OpenSkyError';
    this.code = code;
    this.status = options.status ?? null;
    this.retryAfterSeconds = options.retryAfterSeconds ?? null;
  }
}

export function isOpenSkyError(value: unknown): value is OpenSkyError {
  return value instanceof OpenSkyError;
}

/** HTTP status our own API should answer with for a given failure. */
export function httpStatusForCode(code: ApiErrorCode): number {
  switch (code) {
    case 'BAD_REQUEST':
      return 400;
    case 'NOT_FOUND':
      return 404;
    case 'RATE_LIMITED':
    case 'BUDGET_EXCEEDED':
      return 429;
    case 'UPSTREAM_TIMEOUT':
      return 504;
    case 'AUTH_FAILED':
    case 'UPSTREAM_ERROR':
    case 'NETWORK_ERROR':
      return 502;
    case 'INTERNAL':
    default:
      return 500;
  }
}
