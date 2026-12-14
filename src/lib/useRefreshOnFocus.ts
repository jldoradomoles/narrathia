import { useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { dataVersion } from './dataVersion';

/** How long data shown on a screen counts as fresh when coming back to it. */
export const MAX_AGE_MS = 60_000;

/**
 * Calls `refresh` when the screen comes back into focus (not on its first focus), but only if the
 * app changed data meanwhile (`markDataChanged`) or the last load is older than `MAX_AGE_MS`.
 */
export function useRefreshOnFocus(refresh: () => void) {
  const seen = useRef<{ version: number; at: number } | null>(null);
  const latest = useRef(refresh);
  latest.current = refresh;
  useFocusEffect(
    useCallback(() => {
      const now = { version: dataVersion(), at: Date.now() };
      const last = seen.current;
      if (!last) {
        seen.current = now;
        return;
      }
      if (now.version !== last.version || now.at - last.at > MAX_AGE_MS) {
        seen.current = now;
        latest.current();
      }
    }, []),
  );
}
