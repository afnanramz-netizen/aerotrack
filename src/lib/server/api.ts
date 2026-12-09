import 'server-only';

import { httpStatusForCode, isOpenSkyError } from '../opensky/errors';
import type { ApiErrorBody, ApiErrorCode, ApiResponse } from '../types';

/**
 * Helpers that give every API route the same JSON envelope and headers.
 * They use the web-standard Response so route handlers stay framework-light
 * and easy to test.
 */

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

export function ok<T>(data: T): Response {
  const body: ApiResponse<T> = { ok: true, data };
  return Response.json(body, { status: 200, headers: NO_STORE });
}

export function fail(
  code: ApiErrorCode,
  message: string,
  extra: { retryAfterSeconds?: number | null; status?: number } = {},
): Response {
  const error: ApiErrorBody = { code, message };
  const headers: Record<string, string> = { ...NO_STORE };
  if (typeof extra.retryAfterSeconds === 'number' && extra.retryAfterSeconds > 0) {
    error.retryAfterSeconds = Math.ceil(extra.retryAfterSeconds);
    headers['Retry-After'] = String(error.retryAfterSeconds);
  }
  const body: ApiResponse<never> = { ok: false, error };
  return Response.json(body, { status: extra.status ?? httpStatusForCode(code), headers });
}

export function badRequest(message: string): Response {
  return fail('BAD_REQUEST', message);
}

export function notFound(message: string): Response {
  return fail('NOT_FOUND', message);
}

/**
 * Maps any thrown value to an error response. OpenSky errors carry
 * user-safe messages; anything else is logged and reported generically so
 * internal details never reach the browser.
 */
export function failFromError(error: unknown, context: string): Response {
  if (isOpenSkyError(error)) {
    return fail(error.code, error.message, { retryAfterSeconds: error.retryAfterSeconds });
  }
  console.error(`[aerotrack] ${context} failed`, error);
  return fail('INTERNAL', 'Something went wrong on the ARCTIC GLASS server.');
}
