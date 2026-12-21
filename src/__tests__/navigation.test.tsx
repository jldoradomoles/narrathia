import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

const TABS = ['inicio', 'biblioteca', 'retos', 'comunidad', 'perfil'];

jest.setTimeout(15000);

describe('Navigation', () => {
  describe('signed-in user without a profile', () => {
    const originalFetch = global.fetch;
    afterEach(() => {
      global.fetch = originalFetch;
    });

    const respond = (status: number) =>
      jest.fn(() => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve({}) })) as unknown as typeof fetch;

    it('sends the user to onboarding when the API has no profile for them', async () => {
      global.fetch = respond(404);
      await renderRouter('./app', { initialUrl: '/inicio' });
      expect(await screen.findByText('Tu perfil')).toBeTruthy();
      expect(screen).toHavePathname('/onboarding');
    });

    it('stays in the tabs when the profile exists', async () => {
      global.fetch = respond(200);
      await renderRouter('./app', { initialUrl: '/inicio' });
      expect(screen).toHavePathname('/inicio');
    });

    it('stays in the tabs when the profile check fails for another reason', async () => {
      global.fetch = respond(500);
      await renderRouter('./app', { initialUrl: '/inicio' });
      expect(screen).toHavePathname('/inicio');
    });
  });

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
    expect(inicio?.state?.routeNames).toEqual(['index', 'diario', 'glosario', 'descubrir', 'nuevo-libro', 'nueva-palabra']);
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
    await fireEvent.press(screen.getByText('Mi diario lector'));
    expect(screen).toHavePathname('/inicio/diario');
    expect(screen.getByText('Mi diario lector')).toBeTruthy();
  });

  it('opens the glossary from the Inicio grid', async () => {
    await renderRouter('./app', { initialUrl: '/inicio' });
    await fireEvent.press(screen.getByText('Glosario de Narrathia'));
    expect(screen).toHavePathname('/inicio/glosario');
    expect(screen.getByRole('button', { name: 'Añadir palabra' })).toBeTruthy();
  });

  it('opens Buscar y registrar from the Inicio grid', async () => {
    await renderRouter('./app', { initialUrl: '/inicio' });
    await fireEvent.press(screen.getByText('Buscar y registrar'));
    expect(screen).toHavePathname('/inicio/descubrir');
    expect(screen.getByRole('header', { name: 'Buscar y registrar' })).toBeTruthy();
  });
});
