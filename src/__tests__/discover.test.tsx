import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

jest.setTimeout(15000);

const GENRES = [
  { id: 1, slug: 'misterio', name: 'Misterio' },
  { id: 2, slug: 'romantica', name: 'Romántica' },
];

const ALQUIMISTA = {
  id: '6f1c0f7e-0000-4000-8000-000000000001',
  title: 'El alquimista',
  author: 'Paulo Coelho',
  type: 'book',
  coverUrl: null,
  avgRating: '4.50',
  ratingCount: 12,
  genres: [{ slug: 'aventuras', name: 'Aventuras' }],
};
const SOMBRA = {
  id: '6f1c0f7e-0000-4000-8000-000000000002',
  title: 'La sombra del viento',
  author: 'Carlos Ruiz Zafón',
  type: 'book',
  coverUrl: null,
  avgRating: null,
  ratingCount: 0,
  genres: [{ slug: 'misterio', name: 'Misterio' }],
};
const NARUTO = {
  id: '6f1c0f7e-0000-4000-8000-000000000003',
  title: 'Naruto 1',
  author: 'Masashi Kishimoto',
  type: 'manga',
  coverUrl: null,
  avgRating: null,
  ratingCount: 0,
  genres: [{ slug: 'manga', name: 'Manga' }],
};

const page = (items: unknown[]) => ({ items, total: items.length, limit: 10, offset: 0 });
const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });
const status = (code: number) => Promise.resolve({ ok: false, status: code, json: () => Promise.resolve({}) });

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

