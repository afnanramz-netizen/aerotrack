import type { ApiErrorCode, ApiResponse } from './types';

/** Browser-side helper for calling ARCTIC GLASS's own /api routes. */

export type ClientErrorCode = ApiErrorCode | 'OFFLINE' | 'INVALID_RESPONSE';

export interface ApiFailure {
  code: ClientErrorCode;
  message: string;
  /** Seconds to wait before trying again, when the server said so. */
  retryAfterSeconds: number | null;
}

export class ApiClientError extends Error implements ApiFailure {
  readonly code: ClientErrorCode;
  readonly retryAfterSeconds: number | null;

  constructor(failure: ApiFailure) {
    super(failure.message);
    this.name = 'ApiClientError';
    this.code = failure.code;
    this.retryAfterSeconds = failure.retryAfterSeconds;
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

export function toFailure(error: unknown): ApiFailure {
  if (error instanceof ApiClientError) {
    return { code: error.code, message: error.message, retryAfterSeconds: error.retryAfterSeconds };
  }
  return { code: 'INTERNAL', message: 'Something went wrong.', retryAfterSeconds: null };
}

/**
 * GETs an API route and unwraps the `{ ok, data | error }` envelope.
 * Throws ApiClientError for every failure except an aborted request, which
 * rethrows the AbortError so callers can ignore it.
 */
export async function fetchApi<T>(url: string, signal?: AbortSignal, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      cache: 'no-store',
      ...init,
      signal,
      headers: { Accept: 'application/json', ...init.headers },
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiClientError({
      code: 'OFFLINE',
      message: 'Could not reach the ARCTIC GLASS server. Check your connection.',
      retryAfterSeconds: null,
    });
  }

  let body: ApiResponse<T> | null = null;
  try {
    body = (await response.json()) as ApiResponse<T>;
  } catch (error) {
    if (isAbortError(error)) throw error;
  }

  if (body === null || typeof body !== 'object' || typeof body.ok !== 'boolean') {
    throw new ApiClientError({
      code: 'INVALID_RESPONSE',
      message: `The server sent an unexpected answer (HTTP ${response.status}).`,
      retryAfterSeconds: null,
    });
  }

  if (!body.ok) {
    throw new ApiClientError({
      code: body.error.code,
      message: body.error.message,
      retryAfterSeconds: body.error.retryAfterSeconds ?? null,
    });
  }

  return body.data;
}
