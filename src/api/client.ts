import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/expo';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';

export type ApiResult<T> =
  | { state: 'loading' }
  | { state: 'error'; /** HTTP status of the answer, or 0 when the request failed. */ status: number }
  | { state: 'ready'; data: T };

/**
 * Sends a signed-in user with no profile in the API (GET /api/users/me → 404) to onboarding.
 * Any other outcome, including network errors, leaves them where they are.
 */
export function useOnboardingRedirect(enabled: boolean, onMissingProfile: () => void) {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const onMissingRef = useRef(onMissingProfile);
  onMissingRef.current = onMissingProfile;

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getTokenRef.current();
        const res = await fetch(`${API_URL}/api/users/me`, { headers: { Authorization: `Bearer ${token}` } });
        if (!cancelled && res.status === 404) onMissingRef.current();
      } catch {
        // Offline or API down: keep the user in the app.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled]);
}

/** An API answer outside 2xx (or a network failure, with status 0). */
export class ApiError extends Error {
  /** `status`: HTTP status, 0 when the request failed. `code`: the API's `error` text, read on 403 answers. */
  constructor(
    readonly status: number,
    readonly code?: string,
  ) {
    super(`HTTP ${status}`);
    this.name = 'ApiError';
  }
}

/** What a banned reader (read-only mode) sees when the API refuses to publish what they wrote. */
export const BANNED_MESSAGE = 'Tu cuenta está en modo solo lectura';

/** True when the API refused the request because the user is banned (403 { error: 'banned' }). */
export function isBanned(e: unknown): boolean {
  return e instanceof ApiError && e.status === 403 && e.code === 'banned';
}

/** Sends a request as the signed-in user. Throws ApiError when it fails or answers outside 2xx. */
async function apiSend(method: string, path: string, token: string | null, body?: unknown): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers:
        body === undefined
          ? { Authorization: `Bearer ${token}` }
          : { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0);
  }
  if (!res.ok) {
    let code: string | undefined;
    if (res.status === 403) {
      try {
        const body = (await res.json()) as { error?: unknown };
        if (typeof body?.error === 'string') code = body.error;
      } catch {
        // No JSON body: a plain 403.
      }
    }
    throw new ApiError(res.status, code);
  }
  return res;
}

/** GETs an API path once (outside a screen's data hooks) and returns the JSON answer. Throws ApiError on failure. */
export async function apiGet<T>(path: string, token: string | null): Promise<T> {
  return (await (await apiSend('GET', path, token)).json()) as T;
}

/** PATCHes an API path with a JSON body and returns the JSON answer. Throws ApiError on failure. */
export async function apiPatch<T>(path: string, body: unknown, token: string | null): Promise<T> {
  return (await (await apiSend('PATCH', path, token, body)).json()) as T;
}

/** POSTs a JSON body to an API path and returns the JSON answer. Throws ApiError on failure. */
export async function apiPost<T>(path: string, body: unknown, token: string | null): Promise<T> {
  return (await (await apiSend('POST', path, token, body)).json()) as T;
}

/** PUTs a JSON body to an API path and returns the JSON answer. Throws ApiError on failure. */
export async function apiPut<T>(path: string, body: unknown, token: string | null): Promise<T> {
  return (await (await apiSend('PUT', path, token, body)).json()) as T;
}

/** DELETEs an API resource. Throws ApiError on failure. */
export async function apiDelete(path: string, token: string | null): Promise<void> {
  await apiSend('DELETE', path, token);
}

/** DELETEs an API resource that answers JSON. Throws ApiError on failure. */
export async function apiDeleteJson<T>(path: string, token: string | null): Promise<T> {
  return (await (await apiSend('DELETE', path, token)).json()) as T;
}

/**
 * Loads data as the signed-in user with `load`, again whenever `key` changes.
 * `reload` repeats it from the loading state; `refresh` repeats it while keeping
 * the current data on screen (a failed refresh leaves the data as it was).
 */
export function useApiLoad<T>(
  key: string,
  load: (token: string | null) => Promise<T>,
): ApiResult<T> & { reload: () => void; refresh: () => void } {
  const { getToken } = useAuth();
  // Keep the latest getToken and load without re-running the request whenever their identity changes.
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const loadRef = useRef(load);
  loadRef.current = load;
  const [result, setResult] = useState<ApiResult<T>>({ state: 'loading' });
  const [attempt, setAttempt] = useState({ n: 0, silent: false });

  useEffect(() => {
    let cancelled = false;
    if (!attempt.silent) setResult({ state: 'loading' });
    (async () => {
      try {
        const data = await loadRef.current(await getTokenRef.current());
        if (!cancelled) setResult({ state: 'ready', data });
      } catch (e) {
        const status = e instanceof ApiError ? e.status : 0;
        if (!cancelled) setResult((prev) => (attempt.silent && prev.state === 'ready' ? prev : { state: 'error', status }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, attempt]);

  const reload = useCallback(() => setAttempt((a) => ({ n: a.n + 1, silent: false })), []);
  const refresh = useCallback(() => setAttempt((a) => ({ n: a.n + 1, silent: true })), []);
  return { ...result, reload, refresh };
}

/** GETs an API path as the signed-in user; see `useApiLoad` for `reload` and `refresh`. */
export function useApiGet<T>(path: string): ApiResult<T> & { reload: () => void; refresh: () => void } {
  return useApiLoad<T>(path, (token) => apiGet<T>(path, token));
}
