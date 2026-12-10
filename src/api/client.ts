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

/** GETs an API path as the signed-in user. `reload` repeats the request. */
export function useApiGet<T>(path: string): ApiResult<T> & { reload: () => void } {
  const { getToken } = useAuth();
  // Keep the latest getToken without re-running the request whenever its identity changes.
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [result, setResult] = useState<ApiResult<T>>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setResult({ state: 'loading' });
    (async () => {
      try {
        const token = await getTokenRef.current();
        const res = await fetch(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as T;
        if (!cancelled) setResult({ state: 'ready', data });
      } catch {
        if (!cancelled) setResult({ state: 'error' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [path, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...result, reload };
}
