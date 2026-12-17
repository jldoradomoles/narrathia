import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

jest.setTimeout(20000);

const mockConfirm = jest.fn(async () => true);
jest.mock('@/lib/confirm', () => ({ confirmAction: () => mockConfirm() }));

const ME = {
  id: 'a1', username: 'admin', displayName: 'Ada Admin', bio: null, avatarUrl: null,
  level: null, stats: { booksRead: 0, toRead: 0 }, favoriteGenres: [],
  role: 'admin', bannedAt: null, banReason: null,
};

const json = (status: number, body?: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) });
const page = (items: unknown[]) => json(200, { items, total: items.length, limit: 20, offset: 0 });

type Sent = { url: string; method: string; body: unknown };
type Route = (url: string, method: string, body: unknown) => Promise<unknown> | undefined;

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
  mockConfirm.mockClear();
});

/** Mocks the API: `routes` answer first, then the profile and empty lists. */
function mockApi(me: Record<string, unknown> = ME, routes: Route = () => undefined) {
  const sent: Sent[] = [];
  global.fetch = jest.fn((url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const body = init.body ? JSON.parse(init.body as string) : undefined;
    sent.push({ url, method, body });
    const answer = routes(url, method, body);
    if (answer) return answer;
    if (url.endsWith('/api/users/me')) return json(200, me);
    if (url.includes('/api/user-challenges')) return json(200, { items: [], total: 0 });
    if (url.includes('/api/genres')) return json(200, []);
    if (url.includes('/api/posts?')) return page([]);
    if (url.includes('/api/admin/')) return page([]);
    return Promise.reject(new Error(`Unexpected request: ${method} ${url}`));
  }) as unknown as typeof fetch;
  return sent;
}

describe('admin panel entry', () => {
  it('shows admins the way into the panel and its sections', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/perfil' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Panel de administración' }));
    for (const section of ['Mensajes y comentarios', 'Retos de la comunidad', 'Usuarios', 'Libros', 'Historial']) {
      expect(await screen.findByRole('button', { name: new RegExp(section) })).toBeTruthy();
    }
  });

  it('hides it from readers and keeps them out of the panel', async () => {
    mockApi({ ...ME, role: 'user' });
    await renderRouter('./app', { initialUrl: '/perfil' });
    await screen.findByText('Ada Admin');
    expect(screen.queryByRole('button', { name: 'Panel de administración' })).toBeNull();
    await renderRouter('./app', { initialUrl: '/perfil/admin' });
    expect(await screen.findByText('No tienes acceso a esta sección')).toBeTruthy();
  });
});

describe('read-only ban', () => {
  it('tells a banned reader in their profile, with the reason', async () => {
    mockApi({ ...ME, role: 'user', bannedAt: '2026-12-17T10:00:00Z', banReason: 'Mensajes ofensivos' });
    await renderRouter('./app', { initialUrl: '/perfil' });
    expect(await screen.findByText('Tu cuenta está en modo solo lectura')).toBeTruthy();
    expect(screen.getByText(/Mensajes ofensivos/)).toBeTruthy();
  });

  it('explains why the forum refuses their message', async () => {
    mockApi({ ...ME, role: 'user', bannedAt: '2026-12-17T10:00:00Z' }, (url, method) =>
      method === 'POST' && url.endsWith('/api/posts') ? json(403, { error: 'banned' }) : undefined);
    await renderRouter('./app', { initialUrl: '/comunidad' });
    await fireEvent.changeText(await screen.findByPlaceholderText('Escribe un mensaje...'), 'Hola');
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar mensaje' }));
    expect(await screen.findByText('Tu cuenta está en modo solo lectura')).toBeTruthy();
  });
});

describe('admin history', () => {
  it('lists what each admin did', async () => {
    mockApi(ME, (url) =>
      url.includes('/api/admin/actions')
        ? page([{
            id: 'x1', action: 'edit_book', targetType: 'book', targetId: 'b1', details: { title: 'Rayuela', fields: ['pageCount'] },
            createdAt: '2026-12-17T12:00:00Z', admin: { id: 'a1', username: 'admin', displayName: 'Ada Admin' },
          }])
        : undefined);
    await renderRouter('./app', { initialUrl: '/perfil/admin/historial' });
    expect(await screen.findByText('Editó un libro')).toBeTruthy();
    expect(screen.getByText(/Rayuela/)).toBeTruthy();
    expect(screen.getByText(/Ada Admin/)).toBeTruthy();
  });
});

