import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Colors } from '@/theme';

jest.setTimeout(15000);

async function open(path: string) {
  await renderRouter('./app', { initialUrl: path });
}

describe('Screens', () => {
  it('Inicio shows the six areas and Buscar y registrar', async () => {
    await open('/inicio');
    for (const label of [
      'Retos de lectura',
      'Clubes de lectura',
      'Comunidad lectora',
      'Mi diario lector',
      'Glosario de Narrathia',
      'Buscar y registrar',
    ]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    expect(screen.queryByText('Mis logros')).toBeNull();
  });

  it('Inicio draws the profile and bell icons in blue, with a blue border', async () => {
    expect(Colors.blue).toBe('#3F6390');
    await open('/inicio');
    for (const name of ['Perfil', 'Notificaciones']) {
      const button = screen.getByRole('button', { name });
      expect(JSON.stringify(button.toJSON())).toContain(`"stroke":"${Colors.blue}"`);
      expect(button).toHaveStyle({ borderWidth: 1.5, borderColor: Colors.blue });
    }
  });

  it('Inicio labels its areas in a large text', async () => {
    await open('/inicio');
    for (const label of ['Retos de lectura', 'Buscar y registrar']) {
      expect(screen.getByText(label)).toHaveStyle({ fontSize: 15 });
    }
  });

  it('Inicio draws each area with its picture', async () => {
    await open('/inicio');
    for (const key of ['biblioteca', 'retos', 'club', 'comunidad', 'diario', 'glosario', 'descubrir']) {
      const icon = screen.getByTestId(`home-icon-${key}`, { includeHiddenElements: true });
      expect(JSON.stringify(icon.toJSON())).toContain('ExpoImage');
    }
  });

  it('Mi biblioteca shows its filters', async () => {
    await open('/biblioteca');
    for (const label of ['Géneros', 'Deseos lectores', 'En lectura', 'Leídos']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it('book detail shows rating, progress and actions', async () => {
    await open('/biblioteca/la-sombra-del-viento');
    expect(screen.getByText('Ficha del libro')).toBeTruthy();
    expect(screen.getByText('Carlos Ruiz Zafón')).toBeTruthy();
    expect(screen.getByText('4,0')).toBeTruthy();
    expect(screen.getByText('(1.248 valoraciones)')).toBeTruthy();
    expect(screen.getByText('544 páginas')).toBeTruthy();
    expect(screen.getByText('62%')).toBeTruthy();
    expect(screen.getByText('Página 335 de 544')).toBeTruthy();
    expect(screen.getByText('Registrar mi lectura')).toBeTruthy();
    expect(screen.getByText('Quiero leerlo')).toBeTruthy();
  });

  it('Mi diario opens with its title', async () => {
    await open('/inicio/diario');
    expect(screen.getByText('Mi diario lector')).toBeTruthy();
  });

  describe('Mi perfil', () => {
    const originalFetch = global.fetch;
    afterEach(() => {
      global.fetch = originalFetch;
    });

    const ME = {
      id: 'u-1',
      username: 'martalee',
      displayName: 'Marta Ruiz',
      bio: 'Leo de noche y en el tren',
      avatarUrl: null,
      level: { id: 3, slug: 'mente-curiosa', name: 'Mente curiosa', minBooks: 15, nextMinBooks: 30 },
      stats: { booksRead: 25, toRead: 7 },
      favoriteGenres: [
        { slug: 'fantasia', name: 'Fantasía' },
        { slug: 'misterio', name: 'Misterio' },
        { slug: 'poesia', name: 'Poesía' },
        { slug: 'terror', name: 'Terror' },
      ],
    };
    const challenge = (extra: Record<string, unknown>) => ({
      id: 'c-1', title: 'Mundo manga', description: 'Lee un manga.', type: 'genre_books', isMonthly: true, art: 'books',
      reward: 2, tier: 'bronce', target: 3, progress: 1, manual: false, status: 'active', genreNames: null,
      ...extra,
    });
    const BOARD = {
      items: [challenge({}), challenge({ id: 'c-2', title: 'Crítico literario', progress: 3, status: 'completed' })],
      annual: { year: 2026, closed: false, me: { position: 2, books: 9 }, leader: null },
      annualWin: null,
    };

    const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });

    /** Answers each API path with its own response. */
    function mockApi(routes: { me?: () => Promise<unknown>; challenges?: () => Promise<unknown>; badges?: () => Promise<unknown> }) {
      const fetchMock = jest.fn((url: string) => {
        if (url.includes('/api/users/me')) return (routes.me ?? (() => ok(ME)))();
        if (/challenge-board\/c-[12]/.test(url)) return ok({ item: challenge({}), books: [] });
        if (url.includes('/api/challenge-board')) return (routes.challenges ?? (() => ok(BOARD)))();
        if (url.includes('/api/badges')) return (routes.badges ?? (() => ok({ items: [] })))();
        return Promise.reject(new Error(`Unexpected request: ${url}`));
      });
      global.fetch = fetchMock as unknown as typeof fetch;
      return fetchMock;
    }

    it('shows the signed-in user loaded from the API', async () => {
      const fetchMock = mockApi({});
      await open('/perfil');

      expect(await screen.findByText('Marta Ruiz')).toBeTruthy();
      expect(screen.getByText('@martalee')).toBeTruthy();
      expect(screen.getByText('Leo de noche y en el tren')).toBeTruthy();
      expect(screen.getByText('Mente curiosa')).toBeTruthy();
      expect(screen.getByText('Mi nivel de lectura')).toBeTruthy();
      expect(screen.queryByText('Mi nivel de lectora')).toBeNull();
      expect(screen.getByLabelText('2 de 3 estrellas')).toBeTruthy();
      expect(screen.getByText('25')).toBeTruthy();
      expect(screen.getByText('7')).toBeTruthy();
      expect(screen.queryByText('Lourdes')).toBeNull();
      expect(screen.queryByText('Mi perfil')).toBeNull();

      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/users/me'),
        expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer test-token' }) }),
      );
    });

    it('shows the read and pending books in two tinted tiles', async () => {
      mockApi({});
      await open('/perfil');

      expect(await screen.findByLabelText('25 leídos')).toHaveStyle({ backgroundColor: Colors.primaryTint });
      expect(screen.getByLabelText('7 pendientes')).toHaveStyle({ backgroundColor: Colors.blueTint });
      expect(screen.getByText('Leídos')).toBeTruthy();
      expect(screen.getByText('Pendientes')).toBeTruthy();
      expect(screen.queryByText('por leer')).toBeNull();
    });

    it('has no Narrathia logo at the top', async () => {
      mockApi({});
      await open('/perfil');
      await screen.findByText('Mis insignias');
      expect(screen.getByText('Editar perfil')).toBeTruthy();
      expect(screen.queryByLabelText('Narrathia')).toBeNull();
    });

    it('writes its small texts at the size of «Leídos» and «Pendientes»', async () => {
      mockApi({});
      await open('/perfil');
      await screen.findByText('Mundo manga');
      await screen.findByText('Gana el reto anual');

      for (const text of [
        'Leídos', 'Editar perfil', '@martalee', 'Leo de noche y en el tren', 'Mi nivel de lectura', 'Mente curiosa',
        'Mis insignias', 'Gran lector', 'Gana el reto anual', 'Mis gustos literarios', 'Fantasía',
        'Mis retos', '2.º puesto · 9 libros', '1/3', 'Completado',
      ]) {
        expect(screen.getByText(text)).toHaveStyle({ fontSize: 14 });
      }
    });

    it('draws the icons of badges, tastes and challenges on an ivory disc', async () => {
      mockApi({});
      await open('/perfil');
      await screen.findByText('Mis insignias');

      for (const icon of ['medal', 'heart', 'star']) {
        expect(screen.getByTestId(`panel-icon-${icon}`)).toHaveStyle({ backgroundColor: Colors.background, width: 22, height: 22 });
      }
    });

    it('invites the user to add a favourite quote when the bio is empty', async () => {
      mockApi({ me: () => ok({ ...ME, bio: null }) });
      await open('/perfil');

      expect(await screen.findByText('Añade aquí tu frase favorita')).toBeTruthy();
    });

    it('shows a retry option when the profile cannot be loaded', async () => {
      let fail = true;
      mockApi({ me: () => (fail ? Promise.reject(new Error('offline')) : ok(ME)) });
      await open('/perfil');

      expect(await screen.findByText('No se pudo cargar tu perfil')).toBeTruthy();
      fail = false;
      await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
      expect(await screen.findByText('Marta Ruiz')).toBeTruthy();
    });

    it('shows the cards and the challenges of the Retos tab with their progress', async () => {
      const fetchMock = mockApi({});
      await open('/perfil');

      expect(await screen.findByText('Mundo manga')).toBeTruthy();
      expect(screen.getByText('1/3')).toBeTruthy();
      expect(screen.getByText('Crítico literario')).toBeTruthy();
      expect(screen.getByText('Completado')).toBeTruthy();
      expect(screen.getByText('El gran reto lector 2026')).toBeTruthy();
      expect(screen.getByText('2.º puesto · 9 libros')).toBeTruthy();
      expect(screen.getByText('Mis gustos literarios')).toBeTruthy();
      expect(screen.getByText('Mis retos')).toBeTruthy();
      expect(screen.queryByText('Mis libros inolvidables')).toBeNull();
      expect(screen.queryByText('(para volver a leer)')).toBeNull();
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/challenge-board?today='),
        expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer test-token' }) }),
      );
    });

    it('shows the badges, telling the earned ones from the missing ones', async () => {
      mockApi({
        badges: () => ok({ items: [{ key: 'gran-lector', count: 0 }, { key: 'explorador', count: 1 }, { key: 'critico', count: 3 }] }),
      });
      await open('/perfil');

      expect(await screen.findByText('Mis insignias')).toBeTruthy();
      expect(await screen.findByLabelText('Crítico, conseguida 3 veces')).toBeTruthy();
      expect(screen.getByText('×3')).toBeTruthy();
      expect(screen.getByLabelText('Explorador, conseguida')).toBeTruthy();
      expect(screen.getByLabelText('Gran lector, por conseguir')).toBeTruthy();
      expect(screen.queryByText('×1')).toBeNull();
    });

    it.each([
      ['Explorador, conseguida', '/retos/c-1'],
      ['Crítico, por conseguir', '/retos/c-2'],
      ['Gran lector, por conseguir', '/retos/anual'],
    ])('the badge "%s" opens its challenge and goes back to the profile', async (name, path) => {
      const fetchMock = mockApi({
        badges: () => ok({ items: [{ key: 'explorador', count: 1 }] }),
        challenges: () => ok({
          ...BOARD,
          items: [
            challenge({ title: 'Explorador de géneros', type: 'new_genre' }),
            challenge({ id: 'c-2', title: 'Crítico literario', type: 'reviews_count' }),
          ],
        }),
      });
      await open('/perfil');
      await screen.findByText('Explorador de géneros');
      // The badges and «Mis retos» share one request.
      expect(fetchMock.mock.calls.filter(([url]) => url.includes('/api/challenge-board?'))).toHaveLength(1);
      await fireEvent.press(await screen.findByRole('button', { name }));
      expect(screen).toHavePathname(path);
      await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
      expect(screen).toHavePathname('/perfil');
    });

    it('a badge opens the Retos tab when the challenges could not be loaded', async () => {
      mockApi({
        badges: () => ok({ items: [{ key: 'critico', count: 1 }] }),
        challenges: () => Promise.reject(new Error('offline')),
      });
      await open('/perfil');
      await fireEvent.press(await screen.findByRole('button', { name: 'Crítico, conseguida' }));
      expect(screen).toHavePathname('/retos');
    });

    it('offers to load the badges again without hiding the profile', async () => {
      let fail = true;
      mockApi({ badges: () => (fail ? Promise.reject(new Error('offline')) : ok({ items: [{ key: 'critico', count: 1 }] })) });
      await open('/perfil');

      expect(await screen.findByText('No se pudieron cargar tus insignias')).toBeTruthy();
      expect(screen.getByText('Marta Ruiz')).toBeTruthy();
      fail = false;
      await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
      expect(await screen.findByLabelText('Crítico, conseguida')).toBeTruthy();
    });

    it('shows the favourite genres saved by the user', async () => {
      mockApi({});
      await open('/perfil');

      expect(await screen.findByText('Terror')).toBeTruthy();
      for (const name of ['Fantasía', 'Misterio', 'Poesía']) expect(screen.getByText(name)).toBeTruthy();
      // Each one with its category icon, as in Mi biblioteca.
      for (const slug of ['fantasia', 'misterio', 'poesia', 'terror']) {
        expect(screen.getByTestId(`genre-art-${slug}`)).toBeTruthy();
      }
      expect(screen.queryByText('Viajes')).toBeNull();
      expect(screen.queryByText('Elige tus gustos')).toBeNull();
    });

    it('does not break when the API sends no favourite genres field (older deployment)', async () => {
      const { favoriteGenres: _omitted, ...oldMe } = ME;
      mockApi({ me: () => ok(oldMe) });
      await open('/perfil');

      expect(await screen.findByText('Marta Ruiz')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Elige tus gustos' })).toBeTruthy();
    });

    it('invites the user to choose genres when they have none', async () => {
      mockApi({ me: () => ok({ ...ME, favoriteGenres: [] }) });
      await open('/perfil');

      const choose = await screen.findByRole('button', { name: 'Elige tus gustos' });
      expect(screen.queryByText('Fantasía')).toBeNull();

      await fireEvent.press(choose);
      expect(screen).toHavePathname('/perfil/editar');
    });

    it('reloads the profile when the user comes back to it, keeping it on screen', async () => {
      let me = ME;
      const fetchMock = mockApi({ me: () => ok(me) });
      await open('/perfil');
      expect(await screen.findByText('Marta Ruiz')).toBeTruthy();

      await act(() => router.navigate('/inicio'));
      me = { ...ME, displayName: 'Marta R.' };
      await act(() => router.navigate('/perfil'));

      expect(await screen.findByText('Marta R.')).toBeTruthy();
      expect(screen.queryByLabelText('Cargando tu perfil')).toBeNull();
      expect(fetchMock.mock.calls.filter(([url]) => url.includes('/api/users/me')).length).toBeGreaterThanOrEqual(2);
    });

    it.each(['Editar perfil', 'Cambiar avatar'])('"%s" opens the profile editor', async (name) => {
      mockApi({});
      await open('/perfil');
      await screen.findByText('Marta Ruiz');

      await fireEvent.press(screen.getByRole('button', { name }));
      expect(screen).toHavePathname('/perfil/editar');
    });

    it('says so when the user has no challenges', async () => {
      mockApi({ challenges: () => ok({ items: [], annual: null }) });
      await open('/perfil');
      expect(await screen.findByText('No hay retos por ahora')).toBeTruthy();
    });

    it('says so when the challenges cannot be loaded', async () => {
      mockApi({ challenges: () => Promise.reject(new Error('offline')) });
      await open('/perfil');
      expect(await screen.findByText('No se pudieron cargar tus retos')).toBeTruthy();
    });

    it('opens a challenge and goes back to the profile', async () => {
      mockApi({});
      await open('/perfil');
      await fireEvent.press(await screen.findByRole('button', { name: /Mundo manga/ }));
      expect(screen).toHavePathname('/retos/c-1');
      await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
      expect(screen).toHavePathname('/perfil');
    });

    it('opens the standings of the annual challenge', async () => {
      mockApi({});
      await open('/perfil');
      await fireEvent.press(await screen.findByRole('button', { name: /El gran reto lector 2026/ }));
      expect(screen).toHavePathname('/retos/anual');
    });

    it('stacks the panels and the quote and level at full width', async () => {
      mockApi({});
      await open('/perfil');
      await screen.findByText('Marta Ruiz');
      expect(screen.getByTestId('profile-hero')).not.toHaveStyle({ flexDirection: 'row' });
      for (const id of ['profile-bio', 'profile-level']) expect(screen.getByTestId(id)).toHaveStyle({ alignSelf: 'stretch' });
      for (const id of ['profile-badges', 'profile-tastes', 'profile-challenges']) {
        expect(screen.getByTestId(id)).toHaveStyle({ marginHorizontal: 14 });
      }
    });
  });
});
