import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

jest.setTimeout(20000);

// The native picker does not exist in Jest: a plain View that keeps its callbacks as props.
jest.mock('@react-native-community/datetimepicker', () => {
  const { View } = jest.requireActual('react-native');
  const Picker = (props: Record<string, unknown>) => <View {...props} />;
  return { __esModule: true, default: Picker, DateTimePickerAndroid: { open: jest.fn(), dismiss: jest.fn() } };
});

const ID = '6f1c0f7e-0000-4000-8000-0000000000aa';

const BOOK = {
  id: ID,
  title: 'El principito',
  author: 'Antoine de Saint-Exupéry',
  type: 'book',
  synopsis: 'Un piloto averiado en el desierto.',
  coverUrl: null,
  pageCount: 96,
  publishedDate: '1943-04-06T00:00:00.000Z',
  avgRating: '4.80',
  ratingCount: 3,
  genres: [{ slug: 'clasicos', name: 'Clásico' }],
};

type Call = { method: string; url: string; body?: unknown };

const json = (status: number, body?: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

/** A small in-memory API: the user's library entry and review for the book change as the app writes. */
function mockApi({
  entry = null as Record<string, unknown> | null,
  review = null as Record<string, unknown> | null,
  failWrites = false,
} = {}) {
  const state = { entry, review };
  const writes: Call[] = [];
  global.fetch = jest.fn((url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(init.body) : undefined;
    if (method !== 'GET') {
      writes.push({ method, url, body });
      if (failWrites) return Promise.reject(new Error('offline'));
    }
    const reading = url.match(/\/api\/reading\/([^/?]+)$/);
    if (method === 'PUT' && reading) {
      const status = body.endDate ? 'finished' : 'reading';
      state.entry = { id: 'ub-new', ...state.entry, status, startDate: body.startDate, endDate: body.endDate, book: { id: ID } };
      if (body.rating !== null) state.review = { ...MY_REVIEW, ...state.review, rating: body.rating, body: body.body };
      return json(200, { entryId: state.entry.id, reviewId: body.rating !== null ? 'r' : null });
    }
    if (method === 'POST' && url.endsWith('/api/user-books')) {
      state.entry = { id: 'ub-new', status: body.status, startDate: null, endDate: null, book: { id: ID } };
      return json(201, { id: 'ub-new', bookId: ID, status: body.status });
    }
    if (method === 'PATCH' && url.includes('/api/user-books/')) {
      state.entry = { ...state.entry, ...body };
      return json(200, state.entry);
    }
    if (method === 'POST' && url.endsWith('/api/reviews')) {
      state.review = { id: 'r-new', ...body };
      return json(201, state.review);
    }
    if (method === 'PATCH' && url.includes('/api/reviews/')) {
      state.review = { ...state.review, ...body };
      return json(200, state.review);
    }
    if (url.endsWith('/api/users/me')) return json(200, ME);
    if (url.includes('/api/user-books?')) return json(200, state.entry ? [state.entry] : []);
    if (url.includes('/api/reviews?') && url.includes('mine=true')) {
      return json(200, { items: state.review ? [state.review] : [], total: state.review ? 1 : 0 });
    }
    if (url.includes('/api/reviews?')) return json(200, { items: [], total: 0, limit: 4, offset: 0 });
    if (url.endsWith(`/api/books/${ID}`)) return json(200, BOOK);
    return Promise.reject(new Error(`Unexpected request: ${method} ${url}`));
  }) as unknown as typeof fetch;
  return writes;
}

const ME = {
  id: 'u1',
  username: 'yo',
  displayName: 'Yo',
  bio: null,
  avatarUrl: null,
  level: null,
  stats: { booksRead: 0, toRead: 0 },
  favoriteGenres: [],
};

const MY_REVIEW = {
  id: 'r-1',
  rating: 4,
  body: 'Me hizo pensar mucho.',
  createdAt: '2026-11-21T00:00:00Z',
  user: { id: 'u1', username: 'yo', displayName: 'Yo', avatarUrl: null },
};

async function openLog() {
  await renderRouter('./app', { initialUrl: `/biblioteca/${ID}/registro` });
  await screen.findByText('Datos del libro');
}

/** Opens a date field and picks a day in the (mocked) native picker. */
async function pickDate(label: string, date: Date) {
  await fireEvent.press(screen.getByRole('button', { name: label }));
  const picker = await screen.findByTestId('date-picker');
  await act(async () => {
    (picker.props.onValueChange as (e: unknown, d: Date) => void)({}, date);
  });
  await fireEvent.press(screen.getByRole('button', { name: 'Listo' }));
}

describe('Registro de lectura', () => {
  it('opens from the book page', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: `/biblioteca/${ID}` });

    await fireEvent.press(await screen.findByRole('button', { name: 'Registrar mi lectura' }));

    expect(screen).toHavePathname(`/biblioteca/${ID}/registro`);
    expect(await screen.findByText('Datos del libro')).toBeTruthy();
  });

  it('shows the book data and the five rating levels', async () => {
    mockApi();
    await openLog();

    expect(screen.getByText('Registro de lectura')).toBeTruthy();
    expect(screen.getByText('El principito')).toBeTruthy();
    expect(screen.getByText('Antoine de Saint-Exupéry')).toBeTruthy();
    expect(screen.getByText('Clásico')).toBeTruthy();
    expect(screen.getByText('96')).toBeTruthy();
    expect(screen.getByText('Reseña personal')).toBeTruthy();
    expect(screen.getByText('¿Qué te ha parecido esta lectura?')).toBeTruthy();
    for (const level of ['No me ha gustado', 'No es para mí', 'Me ha gustado', 'Me ha encantado', 'Inolvidable']) {
      expect(screen.getByRole('radio', { name: new RegExp(`^${level}`) })).toBeTruthy();
    }
    expect(screen.queryByText(/Premio/)).toBeNull();
    expect(screen.queryByText(/Personajes/)).toBeNull();
  });

  it('draws each rating level with its own illustration, which already carries its label and stars', async () => {
    mockApi();
    await openLog();
    for (const rating of [1, 2, 3, 4, 5]) {
      // Hidden from screen readers: the radio already says the level.
      expect(screen.getByTestId(`rating-art-${rating}`, { includeHiddenElements: true })).toBeTruthy();
    }
    // The label is inside the picture, not drawn again as text.
    expect(screen.queryByText('Inolvidable')).toBeNull();
    expect(screen.queryByText('No me ha gustado')).toBeNull();
  });

  it('saves a finished reading with its review and goes back to the book', async () => {
    const writes = mockApi();
    await openLog();

    await pickDate('Fecha de inicio', new Date(2026, 10, 2));
    await pickDate('Fecha de fin', new Date(2026, 10, 20));
    expect(screen.getByText('02/11/2026')).toBeTruthy();
    expect(screen.getByText('20/11/2026')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Reseña personal'), 'Una joya.');
    await fireEvent.press(screen.getByRole('radio', { name: /^Inolvidable/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar registro' }));

    expect(await screen.findByRole('button', { name: 'Leído' })).toBeTruthy();
    expect(screen).toHavePathname(`/biblioteca/${ID}`);
    expect(writes).toEqual([
      {
        method: 'PUT',
        url: expect.stringMatching(new RegExp(`/api/reading/${ID}$`)),
        body: { startDate: '2026-11-02', endDate: '2026-11-20', rating: 5, body: 'Una joya.' },
      },
    ]);
  });

  it('updates the open book page after saving', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: `/biblioteca/${ID}` });
    expect(await screen.findByRole('button', { name: 'Quiero leerlo' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar mi lectura' }));
    await screen.findByText('Datos del libro');

    await pickDate('Fecha de inicio', new Date(2026, 10, 2));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar registro' }));

    expect(await screen.findByRole('button', { name: 'Leyendo' })).toBeTruthy();
    expect(screen).toHavePathname(`/biblioteca/${ID}`);
  });

  it('fills in a previous record and updates it', async () => {
    const writes = mockApi({
      entry: { id: 'ub-1', status: 'reading', startDate: '2026-11-02T00:00:00.000Z', endDate: null, book: { id: ID } },
      review: MY_REVIEW,
    });
    await openLog();

    expect(await screen.findByText('02/11/2026')).toBeTruthy();
    expect(screen.getByDisplayValue('Me hizo pensar mucho.')).toBeTruthy();
    expect(screen.getByRole('radio', { name: /^Me ha encantado/ })).toBeSelected();

    await fireEvent.press(screen.getByRole('button', { name: 'Guardar registro' }));

    expect(await screen.findByRole('button', { name: 'Leyendo' })).toBeTruthy();
    expect(writes).toEqual([
      {
        method: 'PUT',
        url: expect.stringMatching(new RegExp(`/api/reading/${ID}$`)),
        body: { startDate: '2026-11-02', endDate: null, rating: 4, body: 'Me hizo pensar mucho.' },
      },
    ]);
  });

  it('starts with an empty review, with no text in it', async () => {
    mockApi();
    await openLog();

    const input = screen.getByLabelText('Reseña personal');
    expect(input.props.value).toBe('');
    expect(input.props.placeholder).toBeUndefined();
  });

  it("ignores another reader's review (an API without mine=true sends them all)", async () => {
    const writes = mockApi({
      review: { ...MY_REVIEW, id: 'r-other', body: 'Una historia sobre Macondo.', user: { ...MY_REVIEW.user, id: 'u2' } },
    });
    await openLog();

    expect(screen.getByLabelText('Reseña personal').props.value).toBe('');
    expect(screen.getByRole('radio', { name: /^Me ha encantado/ })).not.toBeSelected();

    await fireEvent.press(screen.getByRole('radio', { name: /^Me ha gustado/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar registro' }));
    await screen.findByRole('button', { name: 'Leyendo' });
    // One request: the API saves the review of whoever is signed in, never someone else's.
    expect(writes.map((w) => `${w.method} ${w.url.replace(/^.*\/api/, '/api')}`)).toEqual([`PUT /api/reading/${ID}`]);
  });

  it('asks for a rating before saving a written review', async () => {
    const writes = mockApi();
    await openLog();

    await fireEvent.changeText(screen.getByLabelText('Reseña personal'), 'Sin nota.');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar registro' }));

    expect(await screen.findByText('Elige tu valoración para guardar la reseña.')).toBeTruthy();
    expect(writes).toEqual([]);
  });

  it('rejects an end date before the start date', async () => {
    const writes = mockApi();
    await openLog();

    await pickDate('Fecha de inicio', new Date(2026, 10, 20));
    await pickDate('Fecha de fin', new Date(2026, 10, 2));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar registro' }));

    expect(await screen.findByText('La fecha de fin no puede ser anterior a la de inicio.')).toBeTruthy();
    expect(writes).toEqual([]);
  });

  it('goes back without saving on Cancelar', async () => {
    const writes = mockApi();
    await renderRouter('./app', { initialUrl: `/biblioteca/${ID}` });
    await fireEvent.press(await screen.findByRole('button', { name: 'Registrar mi lectura' }));
    await screen.findByText('Datos del libro');

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen).toHavePathname(`/biblioteca/${ID}`);
    expect(writes).toEqual([]);
  });

  it('stays on the form when saving fails', async () => {
    mockApi({ failWrites: true });
    await openLog();

    await fireEvent.press(screen.getByRole('radio', { name: /^Me ha gustado/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar registro' }));

    expect(await screen.findByText('No se pudo guardar el registro. Inténtalo de nuevo.')).toBeTruthy();
    expect(screen).toHavePathname(`/biblioteca/${ID}/registro`);
  });
});
