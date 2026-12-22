import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { router } from 'expo-router';

jest.setTimeout(20000);

jest.mock('@react-native-community/datetimepicker', () => {
  const { View } = jest.requireActual('react-native');
  const Picker = (props: Record<string, unknown>) => <View {...props} />;
  return { __esModule: true, default: Picker, DateTimePickerAndroid: { open: jest.fn(), dismiss: jest.fn() } };
});

const id = (n: number) => `6f1c0f7e-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;

function entry(
  n: number,
  title: string,
  author: string,
  status: string,
  extra: Record<string, unknown> = {},
  genres: string[] = [],
) {
  return {
    id: `ub${n}`,
    status,
    currentPage: null,
    startDate: null,
    endDate: null,
    isFavorite: false,
    book: { id: id(n), title, author, type: 'book', coverUrl: null, genres },
    review: null,
    ...extra,
  };
}

const LIBRARY = [
  entry(1, 'El principito', 'Antoine de Saint-Exupéry', 'finished', {
    startDate: '2026-11-01T00:00:00.000Z',
    endDate: '2026-11-20T00:00:00.000Z',
    review: { id: 'r1', rating: 4, body: 'Me hizo pensar mucho.' },
  }, ['aventuras', 'infantil']),
  entry(2, 'Dune', 'Frank Herbert', 'reading', { startDate: '2026-12-01T00:00:00.000Z' }, ['ciencia-ficcion']),
  entry(3, 'Rayuela', 'Julio Cortázar', 'want', {}, ['contemporanea']),
  entry(4, 'El nombre de la rosa', 'Umberto Eco', 'want', {}, ['novela-historica', 'misterio']),
];

const GENRES = [
  ['aventuras', 'Aventuras'],
  ['ciencia-ficcion', 'Ciencia ficción'],
  ['contemporanea', 'Contemporánea'],
  ['ensayo', 'Ensayo'],
  ['infantil', 'Infantil'],
  ['misterio', 'Misterio'],
  ['novela-historica', 'Novela histórica'],
  ['poesia', 'Poesía'],
].map(([slug, name], i) => ({ id: i + 1, slug, name }));

const json = (status: number, body?: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

/** Answers the library list with `library` (ignoring any status filter, like an old API) and fails the rest. */
function mockApi(library: unknown[] | 'error' = LIBRARY) {
  const urls: string[] = [];
  global.fetch = jest.fn((url: string) => {
    urls.push(url);
    if (url.includes('/api/user-books')) return library === 'error' ? json(500, {}) : json(200, library);
    if (url.endsWith('/api/genres')) return json(200, GENRES);
    // What the reading log form needs to open.
    const book = url.match(/\/api\/books\/([^/?]+)$/);
    if (book) {
      return json(200, {
        id: book[1], title: 'Dune', author: 'Frank Herbert', type: 'book', synopsis: null, coverUrl: null,
        pageCount: 600, publishedDate: null, avgRating: null, ratingCount: 0, genres: [],
      });
    }
    if (url.endsWith('/api/users/me')) return json(200, { id: 'u1', username: 'yo', displayName: 'Yo', stats: {} });
    if (url.includes('/api/reviews?')) return json(200, { items: [], total: 0, limit: 50, offset: 0 });
    return new Promise(() => {});
  }) as unknown as typeof fetch;
  return urls;
}

async function openList(filter: string) {
  await renderRouter('./app', { initialUrl: '/biblioteca' });
  await fireEvent.press(screen.getByText(filter));
}

describe('Mi biblioteca', () => {
  it("'Deseos lectores' lists the books the user wants to read, from the API", async () => {
    const urls = mockApi();
    await openList('Deseos lectores');

    expect(await screen.findByText('Rayuela')).toBeTruthy();
    expect(screen.getByText('El nombre de la rosa')).toBeTruthy();
    expect(screen.getAllByText('Quiero leerlo')).toHaveLength(2);
    expect(screen.queryByText('El principito')).toBeNull();
    expect(screen.queryByText('Dune')).toBeNull();
    expect(urls.some((u) => u.includes('/api/user-books'))).toBe(true);
    // The sample books are gone.
    expect(screen.queryByText('La sombra del viento')).toBeNull();
  });

  it("no longer offers 'Mis libros'", async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/biblioteca' });
    expect(screen.getByText('Deseos lectores')).toBeTruthy();
    expect(screen.queryByText('Mis libros')).toBeNull();
  });

  it("'En lectura' and 'Leídos' keep only their status", async () => {
    mockApi();
    await openList('En lectura');
    expect(await screen.findByText('Dune')).toBeTruthy();
    expect(screen.queryByText('El principito')).toBeNull();
    expect(screen.queryByText('Rayuela')).toBeNull();

    await fireEvent.press(screen.getByText('Leídos'));
    expect(await screen.findByText('El principito')).toBeTruthy();
    expect(screen.queryByText('Dune')).toBeNull();
  });

  it('says the search box looks in the library', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/biblioteca' });
    expect(screen.getByPlaceholderText('Buscar libro, autor o título en tu biblioteca...')).toBeTruthy();
  });

  it('searches by title or author', async () => {
    mockApi();
    await openList('Deseos lectores');
    await screen.findByText('Rayuela');
    await fireEvent.changeText(screen.getByLabelText('Buscar en mi biblioteca'), 'cortázar');
    expect(screen.getByText('Rayuela')).toBeTruthy();
    expect(screen.queryByText('El nombre de la rosa')).toBeNull();
  });

  it('opens the book page', async () => {
    mockApi();
    await openList('En lectura');
    await fireEvent.press(await screen.findByText('Dune'));
    expect(screen).toHavePathname(`/biblioteca/${id(2)}`);
  });

  it('says when the list is empty', async () => {
    mockApi([]);
    await openList('Leídos');
    expect(await screen.findByText('Todavía no hay libros aquí.')).toBeTruthy();
  });

  it('offers a retry when the library cannot be loaded', async () => {
    const urls = mockApi('error');
    await openList('En lectura');
    expect(await screen.findByText('No se pudo cargar tu biblioteca')).toBeTruthy();
    const before = urls.length;
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(urls.length).toBeGreaterThan(before);
  });
});

describe('Mis registros de lectura', () => {
  it('opens from Mi biblioteca', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/biblioteca' });
    expect(
      screen.getByText('«Consulta tus fechas, reseñas y valoraciones de lectura.»'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Mis registros de lectura' }));
    expect(screen).toHavePathname('/biblioteca/registros');
  });

  it('lists the logged readings with dates, rating and review, not the wishlist', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/biblioteca/registros' });

    expect(await screen.findByText('El principito')).toBeTruthy();
    expect(screen.getByText('Del 01/11/2026 al 20/11/2026')).toBeTruthy();
    expect(screen.getByText('Me ha encantado')).toBeTruthy();
    expect(screen.getByText('Me hizo pensar mucho.')).toBeTruthy();
    expect(screen.getByText('Dune')).toBeTruthy();
    expect(screen.getByText('Desde el 01/12/2026')).toBeTruthy();
    expect(screen.getByText('Sin valoración')).toBeTruthy();
    expect(screen.queryByText('Rayuela')).toBeNull();
  });

  it('says when there is nothing logged yet', async () => {
    mockApi([LIBRARY[2]]);
    await renderRouter('./app', { initialUrl: '/biblioteca/registros' });
    expect(await screen.findByText('Todavía no has registrado ninguna lectura.')).toBeTruthy();
  });

  it('opens a reading log to edit it, and comes back to the list', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/biblioteca/registros' });
    await fireEvent.press(await screen.findByText('Dune'));
    expect(screen).toHavePathname(`/biblioteca/${id(2)}/registro`);

    await fireEvent.press(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(screen).toHavePathname('/biblioteca/registros');
  });
});

describe('Mi biblioteca: géneros', () => {
  it('shows one card per genre of the books the user wants, is reading or has read', async () => {
    mockApi([
      ...LIBRARY,
      entry(5, 'Ensayo sobre la ceguera', 'José Saramago', 'abandoned', {}, ['ensayo']),
    ]);
    await renderRouter('./app', { initialUrl: '/biblioteca' });
    for (const name of ['Aventuras', 'Infantil', 'Ciencia ficción', 'Contemporánea', 'Novela histórica', 'Misterio']) {
      expect(await screen.findByLabelText(name)).toBeTruthy();
    }
    // Only an abandoned book has it, and no book is of poetry.
    expect(screen.queryByLabelText('Ensayo')).toBeNull();
    expect(screen.queryByLabelText('Poesía')).toBeNull();
  });

  it('tapping a genre lists only the books of that genre', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/biblioteca' });
    await fireEvent.press(await screen.findByLabelText('Novela histórica'));

    expect(await screen.findByText('El nombre de la rosa')).toBeTruthy();
    expect(screen.queryByText('El principito')).toBeNull();
    expect(screen.queryByText('Dune')).toBeNull();
  });

  it('leaves the abandoned books out of the genre', async () => {
    mockApi([
      ...LIBRARY,
      entry(5, 'La isla del tesoro', 'Robert Louis Stevenson', 'abandoned', {}, ['aventuras']),
    ]);
    await renderRouter('./app', { initialUrl: '/biblioteca' });
    await fireEvent.press(await screen.findByLabelText('Aventuras'));
    expect(await screen.findByText('El principito')).toBeTruthy();
    expect(screen.queryByText('La isla del tesoro')).toBeNull();
  });

  it("'Todos los géneros' goes back to the grid", async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/biblioteca' });
    await fireEvent.press(await screen.findByLabelText('Aventuras'));
    expect(await screen.findByText('El principito')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Todos los géneros'));
    expect(screen.queryByText('El principito')).toBeNull();
    expect(screen.getByLabelText('Ciencia ficción')).toBeTruthy();
  });

  it('«Volver» in the header closes the genre and stays in Mi biblioteca', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/inicio' });
    await act(async () => router.navigate('/biblioteca'));
    await fireEvent.press(await screen.findByLabelText('Aventuras'));
    expect(await screen.findByText('El principito')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(screen).toHavePathname('/biblioteca');
    expect(screen.queryByText('El principito')).toBeNull();
    expect(screen.getByLabelText('Ciencia ficción')).toBeTruthy();
  });

  it('says so when no book of the library has a genre yet', async () => {
    mockApi([entry(1, 'Sin género', 'Anónimo', 'want')]);
    await renderRouter('./app', { initialUrl: '/biblioteca' });
    expect(await screen.findByText('Los géneros de tus libros aparecerán aquí.')).toBeTruthy();
  });

  it('searches the genres by name', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/biblioteca' });
    await screen.findByLabelText('Aventuras');
    await fireEvent.changeText(screen.getByLabelText('Buscar en mi biblioteca'), 'ciencia');
    expect(screen.getByLabelText('Ciencia ficción')).toBeTruthy();
    expect(screen.queryByLabelText('Aventuras')).toBeNull();
  });

  it('searches within the chosen genre', async () => {
    mockApi([
      ...LIBRARY,
      entry(5, 'La isla del tesoro', 'Robert Louis Stevenson', 'want', {}, ['aventuras']),
    ]);
    await renderRouter('./app', { initialUrl: '/biblioteca' });
    await fireEvent.press(await screen.findByLabelText('Aventuras'));
    await screen.findByText('El principito');
    await fireEvent.changeText(screen.getByLabelText('Buscar en mi biblioteca'), 'stevenson');
    expect(screen.getByText('La isla del tesoro')).toBeTruthy();
    expect(screen.queryByText('El principito')).toBeNull();
  });
});


describe('Mi biblioteca: sin tope de 50 libros', () => {
  it('loads every page of the library', async () => {
    const all = Array.from({ length: 120 }, (_, i) => entry(i + 10, `Libro ${i + 1}`, 'Autor', 'want'));
    const pages: string[] = [];
    global.fetch = jest.fn((url: string) => {
      if (url.includes('/api/user-books?')) {
        const q = new URL(url, 'https://x').searchParams;
        const limit = Number(q.get('limit'));
        const offset = Number(q.get('offset') ?? 0);
        pages.push(`${offset}+${limit}`);
        return json(200, all.slice(offset, offset + limit));
      }
      return new Promise(() => {});
    }) as unknown as typeof fetch;
    await openList('Deseos lectores');

    expect(await screen.findByText('Libro 120')).toBeTruthy();
    expect(screen.getByText('Libro 1')).toBeTruthy();
    expect(pages).toEqual(['0+50', '50+50', '100+50']);
  });
});

describe('Mi biblioteca: recarga al volver', () => {
  const libraryRequests = (urls: string[]) => urls.filter((u) => /\/api\/user-books\?limit=/.test(u)).length;

  async function openAndComeBack() {
    await fireEvent.press(await screen.findByText('Dune'));
    expect(screen).toHavePathname(`/biblioteca/${id(2)}`);
    await act(async () => router.back());
    expect(screen).toHavePathname('/biblioteca');
  }

  afterEach(() => jest.restoreAllMocks());

  it('does not ask again when coming back right away with nothing changed', async () => {
    const urls = mockApi();
    await openList('En lectura');
    await screen.findByText('Dune');
    const before = libraryRequests(urls);

    await openAndComeBack();
    expect(libraryRequests(urls)).toBe(before);
  });

  it('asks again when something changed meanwhile', async () => {
    const urls = mockApi();
    await openList('En lectura');
    await fireEvent.press(await screen.findByText('Dune'));
    await screen.findByRole('button', { name: /Quiero leerlo|En mi lista|Leyendo/ });
    const before = libraryRequests(urls);
    // A change made elsewhere in the app, like saving a reading log.
    const { markDataChanged } = jest.requireActual('@/lib/dataVersion') as typeof import('@/lib/dataVersion');
    markDataChanged();

    await act(async () => router.back());
    expect(libraryRequests(urls)).toBe(before + 1);
  });

  it('asks again after a minute away', async () => {
    const urls = mockApi();
    await openList('En lectura');
    await screen.findByText('Dune');
    const before = libraryRequests(urls);
    const now = Date.now();
    await fireEvent.press(screen.getByText('Dune'));
    jest.spyOn(Date, 'now').mockReturnValue(now + 61_000);

    await act(async () => router.back());
    expect(libraryRequests(urls)).toBe(before + 1);
  });
});
