import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { toIsoDay } from '@/lib/dates';
import { currentMonthKey } from '@/lib/diaryMonth';

jest.setTimeout(20000);

const item = (extra: Record<string, unknown>) => ({
  id: 'c1', title: 'Descubre un género', description: 'Lee un libro de un género diferente al habitual.',
  type: 'new_genre', audience: 'todos', isMonthly: true, art: 'books', reward: 2,
  target: 1, progress: 0, manual: false, status: 'active',
  ...extra,
});

const BOARD = {
  items: [
    item({}),
    item({ id: 'c2', title: 'La vuelta al mundo', description: 'Lee una historia ambientada en otro país o cultura.',
      type: 'manual', isMonthly: false, art: 'globe', reward: 3, manual: true }),
    item({ id: 'c3', title: 'Maratón lector', description: 'Termina 10 libros.', type: 'books_count',
      audience: 'expertos', isMonthly: false, art: 'stack', reward: 5, target: 10, progress: 4 }),
    item({ id: 'c4', title: 'Lectura compartida', description: 'Termina un libro que se haya leído en uno de tus clubs.',
      type: 'club_books', audience: 'club', isMonthly: false, art: 'club', reward: 3, status: 'completed', progress: 1 }),
  ],
};

const person = (rank: number, name: string, narras: number, isMe = false) => ({
  rank, id: `u${rank}`, username: name.toLowerCase(), displayName: name, avatarUrl: null, narras, isMe,
});

const RANKING = {
  items: [
    person(1, 'Álvaro T.', 1540),
    person(2, 'Martina L.', 1420),
    person(3, 'Irene S.', 1380),
    person(4, 'Javier M.', 1260),
    person(5, 'Clotilde R.', 1210),
    person(31, 'Yo', 12, true),
  ],
};

