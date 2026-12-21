import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

jest.setTimeout(15000);

const GENRES = [
  { id: 3, slug: 'aventuras', name: 'Aventuras' },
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
  it('explores by genre, with the first genre already chosen', async () => {
    const fetchMock = mockApi();
    await open('/inicio/descubrir');

    expect(await screen.findByText('El alquimista')).toBeTruthy();
    expect(screen.getByText('Explora por género')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Aventuras', selected: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Misterio', selected: false })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Romántica', selected: false })).toBeTruthy();
    expect(screen.getByLabelText('4.5 de 5 estrellas')).toBeTruthy();

    // Every request for books is for the chosen genre.
    const books = requested(fetchMock).filter((u) => u.includes('/api/books?'));
    expect(books.length).toBeGreaterThan(0);
    for (const url of books) expect(url).toContain('genre=aventuras');
  });

  it('no longer has the popular genres, featured and new manga sections', async () => {
    mockApi();
    await open('/inicio/descubrir');
    await screen.findByText('El alquimista');
    expect(screen.queryByText('Géneros populares')).toBeNull();
    expect(screen.queryByText(/Destacados/)).toBeNull();
    expect(screen.queryByText(/Novedades/)).toBeNull();
  });

  it('says so when the genre has no books', async () => {
    mockApi((url) => (url.includes('genre=aventuras') ? ok(page([])) : undefined));
    await open('/inicio/descubrir');
    expect(await screen.findByText('Todavía no hay libros de este género')).toBeTruthy();
  });

  it('shows the books of another genre when it is chosen, and keeps it chosen if pressed again', async () => {
    const fetchMock = mockApi();
    await open('/inicio/descubrir');

    await fireEvent.press(await screen.findByText('Misterio'));
    expect(await screen.findByText('La sombra del viento')).toBeTruthy();
    expect(screen.queryByText('El alquimista')).toBeNull();
    expect(requested(fetchMock)).toContainEqual(expect.stringContaining('genre=misterio'));

    await fireEvent.press(screen.getByRole('button', { name: 'Misterio' }));
    expect(screen.getByRole('button', { name: 'Misterio', selected: true })).toBeTruthy();
    expect(screen.getByText('La sombra del viento')).toBeTruthy();
  });

  it('shows six books and adds six more each time «Ver más» is pressed', async () => {
    const books = Array.from({ length: 15 }, (_, i) => ({
      ...SOMBRA,
      id: `6f1c0f7e-0000-4000-8000-1000000000${String(i).padStart(2, '0')}`,
      title: `Libro ${i + 1}`,
    }));
    const fetchMock = mockApi((url) => {
      if (!url.includes('sort=popular')) return undefined;
      const offset = Number(/offset=(\d+)/.exec(url)?.[1] ?? 0);
      return ok({ items: books.slice(offset, offset + 6), total: books.length, limit: 6, offset });
    });
    await open('/inicio/descubrir');
    expect(await screen.findByText('Libro 6')).toBeTruthy();
    expect(screen.queryByText('Libro 7')).toBeNull();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Ver más' })[0]);
    expect(await screen.findByText('Libro 12')).toBeTruthy();
    expect(screen.getByText('Libro 1')).toBeTruthy();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Ver más' })[0]);
    expect(await screen.findByText('Libro 15')).toBeTruthy();
    expect(screen.getByText('Libro 1')).toBeTruthy();
    // Nothing left to load: the button goes away.
    expect(screen.queryAllByRole('button', { name: 'Ver más' })).toHaveLength(0);

    const popular = requested(fetchMock).filter((u) => u.includes('sort=popular'));
    const seeds = new Set(popular.map((u) => /seed=(\d+)/.exec(u)?.[1]));
    expect(seeds.size).toBe(1);
    expect([...seeds][0]).toBeDefined();
    expect(popular.map((u) => /offset=(\d+)/.exec(u)?.[1] ?? '0')).toEqual(['0', '6', '12']);
    for (const url of popular) expect(url).toContain('limit=6');
  });

  it('keeps the books when more cannot be loaded', async () => {
    mockApi((url) => {
      if (!url.includes('sort=popular')) return undefined;
      if (url.includes('offset=')) return status(500);
      return ok({ items: [ALQUIMISTA], total: 30, limit: 6, offset: 0 });
    });
    await open('/inicio/descubrir');
    expect(await screen.findByText('El alquimista')).toBeTruthy();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Ver más' })[0]);
    expect(await screen.findByText('No se pudieron cargar más libros')).toBeTruthy();
    expect(screen.getByText('El alquimista')).toBeTruthy();
    // «Ver más» is still there to try again.
    expect(screen.getAllByRole('button', { name: 'Ver más' })).toHaveLength(1);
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

    const input = screen.getByPlaceholderText('¿Qué te apetece leer?');
    await fireEvent.changeText(input, 'zafón');
    await fireEvent(input, 'submitEditing');

    expect(await screen.findByText('Resultados')).toBeTruthy();
    expect(await screen.findByText('La sombra del viento')).toBeTruthy();
    expect(screen.queryByText('Explora por género')).toBeNull();
    expect(requested(fetchMock)).toContainEqual(expect.stringContaining(`q=${encodeURIComponent('zafón')}`));
  });

  it('says so when a search finds nothing', async () => {
    mockApi((url) => (url.includes('q=') ? ok(page([])) : undefined));
    await open('/inicio/descubrir');
    await screen.findByText('El alquimista');

    const input = screen.getByPlaceholderText('¿Qué te apetece leer?');
    await fireEvent.changeText(input, 'xyz');
    await fireEvent(input, 'submitEditing');

    expect(await screen.findByText('No hemos encontrado libros')).toBeTruthy();
  });

  it('offers a retry when a section cannot be loaded', async () => {
    let fail = true;
    mockApi((url) => (url.includes('genre=aventuras') && fail ? Promise.reject(new Error('offline')) : undefined));
    await open('/inicio/descubrir');

    expect(await screen.findByText('No se pudieron cargar los libros')).toBeTruthy();
    fail = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('El alquimista')).toBeTruthy();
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
      url.endsWith(`/api/books/${SOMBRA.id}`) ? ok({ ...SOMBRA, synopsis: 'Un libro olvidado.', pageCount: 576 }) : undefined,
    );
    await open('/inicio/descubrir');

    await fireEvent.press(await screen.findByText('El alquimista'));
    expect(screen).toHavePathname(`/biblioteca/${ALQUIMISTA.id}`);
    await fireEvent.press(await screen.findByRole('button', { name: 'Volver' }));
    expect(screen).toHavePathname('/inicio/descubrir');

    await fireEvent.press(await screen.findByRole('button', { name: 'Misterio' }));
    await fireEvent.press(await screen.findByText('La sombra del viento'));
    expect(screen).toHavePathname(`/biblioteca/${SOMBRA.id}`);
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
