import { useCallback, useEffect, useState } from 'react';

type Attempt = { id?: string | null; reset: () => Promise<unknown> };

/**
 * Runs an action on a Clerk sign-in/sign-up attempt with no earlier attempt in it.
 *
 * Clerk's `signIn.sso()` silently does nothing (no request, no redirect, no error)
 * when the client still holds a sign-in from an earlier attempt, such as a failed
 * email and password one. So a leftover attempt is reset first. `reset()` replaces
 * the resource, and the hook only hands out the new one on the next render, so the
 * action is queued until then.
 */
export function useFreshAttempt<A extends Attempt>(attempt: A) {
  const [queued, setQueued] = useState<((fresh: A) => unknown) | null>(null);

  useEffect(() => {
    if (queued && !attempt.id) {
      setQueued(null);
      queued(attempt);
    }
  }, [queued, attempt]);

  return useCallback(
    async (action: (fresh: A) => unknown) => {
      if (!attempt.id) {
        await action(attempt);
        return;
      }
      await attempt.reset();
      setQueued(() => action);
    },
    [attempt],
  );
}