const json = (status: number, body?: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

type Sent = { url: string; method: string; body?: unknown };

function mockApi({ detail }: { detail?: unknown } = {}) {
  const sent: Sent[] = [];
  global.fetch = jest.fn((url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method ?? 'GET';
    sent.push({ url, method, body: init?.body ? JSON.parse(init.body) : undefined });
    if (url.includes('/api/challenge-board/c2/books')) return json(method === 'POST' ? 201 : 204, { ok: true });
    if (url.includes('/api/challenge-board/c2')) return json(200, detail);
    if (url.includes('/api/challenge-board')) return json(200, BOARD);
    if (url.includes('/api/ranking')) return json(200, RANKING);
    if (url.includes('/api/user-books')) {
      return json(200, [
        { id: 'ub1', status: 'finished', endDate: '2026-12-01', book: { id: 'b9', title: 'Shōgun', author: 'James Clavell' } },
        { id: 'ub2', status: 'reading', book: { id: 'b8', title: 'Dune', author: 'Frank Herbert' } },
      ]);
    }
    if (url.endsWith('/api/users/me')) return json(200, { id: 'u31', username: 'yo', displayName: 'Yo', stats: {} });
    return json(404, {});
  }) as unknown as typeof fetch;
  return sent;
}

describe('Retos', () => {
  it('lists the challenges for everyone, with their reward and progress', async () => {
    const sent = mockApi();
    await renderRouter('./app', { initialUrl: '/retos' });
    expect(screen.getByText('Retos Narrathia')).toBeTruthy();
    expect(screen.getByText('Elige un reto y disfruta leyendo')).toBeTruthy();
    expect(await screen.findByText('Descubre un género')).toBeTruthy();
    expect(screen.getByText('Reto mensual')).toBeTruthy();
    expect(screen.getByText('La vuelta al mundo')).toBeTruthy();
    expect(screen.getByText('+2')).toBeTruthy();
    expect(screen.getByText('+3')).toBeTruthy();
    expect(screen.getAllByText('0/1')).toHaveLength(2);
    expect(screen.queryByText('Maratón lector')).toBeNull();
    expect(sent.some((s) => s.url.includes(`/api/challenge-board?today=${toIsoDay(new Date())}`))).toBe(true);
  });

  it('filters by audience with the chips', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/retos' });
    await screen.findByText('Descubre un género');
    await fireEvent.press(screen.getByText('Lectores expertos'));
    expect(screen.getByText('Maratón lector')).toBeTruthy();
    expect(screen.getByText('4/10')).toBeTruthy();
    expect(screen.queryByText('Descubre un género')).toBeNull();
    await fireEvent.press(screen.getByText('Club de lectura'));
    expect(screen.getByText('Lectura compartida')).toBeTruthy();
    expect(screen.getByText('Completado')).toBeTruthy();
  });

  it('opens a manual challenge and adds a finished book to it', async () => {
    const sent = mockApi({ detail: { item: BOARD.items[1], books: [] } });
    await renderRouter('./app', { initialUrl: '/retos' });
    await fireEvent.press(await screen.findByText('La vuelta al mundo'));
    expect(await screen.findByText('Lee una historia ambientada en otro país o cultura.')).toBeTruthy();
    await fireEvent.press(await screen.findByText('Elegir libro'));
    // Only finished books can count.
    expect(await screen.findByText('Shōgun')).toBeTruthy();
    expect(screen.queryByText('Dune')).toBeNull();
    await fireEvent.press(screen.getByText('Shōgun'));
    const post = sent.find((s) => s.method === 'POST');
    expect(post?.url).toContain('/api/challenge-board/c2/books?today=');
    expect(post?.body).toEqual({ bookId: 'b9' });
  });

  it('lets the reader take a book out of a manual challenge', async () => {
    const sent = mockApi({
      detail: { item: { ...BOARD.items[1], progress: 1, status: 'completed' }, books: [{ id: 'b9', title: 'Shōgun', author: 'James Clavell', coverUrl: null }] },
    });
    await renderRouter('./app', { initialUrl: '/retos/c2' });
    expect(await screen.findByText('Shōgun')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Quitar Shōgun del reto'));
    expect(sent.some((s) => s.method === 'DELETE' && s.url.includes('/api/challenge-board/c2/books/b9?today='))).toBe(true);
  });
});

describe('Ranking', () => {
  it('shows the podium, the rest and the reader, with their Narras', async () => {
    const sent = mockApi();
    await renderRouter('./app', { initialUrl: '/retos?seccion=ranking' });
    expect(screen.getByText('Ranking Narrathia')).toBeTruthy();
    expect(await screen.findByText('Álvaro T.')).toBeTruthy();
    expect(screen.getByText('1.540')).toBeTruthy();
    expect(screen.getByText('Martina L.')).toBeTruthy();
    expect(screen.getByText('Irene S.')).toBeTruthy();
    expect(screen.getByText('Javier M.')).toBeTruthy();
    expect(screen.getByText('31')).toBeTruthy();
    expect(screen.getByText('Yo')).toBeTruthy();
    expect(screen.getByText('¿Cómo consigo Narras?')).toBeTruthy();
    expect(sent.some((s) => s.url.includes('/api/ranking?scope=general'))).toBe(true);
  });

  it('asks for the group and the month with the chips', async () => {
    const sent = mockApi();
    await renderRouter('./app', { initialUrl: '/retos?seccion=ranking' });
    await screen.findByText('Álvaro T.');
    await fireEvent.press(screen.getByText('Mi grupo'));
    await screen.findByText('Álvaro T.');
    expect(sent.some((s) => s.url.includes('/api/ranking?scope=group'))).toBe(true);
    await fireEvent.press(screen.getByText('Mensual'));
    await screen.findByText('Álvaro T.');
    expect(sent.some((s) => s.url.includes(`/api/ranking?scope=monthly&month=${currentMonthKey()}`))).toBe(true);
  });

  it('explains how to earn Narras', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/retos?seccion=ranking' });
    await fireEvent.press(screen.getByText('¿Cómo consigo Narras?'));
    expect(screen.getByText('Cada libro que terminas: +1')).toBeTruthy();
  });

  it('switches between challenges and ranking', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/retos' });
    await screen.findByText('Descubre un género');
    await fireEvent.press(screen.getByRole('button', { name: 'Ranking' }));
    expect(await screen.findByText('Ranking Narrathia')).toBeTruthy();
  });
});
