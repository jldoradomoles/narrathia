import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

jest.setTimeout(20000);

jest.mock('@react-native-community/datetimepicker', () => {
  const { View } = jest.requireActual('react-native');
  const Picker = (props: Record<string, unknown>) => <View {...props} />;
  return { __esModule: true, default: Picker, DateTimePickerAndroid: { open: jest.fn(), dismiss: jest.fn() } };
});

const id = (n: number) => `6f1c0f7e-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;

function entry(n: number, title: string, author: string, status: string, extra: Record<string, unknown> = {}) {
  return {
    id: `ub${n}`,
    status,
    currentPage: null,
    startDate: null,
    endDate: null,
    isFavorite: false,
    book: { id: id(n), title, author, type: 'book', coverUrl: null },
    review: null,
    ...extra,
  };
}

const LIBRARY = [
  entry(1, 'El principito', 'Antoine de Saint-Exupéry', 'finished', {
    startDate: '2026-11-01T00:00:00.000Z',
    endDate: '2026-11-20T00:00:00.000Z',
    review: { id: 'r1', rating: 4, body: 'Me hizo pensar mucho.' },
  }),
  entry(2, 'Dune', 'Frank Herbert', 'reading', { startDate: '2026-12-01T00:00:00.000Z' }),
  entry(3, 'Rayuela', 'Julio Cortázar', 'want'),
];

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
  it("'Mis libros' lists every book of the user's library from the API", async () => {
    const urls = mockApi();
    await openList('Mis libros');

    expect(await screen.findByText('El principito')).toBeTruthy();
    expect(screen.getByText('Dune')).toBeTruthy();
    expect(screen.getByText('Rayuela')).toBeTruthy();
    expect(screen.getByText('Leído')).toBeTruthy();
    expect(screen.getByText('Leyendo')).toBeTruthy();
    expect(screen.getByText('Quiero leerlo')).toBeTruthy();
    expect(urls.some((u) => u.includes('/api/user-books'))).toBe(true);
    // The sample books are gone.
    expect(screen.queryByText('La sombra del viento')).toBeNull();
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

  it('searches by title or author', async () => {
    mockApi();
    await openList('Mis libros');
    await screen.findByText('El principito');
    await fireEvent.changeText(screen.getByLabelText('Buscar en mi biblioteca'), 'cortázar');
    expect(screen.getByText('Rayuela')).toBeTruthy();
    expect(screen.queryByText('Dune')).toBeNull();
  });

  it('opens the book page', async () => {
    mockApi();
    await openList('Mis libros');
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
    await openList('Mis libros');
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
    await fireEvent.press(screen.getByRole('button', { name: 'Mis registros de lectura' }));
    expect(screen).toHavePathname('/biblioteca/registros');
  });

  it('lists the logged readings with dates, rating and review, not the wishlist', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/biblioteca/registros' });

    expect(await screen.findByText('El principito')).toBeTruthy();
    expect(screen.getByText('Del 01/11/2026 al 20/11/2026')).toBeTruthy();
    expect(screen.getByText('Me encantó')).toBeTruthy();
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
