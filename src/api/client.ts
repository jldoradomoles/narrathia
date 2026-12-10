import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/expo';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';

export type ApiResult<T> =
  | { state: 'loading' }
  | { state: 'error' }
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
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
    this.name = 'ApiError';
  }
}

/** PATCHes an API path with a JSON body and returns the JSON answer. Throws ApiError on failure. */
export async function apiPatch<T>(path: string, body: unknown, token: string | null): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0);
  }
  if (!res.ok) throw new ApiError(res.status);
  return (await res.json()) as T;
}

/**
 * GETs an API path as the signed-in user.
 * `reload` repeats the request from the loading state; `refresh` repeats it while keeping
 * the current data on screen (a failed refresh leaves the data as it was).
 */
export function useApiGet<T>(path: string): ApiResult<T> & { reload: () => void; refresh: () => void } {
  const { getToken } = useAuth();
  // Keep the latest getToken without re-running the request whenever its identity changes.
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [result, setResult] = useState<ApiResult<T>>({ state: 'loading' });
  const [attempt, setAttempt] = useState({ n: 0, silent: false });

  useEffect(() => {
    let cancelled = false;
    if (!attempt.silent) setResult({ state: 'loading' });
    (async () => {
      try {
        const token = await getTokenRef.current();
        const res = await fetch(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as T;
        if (!cancelled) setResult({ state: 'ready', data });
      } catch {
        if (!cancelled) setResult((prev) => (attempt.silent && prev.state === 'ready' ? prev : { state: 'error' }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [path, attempt]);

  const reload = useCallback(() => setAttempt((a) => ({ n: a.n + 1, silent: false })), []);
  const refresh = useCallback(() => setAttempt((a) => ({ n: a.n + 1, silent: true })), []);
  return { ...result, reload, refresh };
}
