import { useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';

/** Calls `refresh` each time the screen comes back into focus (not on its first focus). */
export function useRefreshOnFocus(refresh: () => void) {
  const first = useRef(true);
  const latest = useRef(refresh);
  latest.current = refresh;
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      latest.current();
    }, []),
  );
}
