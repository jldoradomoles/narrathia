import { renderRouter, screen } from 'expo-router/testing-library';

describe('Navigation', () => {
  it('opens the Biblioteca tab from the root route', async () => {
    await renderRouter('./app', { initialUrl: '/' });
    expect(screen).toHavePathname('/biblioteca');
  });

  it('gives each tab its own navigator for nested routes', async () => {
    await renderRouter('./app', { initialUrl: '/biblioteca' });
    const router = screen as unknown as { getRouterState(): unknown };
    const state = JSON.stringify(router.getRouterState());
    for (const section of ['biblioteca', 'diario', 'descubrir', 'comunidad', 'perfil']) {
      expect(state).toContain(`"${section}"`);
      expect(state).not.toContain(`"${section}/index"`);
    }
  });
});
