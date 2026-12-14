import { StyleSheet } from 'react-native';
import { fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';

jest.setTimeout(15000);

const ID = '6f1c0f7e-0000-4000-8000-0000000000aa';

const BOOK = {
  id: ID,
  title: 'El principito',
  author: 'Antoine de Saint-Exupéry',
  type: 'book',
  isbn: null,
  synopsis: 'Un piloto averiado en el desierto conoce a un pequeño príncipe.',
  coverUrl: null,
  pageCount: 96,
  publishedDate: '1943-04-06T00:00:00.000Z',
  publisher: null,
  language: 'es',
  avgRating: '4.80',
  ratingCount: 1264,
  createdAt: '2026-12-01T00:00:00Z',
  genres: [{ slug: 'clasicos', name: 'Clásico' }],
};

const reviewer = (n: number, name: string, body: string | null) => ({
  id: `r${n}`,
  rating: 5,
  body,
  startDate: null,
  endDate: null,
  createdAt: '2026-12-01T00:00:00Z',
  user: { id: `u${n}`, username: `user${n}`, displayName: name, avatarUrl: 'preset:avatar-1' },
});

const RATERS = [
  reviewer(1, 'Irene S.', 'Un libro corto, pero lleno de grandes enseñanzas.'),
  reviewer(2, 'Pablo', null),
  reviewer(3, 'Lucía', null),
  reviewer(4, 'Marta', null),
];
const OPINION = {
  ...reviewer(1, 'Irene S.', 'Un libro corto, pero lleno de grandes enseñanzas.'),
  rating: 4,
};

const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });
const page = (items: unknown[], total = items.length) => ({ items, total, limit: 4, offset: 0 });

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

const ENTRY = { id: 'ub-1', status: 'want', currentPage: null, isFavorite: false, book: { id: ID } };

