import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

jest.setTimeout(15000);

async function open(path: string) {
  await renderRouter('./app', { initialUrl: path });
}

describe('Screens', () => {
  it('Inicio shows the six areas and Descubrir', async () => {
    await open('/inicio');
    for (const label of [
      'Retos de lectura',
      'Mis logros',
      'Club de lectura',
      'Comunidad lectora',
      'Diario lector',
      'Descubrir',
    ]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it('Mi biblioteca shows filters and the seven genres', async () => {
    await open('/biblioteca');
    for (const label of ['Géneros', 'Mis libros', 'En lectura', 'Leídos']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    for (const genre of [
      'Aventuras',
      'Novela histórica',
      'Misterio y suspense',
      'Ciencia ficción',
      'Novela realista',
      'Romántica',
      'Poesía',
    ]) {
      expect(screen.getByText(genre)).toBeTruthy();
    }
  });

  it('book detail shows rating, progress and actions', async () => {
    await open('/biblioteca/la-sombra-del-viento');
    expect(screen.getByText('Detalle del libro')).toBeTruthy();
    expect(screen.getByText('Carlos Ruiz Zafón')).toBeTruthy();
    expect(screen.getByText('4.0 · 1248 reseñas')).toBeTruthy();
    expect(screen.getByText('62%')).toBeTruthy();
    expect(screen.getByText('Página 335 de 544')).toBeTruthy();
    expect(screen.getByText('Continuar leyendo')).toBeTruthy();
  });

  it('book detail handles an unknown book', async () => {
    await open('/biblioteca/no-existe');
    expect(screen.getByText('No encontramos este libro')).toBeTruthy();
  });

  it('Mi diario shows monthly stats and recent entries', async () => {
    await open('/inicio/diario');
    expect(screen.getByText('Noviembre 2026')).toBeTruthy();
    expect(screen.getByText('842')).toBeTruthy();
    expect(screen.getByText('Entradas recientes')).toBeTruthy();
    expect(screen.getByText('Cien años de soledad')).toBeTruthy();
    expect(screen.getByText('Ficciones')).toBeTruthy();
  });

  it('Descubrir shows search, featured books and comics', async () => {
    await open('/inicio/descubrir');
    expect(screen.getByPlaceholderText('¿Qué quieres leer hoy?')).toBeTruthy();
    expect(screen.getByText('Destacados esta semana')).toBeTruthy();
    expect(screen.getByText('El alquimista')).toBeTruthy();
    expect(screen.getByText('Novedades en cómics')).toBeTruthy();
    expect(screen.getByText('Maus')).toBeTruthy();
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
      level: { id: 3, slug: 'exploradora', name: 'Exploradora', minBooks: 15, nextMinBooks: 30 },
      stats: { booksRead: 25, toRead: 7 },
      favoriteGenres: [
        { slug: 'fantasia', name: 'Fantasía' },
        { slug: 'misterio', name: 'Misterio' },
        { slug: 'poesia', name: 'Poesía' },
        { slug: 'terror', name: 'Terror' },
      ],
    };
    const ONE_CHALLENGE = {
      items: [
        {
          id: 'uc-1',
          status: 'active',
          progress: 3,
          challenge: { id: 'c-1', title: 'Lee 12 libros este año', type: 'books_count', targetValue: 12 },
        },
      ],
      total: 1,
    };

    const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });

    /** Answers each API path with its own response. */
    function mockApi(routes: { me?: () => Promise<unknown>; challenges?: () => Promise<unknown> }) {
      const fetchMock = jest.fn((url: string) => {
        if (url.includes('/api/users/me')) return (routes.me ?? (() => ok(ME)))();
        if (url.includes('/api/user-challenges')) return (routes.challenges ?? (() => ok(ONE_CHALLENGE)))();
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
      expect(screen.getByText('Exploradora')).toBeTruthy();
      expect(screen.getByLabelText('2 de 3 estrellas')).toBeTruthy();
      expect(screen.getByText('25')).toBeTruthy();
      expect(screen.getByText('7')).toBeTruthy();
      expect(screen.queryByText('Lourdes')).toBeNull();

      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/users/me'),
        expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer test-token' }) }),
      );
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

    it('shows the cards and the active challenges', async () => {
      const fetchMock = mockApi({});
      await open('/perfil');

      expect(await screen.findByText('Lee 12 libros este año')).toBeTruthy();
      expect(screen.getByText('3 / 12')).toBeTruthy();
      expect(screen.getByText('Mis gustos literarios')).toBeTruthy();
      expect(screen.getByText('Mis retos')).toBeTruthy();
      expect(screen.queryByText('Mis libros inolvidables')).toBeNull();
      expect(screen.queryByText('(para volver a leer)')).toBeNull();
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/user-challenges?status=active'),
        expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer test-token' }) }),
      );
    });

    it('shows the favourite genres saved by the user', async () => {
      mockApi({});
      await open('/perfil');

      expect(await screen.findByText('Terror')).toBeTruthy();
      for (const name of ['Fantasía', 'Misterio', 'Poesía']) expect(screen.getByText(name)).toBeTruthy();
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
      mockApi({ challenges: () => ok({ items: [], total: 0 }) });
      await open('/perfil');
      expect(await screen.findByText('Aún no te has unido a ningún reto')).toBeTruthy();
    });

    it('says so when the challenges cannot be loaded', async () => {
      mockApi({ challenges: () => Promise.reject(new Error('offline')) });
      await open('/perfil');
      expect(await screen.findByText('No se pudieron cargar tus retos')).toBeTruthy();
    });
  });

  it.each([
    ['/retos', 'Retos de lectura'],
    ['/comunidad', 'Comunidad lectora'],
  ])('%s shows a coming-soon screen', async (path, title) => {
    await open(path);
    expect(screen.getByText(title)).toBeTruthy();
    expect(screen.getByText('Muy pronto')).toBeTruthy();
  });
});