/** Answers the Descubrir requests; `override` can answer any URL first. */
function mockApi(override?: (url: string) => Promise<unknown> | undefined) {
  const fetchMock = jest.fn((url: string) => {
    const custom = override?.(url);
    if (custom) return custom;
    if (url.includes('/api/genres')) return ok(GENRES);
    if (url.includes('/api/books?') && url.includes('genre=manga')) return ok(page([NARUTO]));
    if (url.includes('/api/books?') && url.includes('genre=misterio')) return ok(page([SOMBRA]));
    if (url.includes('/api/books?') && url.includes('q=')) return ok(page([SOMBRA]));
    if (url.includes('/api/books?')) return ok(page([ALQUIMISTA]));
    if (url.includes('/api/reviews?')) return ok({ items: [], total: 0, limit: 4, offset: 0 });
    if (url.endsWith(`/api/books/${ALQUIMISTA.id}`)) {
      return ok({ ...ALQUIMISTA, synopsis: 'Un pastor andaluz viaja hasta Egipto.', pageCount: 208 });
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

const requested = (fetchMock: jest.Mock) => fetchMock.mock.calls.map((c) => c[0] as string);

async function open(path: string) {
  await renderRouter('./app', { initialUrl: path });
}

describe('Descubrir', () => {
  it('shows genres, the most reviewed books and the newest manga from the API', async () => {
    const fetchMock = mockApi();
    await open('/inicio/descubrir');

    expect(await screen.findByText('El alquimista')).toBeTruthy();
    expect(screen.getByText('Novedades en manga')).toBeTruthy();
    expect(await screen.findByText('Naruto 1')).toBeTruthy();
    expect(await screen.findByText('Misterio')).toBeTruthy();
    expect(screen.getByText('Romántica')).toBeTruthy();
    expect(screen.getByLabelText('4.5 de 5 estrellas')).toBeTruthy();
    expect(screen.getAllByText('Manga').length).toBeGreaterThan(0);

    const urls = requested(fetchMock);
    expect(urls).toContainEqual(expect.stringContaining('/api/books?sort=popular'));
    expect(urls).toContainEqual(expect.stringMatching(/\/api\/books\?.*genre=manga.*sort=recent|sort=recent.*genre=manga/));
  });

  it('says so when there is no manga yet', async () => {
    mockApi((url) => (url.includes('genre=manga') ? ok(page([])) : undefined));
    await open('/inicio/descubrir');
    expect(await screen.findByText('Aún no hay libros en esta sección')).toBeTruthy();
  });

  it('filters the featured books by the chosen genre', async () => {
    const fetchMock = mockApi();
    await open('/inicio/descubrir');

    await fireEvent.press(await screen.findByText('Misterio'));
    expect(await screen.findByText('La sombra del viento')).toBeTruthy();
    expect(screen.queryByText('El alquimista')).toBeNull();
    expect(requested(fetchMock)).toContainEqual(expect.stringContaining('genre=misterio'));
  });

  it('adds more featured books each time «Más» is pressed', async () => {
    const books = Array.from({ length: 25 }, (_, i) => ({
      ...SOMBRA,
      id: `6f1c0f7e-0000-4000-8000-1000000000${String(i).padStart(2, '0')}`,
      title: `Libro ${i + 1}`,
    }));
    const fetchMock = mockApi((url) => {
      if (!url.includes('sort=popular')) return undefined;
      const offset = Number(/offset=(\d+)/.exec(url)?.[1] ?? 0);
      return ok({ items: books.slice(offset, offset + 10), total: books.length, limit: 10, offset });
    });
    await open('/inicio/descubrir');
    expect(await screen.findByText('Libro 10')).toBeTruthy();
    expect(screen.queryByText('Libro 11')).toBeNull();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Más' })[0]);
    expect(await screen.findByText('Libro 20')).toBeTruthy();
    expect(screen.getByText('Libro 1')).toBeTruthy();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Más' })[0]);
    expect(await screen.findByText('Libro 25')).toBeTruthy();
    expect(screen.getByText('Libro 1')).toBeTruthy();
    // Nothing left to load: the button goes away.
    expect(screen.queryAllByRole('button', { name: 'Más' })).toHaveLength(0);

    const popular = requested(fetchMock).filter((u) => u.includes('sort=popular'));
    const seeds = new Set(popular.map((u) => /seed=(\d+)/.exec(u)?.[1]));
    expect(seeds.size).toBe(1);
    expect([...seeds][0]).toBeDefined();
    expect(popular.map((u) => /offset=(\d+)/.exec(u)?.[1] ?? '0')).toEqual(['0', '10', '20']);
  });

  it('adds more manga each time its «Más» is pressed', async () => {
    const books = Array.from({ length: 15 }, (_, i) => ({
      ...NARUTO,
      id: `6f1c0f7e-0000-4000-8000-2000000000${String(i).padStart(2, '0')}`,
      title: `Manga ${i + 1}`,
    }));
    const fetchMock = mockApi((url) => {
      if (!url.includes('genre=manga')) return undefined;
      const offset = Number(/offset=(\d+)/.exec(url)?.[1] ?? 0);
      return ok({ items: books.slice(offset, offset + 10), total: books.length, limit: 10, offset });
    });
    await open('/inicio/descubrir');
    expect(await screen.findByText('Manga 10')).toBeTruthy();
    expect(screen.queryByText('Manga 11')).toBeNull();

    // The featured books fit in one page, so the only «Más» left is the manga one.
    expect(screen.getAllByRole('button', { name: 'Más' })).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Más' }));
    expect(await screen.findByText('Manga 15')).toBeTruthy();
    expect(screen.getByText('Manga 1')).toBeTruthy();
    expect(screen.queryAllByRole('button', { name: 'Más' })).toHaveLength(0);

    const manga = requested(fetchMock).filter((u) => u.includes('genre=manga'));
    expect(manga.map((u) => /offset=(\d+)/.exec(u)?.[1] ?? '0')).toEqual(['0', '10']);
  });

  it('keeps the featured books when more cannot be loaded', async () => {
    mockApi((url) => {
      if (!url.includes('sort=popular')) return undefined;
      if (url.includes('offset=')) return status(500);
      return ok({ items: [ALQUIMISTA], total: 30, limit: 10, offset: 0 });
    });
    await open('/inicio/descubrir');
    expect(await screen.findByText('El alquimista')).toBeTruthy();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Más' })[0]);
    expect(await screen.findByText('No se pudieron cargar más libros')).toBeTruthy();
    expect(screen.getByText('El alquimista')).toBeTruthy();
    // The manga fit in one page, so the only «Más» is the featured one, still there to try again.
    expect(screen.getAllByRole('button', { name: 'Más' })).toHaveLength(1);
  });

  it('shows every genre at once with «Ver todos» and goes back with «Ver menos»', async () => {
    mockApi();
    await open('/inicio/descubrir');
    await screen.findByText('Misterio');
    expect(screen.queryByTestId('all-genres')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Ver todos' }));
    expect(screen.getByTestId('all-genres')).toBeTruthy();
    expect(screen.getByText('Romántica')).toBeTruthy();

    await fireEvent.press(screen.getByText('Misterio'));
    expect(await screen.findByText('La sombra del viento')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Ver menos' }));
    expect(screen.queryByTestId('all-genres')).toBeNull();
    expect(screen.getByText('Misterio')).toBeTruthy();
  });

  it('searches the catalogue by title or author', async () => {
    const fetchMock = mockApi();
    await open('/inicio/descubrir');
    await screen.findByText('El alquimista');

    const input = screen.getByPlaceholderText('¿Qué quieres leer hoy?');
    await fireEvent.changeText(input, 'zafón');
    await fireEvent(input, 'submitEditing');

    expect(await screen.findByText('Resultados')).toBeTruthy();
    expect(await screen.findByText('La sombra del viento')).toBeTruthy();
    expect(screen.queryByText('Destacados esta semana')).toBeNull();
    expect(requested(fetchMock)).toContainEqual(expect.stringContaining(`q=${encodeURIComponent('zafón')}`));
  });

  it('says so when a search finds nothing', async () => {
    mockApi((url) => (url.includes('q=') ? ok(page([])) : undefined));
    await open('/inicio/descubrir');
    await screen.findByText('El alquimista');

    const input = screen.getByPlaceholderText('¿Qué quieres leer hoy?');
    await fireEvent.changeText(input, 'xyz');
    await fireEvent(input, 'submitEditing');

    expect(await screen.findByText('No hemos encontrado libros')).toBeTruthy();
  });

  it('offers a retry when a section cannot be loaded', async () => {
    let fail = true;
    mockApi((url) => (url.includes('genre=manga') && fail ? Promise.reject(new Error('offline')) : undefined));
    await open('/inicio/descubrir');

    expect(await screen.findByText('No se pudieron cargar los libros')).toBeTruthy();
    fail = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Naruto 1')).toBeTruthy();
  });

  it('opens the book loaded from the API', async () => {
    mockApi();
    await open('/inicio/descubrir');

    await fireEvent.press(await screen.findByText('El alquimista'));
    expect(screen).toHavePathname(`/biblioteca/${ALQUIMISTA.id}`);
    expect(await screen.findByText('Un pastor andaluz viaja hasta Egipto.')).toBeTruthy();
    expect(screen.getByText('Paulo Coelho')).toBeTruthy();
    expect(screen.getByText('4,5')).toBeTruthy();
    expect(screen.getByText('Aventuras')).toBeTruthy();
  });

  it('goes straight back to Descubrir from a second book, without passing through the first', async () => {
    mockApi((url) =>
      url.endsWith(`/api/books/${NARUTO.id}`) ? ok({ ...NARUTO, synopsis: 'Un ninja.', pageCount: 190 }) : undefined,
    );
    await open('/inicio/descubrir');

    await fireEvent.press(await screen.findByText('El alquimista'));
    expect(screen).toHavePathname(`/biblioteca/${ALQUIMISTA.id}`);
    await fireEvent.press(await screen.findByRole('button', { name: 'Volver' }));
    expect(screen).toHavePathname('/inicio/descubrir');

    await fireEvent.press(await screen.findByText('Naruto 1'));
    expect(screen).toHavePathname(`/biblioteca/${NARUTO.id}`);
    await fireEvent.press(await screen.findByRole('button', { name: 'Volver' }));
    expect(screen).toHavePathname('/inicio/descubrir');

    // The books do not stay behind in Mi biblioteca either.
    await fireEvent.press(screen.getByRole('tab', { name: 'Mi biblioteca' }));
    expect(screen).toHavePathname('/biblioteca');
  });

  it('goes back to Descubrir, not to the Mi biblioteca list, when that tab was open before', async () => {
    mockApi((url) => (url.includes('/api/user-books') ? new Promise(() => {}) : undefined));
    await open('/biblioteca');
    await act(async () => router.navigate('/inicio/descubrir'));

    await fireEvent.press(await screen.findByText('El alquimista'));
    expect(screen).toHavePathname(`/biblioteca/${ALQUIMISTA.id}`);
    await fireEvent.press(await screen.findByRole('button', { name: 'Volver' }));
    expect(screen).toHavePathname('/inicio/descubrir');
  });
});

describe('Book detail from the API', () => {
  it('says the book does not exist when the API answers 404', async () => {
    mockApi((url) => (url.includes('/api/books/') ? status(404) : undefined));
    await open('/biblioteca/6f1c0f7e-0000-4000-8000-00000000ffff');

    expect(await screen.findByText('No encontramos este libro')).toBeTruthy();
  });

  it('offers a retry when the book cannot be loaded', async () => {
    let fail = true;
    mockApi((url) => (url.includes('/api/books/') && fail ? Promise.reject(new Error('offline')) : undefined));
    await open(`/biblioteca/${ALQUIMISTA.id}`);

    expect(await screen.findByText('No se pudo cargar el libro')).toBeTruthy();
    fail = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Un pastor andaluz viaja hasta Egipto.')).toBeTruthy();
  });
});