function mockApi({
  book = BOOK as Record<string, unknown>,
  raters = page(RATERS, 1264),
  opinions = page([OPINION], 286),
  entries = [] as unknown[],
  write,
}: {
  book?: Record<string, unknown>;
  raters?: unknown;
  opinions?: unknown;
  /** What GET /api/user-books?bookId=… answers: the user's entry for this book, if any. */
  entries?: unknown[];
  /** Answers POST and DELETE on /api/user-books. */
  write?: (method: string, url: string) => Promise<unknown>;
} = {}) {
  const fetchMock = jest.fn((url: string, init?: { method?: string }) => {
    const method = init?.method ?? 'GET';
    if (url.includes('/api/user-books') && method !== 'GET') {
      return write ? write(method, url) : Promise.reject(new Error('Unexpected write'));
    }
    if (url.includes(`/api/user-books?bookId=${ID}`)) return ok(entries);
    if (url.includes('/api/reviews?') && url.includes('withText=true')) return ok(opinions);
    if (url.includes('/api/reviews?')) return ok(raters);
    if (url.endsWith(`/api/books/${ID}`)) return ok(book);
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

async function open() {
  await renderRouter('./app', { initialUrl: `/biblioteca/${ID}` });
}

describe('Ficha del libro', () => {
  it('shows the book data', async () => {
    mockApi();
    await open();

    expect(await screen.findByText('El principito')).toBeTruthy();
    expect(screen.getByText('Ficha del libro')).toBeTruthy();
    expect(screen.getByText('Antoine de Saint-Exupéry')).toBeTruthy();
    expect(screen.getByText('Clásico')).toBeTruthy();
    expect(screen.getByText('96 páginas')).toBeTruthy();
    expect(screen.getByText('Publicado en 1943')).toBeTruthy();
    expect(screen.queryByText(/^Premio/)).toBeNull();
    expect(screen.getByText('Sinopsis')).toBeTruthy();
    expect(screen.getByText('Un piloto averiado en el desierto conoce a un pequeño príncipe.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Compartir' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Añadir a favoritos' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Registrar mi lectura' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Quiero leerlo' })).toBeTruthy();
  });

  it('shows the Narrathia rating with the latest readers who rated it', async () => {
    mockApi();
    await open();

    expect(await screen.findByText('Valoración en Narrathia')).toBeTruthy();
    expect(screen.getByText('4,8')).toBeTruthy();
    expect(screen.getByText('/ 5')).toBeTruthy();
    expect(screen.getByText('(1.264 valoraciones)')).toBeTruthy();
    expect(await screen.findByLabelText('Avatar de Pablo')).toBeTruthy();
    expect(screen.getByLabelText('Avatar de Marta')).toBeTruthy();
    expect(screen.getByText('+1,3 K')).toBeTruthy();
  });

  it('shows the latest community opinion and how many there are', async () => {
    mockApi();
    await open();

    expect(await screen.findByText('Opiniones de la comunidad')).toBeTruthy();
    const opinion = await screen.findByTestId('latest-opinion');
    expect(within(opinion).getByText('Irene S.')).toBeTruthy();
    expect(within(opinion).getByText('Un libro corto, pero lleno de grandes enseñanzas.')).toBeTruthy();
    expect(within(opinion).getByLabelText('4 de 5 estrellas')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ver todas las opiniones (286)' })).toBeTruthy();
  });

  it('invites the first rating and opinion on a book nobody has rated', async () => {
    mockApi({ book: { ...BOOK, avgRating: null, ratingCount: 0 }, raters: page([]), opinions: page([]) });
    await open();

    expect(await screen.findByText('Sin valoraciones todavía')).toBeTruthy();
    expect(await screen.findByText('Todavía no hay opiniones. ¡Sé la primera persona en opinar!')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Ver todas las opiniones/ })).toBeNull();
  });

  it('leaves out the facts the catalogue does not have', async () => {
    mockApi({ book: { ...BOOK, pageCount: null, publishedDate: null, genres: [] } });
    await open();

    expect(await screen.findByText('El principito')).toBeTruthy();
    expect(screen.queryByText(/páginas$/)).toBeNull();
    expect(screen.queryByText(/^Publicado en/)).toBeNull();
    expect(screen.queryByText(/^Premio/)).toBeNull();
  });
});

describe('Quiero leerlo', () => {
  it('keeps the same height as Registrar mi lectura', async () => {
    mockApi();
    await open();

    const wishlist = StyleSheet.flatten((await screen.findByRole('button', { name: 'Quiero leerlo' })).props.style);
    const primary = StyleSheet.flatten(screen.getByRole('button', { name: 'Registrar mi lectura' }).props.style);
    expect(wishlist.height).toBe(primary.height);
    // In its column, flex would shrink the button to its text and ignore that height.
    expect(wishlist.flex).toBeUndefined();
  });

  const created = (status = 201) =>
    Promise.resolve({ ok: true, status, json: () => Promise.resolve({ ...ENTRY, bookId: ID }) });
  const noContent = () => Promise.resolve({ ok: true, status: 204, json: () => Promise.reject(new Error('no body')) });

  it('adds the book to the reading wishlist', async () => {
    const fetchMock = mockApi({ write: () => created() });
    await open();

    await fireEvent.press(await screen.findByRole('button', { name: 'Quiero leerlo' }));

    expect(await screen.findByRole('button', { name: 'En mi lista' })).toBeTruthy();
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(post?.[0]).toMatch(/\/api\/user-books$/);
    expect(JSON.parse((post?.[1] as { body: string }).body)).toEqual({ bookId: ID, status: 'want' });
    expect((post?.[1] as { headers: Record<string, string> }).headers.Authorization).toBe('Bearer test-token');
  });

  it('shows a book already in the list and lets the user take it out', async () => {
    const fetchMock = mockApi({ entries: [ENTRY], write: () => noContent() });
    await open();

    await fireEvent.press(await screen.findByRole('button', { name: 'En mi lista' }));

    expect(await screen.findByRole('button', { name: 'Quiero leerlo' })).toBeTruthy();
    const del = fetchMock.mock.calls.find(([, init]) => init?.method === 'DELETE');
    expect(del?.[0]).toMatch(/\/api\/user-books\/ub-1$/);
  });

  it('ignores the entries of other books (an API without the bookId filter sends the whole list)', async () => {
    mockApi({
      entries: [
        { ...ENTRY, id: 'ub-9', book: { id: 'otro-libro' } },
        { ...ENTRY, id: 'ub-8', status: 'reading', book: { id: 'otro-mas' } },
      ],
    });
    await open();

    expect(await screen.findByRole('button', { name: 'Quiero leerlo' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'En mi lista' })).toBeNull();
  });

  it('finds the book among the whole list', async () => {
    mockApi({ entries: [{ ...ENTRY, id: 'ub-9', book: { id: 'otro-libro' } }, ENTRY] });
    await open();

    expect(await screen.findByRole('button', { name: 'En mi lista' })).toBeTruthy();
  });

  it('does not offer the wishlist for a book the user is already reading', async () => {
    mockApi({ entries: [{ ...ENTRY, status: 'reading' }] });
    await open();

    const button = await screen.findByRole('button', { name: 'Leyendo' });
    expect(button).toBeDisabled();
  });

  it('says so when the book cannot be added', async () => {
    mockApi({ write: () => Promise.reject(new Error('offline')) });
    await open();

    await fireEvent.press(await screen.findByRole('button', { name: 'Quiero leerlo' }));

    expect(await screen.findByText('No se pudo guardar. Inténtalo de nuevo.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Quiero leerlo' })).toBeTruthy();
  });
});
