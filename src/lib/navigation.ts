import { useCallback } from 'react';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';

/** A tab of app/(tabs), by its route name. */
export type TabName = 'inicio' | 'biblioteca' | 'retos' | 'comunidad' | 'perfil';

/**
 * Opens a book's page, which lives in the Biblioteca tab, from a screen of another tab. `fromTab` is that tab:
 * «Volver» goes back to it (see useGoBack) instead of to whatever the Biblioteca stack held underneath.
 */
export function openBook(id: string, fromTab: Exclude<TabName, 'biblioteca'>) {
  router.push({ pathname: '/biblioteca/[id]', params: { id, fromTab } });
}

/**
 * What «Volver» does on the current screen.
 *
 * A screen opened from another tab (with a `fromTab` param, as openBook does) is taken out of its tab's stack
 * and the app goes back to `fromTab` as it was. Otherwise it is the stack's usual back. A plain back is not
 * enough there: the screen would stay in its tab's stack, so the next one opened from elsewhere would pile on
 * top of it and going back from that one would show this one again (or the tab's first screen).
 */
export function useGoBack() {
  const { fromTab } = useLocalSearchParams<{ fromTab?: string }>();
  const navigation = useNavigation();

  return useCallback(() => {
    if (!fromTab) {
      if (router.canGoBack()) router.back();
      else router.navigate('/inicio');
      return;
    }
    const stack = navigation.getState();
    navigation.getParent()?.navigate(fromTab);
    if (!stack) return;
    if (stack.routes.length > 1) {
      navigation.dispatch({ type: 'POP', payload: { count: 1 }, target: stack.key });
    } else {
      // Alone in its stack: leave the tab on its first screen rather than on this one. The reset takes the whole
      // state (this router ignores partial ones); the new route gets its key from the router.
      navigation.dispatch({
        type: 'RESET',
        payload: { ...stack, index: 0, routes: [{ name: 'index' }] },
        target: stack.key,
      });
    }
  }, [fromTab, navigation]);
}
