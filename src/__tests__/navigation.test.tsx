import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

const TABS = ['inicio', 'biblioteca', 'retos', 'comunidad', 'perfil'];

jest.setTimeout(15000);

describe('Navigation', () => {
  it('opens Inicio from the root route', async () => {
    await renderRouter('./app', { initialUrl: '/' });
    expect(screen).toHavePathname('/inicio');
  });

  it('has exactly the five chosen tabs, each with its own navigator', async () => {
    await renderRouter('./app', { initialUrl: '/inicio/diario' });
    type Nav = { type?: string; routeNames?: string[]; routes?: { name: string; state?: Nav }[] };
    const find = (nav: Nav | undefined): Nav | undefined => {
      if (!nav) return undefined;
      if (nav.type === 'tab') return nav;
      for (const r of nav.routes ?? []) {
        const hit = find(r.state);
        if (hit) return hit;
      }
      return undefined;
    };
    const tabs = find((screen as unknown as { getRouterState(): Nav }).getRouterState());
    expect(tabs?.routeNames).toEqual(TABS);
    const inicio = tabs?.routes?.find((r) => r.name === 'inicio');
    expect(inicio?.state?.routeNames).toEqual(['index', 'diario', 'descubrir']);
    expect(inicio?.state?.routes?.map((r) => r.name)).toEqual(['index', 'diario']);
  });

  it('shows the five tabs in the bottom bar', async () => {
    await renderRouter('./app', { initialUrl: '/inicio' });
    for (const label of ['Inicio', 'Retos', 'Comunidad', 'Perfil']) {
      expect(screen.getByRole('tab', { name: label })).toBeTruthy();
    }
    expect(screen.getByRole('tab', { name: 'Mi biblioteca' })).toBeTruthy();
  });

  it('switches tab when a tab is pressed', async () => {
    await renderRouter('./app', { initialUrl: '/inicio' });
    await fireEvent.press(screen.getByRole('tab', { name: 'Perfil' }));
    expect(screen).toHavePathname('/perfil');
  });

  it('opens the reading diary from the Inicio grid', async () => {
    await renderRouter('./app', { initialUrl: '/inicio' });
    await fireEvent.press(screen.getByText('Diario lector'));
    expect(screen).toHavePathname('/inicio/diario');
    expect(screen.getByText('Mi diario lector')).toBeTruthy();
  });

  it('opens Descubrir from the Inicio grid', async () => {
    await renderRouter('./app', { initialUrl: '/inicio' });
    await fireEvent.press(screen.getByText('Descubrir'));
    expect(screen).toHavePathname('/inicio/descubrir');
  });

  it('opens a book detail from a diary entry', async () => {
    await renderRouter('./app', { initialUrl: '/inicio/diario' });
    await fireEvent.press(screen.getByText('La sombra del viento'));
    expect(screen).toHavePathname('/biblioteca/la-sombra-del-viento');
  });
});
