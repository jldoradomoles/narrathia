import { Alert, type AlertButton } from 'react-native';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { pickImage } from '@/lib/imagePicker';

jest.setTimeout(20000);

jest.mock('@/lib/imagePicker', () => ({ pickImage: jest.fn() }));
const mockPick = pickImage as jest.Mock;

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


const P1 = {
  id: 'p1', title: 'Hola', content: 'Mensaje ofensivo', imageUrl: null, createdAt: '2026-12-17T10:00:00Z',
  commentCount: 2, club: null, user: { id: 'u2', username: 'troll', displayName: 'Troll' },
};
const C1 = {
  id: 'c1', content: 'Comentario feo', createdAt: '2026-12-17T11:00:00Z',
  post: { id: 'p9', title: null, excerpt: 'Otro mensaje' }, user: { id: 'u2', username: 'troll', displayName: 'Troll' },
};
const CH1 = {
  id: 'ch1', title: 'Reto de spam', description: 'Compra aquí', createdAt: '2026-12-01T10:00:00Z',
  startsOn: '2026-12-01', endsOn: '2026-12-31', imageUrl: null, completedCount: 0,
  creator: { id: 'u2', username: 'troll', displayName: 'Troll' },
};

describe('content moderation', () => {
  it('deletes a post after confirming and takes it off the list', async () => {
    const sent = mockApi(ME, (url, method) => {
      if (method === 'GET' && url.includes('/api/admin/posts?')) return page([P1]);
      if (method === 'DELETE') return json(204);
      return undefined;
    });
    await renderRouter('./app', { initialUrl: '/perfil/admin/contenido' });
    expect(await screen.findByText('Mensaje ofensivo')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Borrar mensaje de Troll' }));
    await waitFor(() => expect(screen.queryByText('Mensaje ofensivo')).toBeNull());
    expect(mockConfirm).toHaveBeenCalled();
    expect(sent.some((s) => s.method === 'DELETE' && s.url.endsWith('/api/admin/posts/p1'))).toBe(true);
  });

  it('keeps the post when the admin cancels', async () => {
    mockConfirm.mockResolvedValueOnce(false);
    const sent = mockApi(ME, (url, method) => (method === 'GET' && url.includes('/api/admin/posts?') ? page([P1]) : undefined));
    await renderRouter('./app', { initialUrl: '/perfil/admin/contenido' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Borrar mensaje de Troll' }));
    expect(screen.getByText('Mensaje ofensivo')).toBeTruthy();
    expect(sent.some((s) => s.method === 'DELETE')).toBe(false);
  });

  it('lists and deletes comments', async () => {
    const sent = mockApi(ME, (url, method) => {
      if (method === 'GET' && url.includes('/api/admin/comments?')) return page([C1]);
      if (method === 'DELETE') return json(204);
      return undefined;
    });
    await renderRouter('./app', { initialUrl: '/perfil/admin/contenido' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Comentarios' }));
    expect(await screen.findByText('Comentario feo')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Borrar comentario de Troll' }));
    await waitFor(() => expect(sent.some((s) => s.method === 'DELETE' && s.url.endsWith('/api/admin/comments/c1'))).toBe(true));
  });

  it('searches as the admin types', async () => {
    const sent = mockApi();
    await renderRouter('./app', { initialUrl: '/perfil/admin/contenido' });
    await fireEvent.changeText(await screen.findByPlaceholderText('Buscar por texto o usuario'), 'troll');
    await waitFor(() => expect(sent.some((s) => s.url.includes('/api/admin/posts?q=troll'))).toBe(true));
  });
});

describe('challenge moderation', () => {
  it('deletes a community challenge', async () => {
    const sent = mockApi(ME, (url, method) => {
      if (method === 'GET' && url.includes('/api/admin/challenges?')) return page([CH1]);
      if (method === 'DELETE') return json(204);
      return undefined;
    });
    await renderRouter('./app', { initialUrl: '/perfil/admin/retos' });
    expect(await screen.findByText('Reto de spam')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Borrar reto Reto de spam' }));
    await waitFor(() => expect(screen.queryByText('Reto de spam')).toBeNull());
    expect(sent.some((s) => s.method === 'DELETE' && s.url.endsWith('/api/admin/challenges/ch1'))).toBe(true);
  });
});

describe('users and bans', () => {
  const U2 = {
    id: 'u2', username: 'lector', displayName: 'Lector Uno', avatarUrl: null, role: 'user',
    bannedAt: null, createdAt: '2026-11-01T10:00:00Z',
  };
  const DETAIL = { ...U2, banReason: null, counts: { posts: 4, comments: 7, booksRead: 12, clubs: 2, challenges: 1 } };

  it('lists users and marks the banned ones', async () => {
    mockApi(ME, (url) =>
      url.includes('/api/admin/users?') ? page([U2, { ...U2, id: 'u3', username: 'malo', displayName: 'Malo', bannedAt: '2026-12-10T10:00:00Z' }]) : undefined);
    await renderRouter('./app', { initialUrl: '/perfil/admin/usuarios' });
    expect(await screen.findByText('@lector')).toBeTruthy();
    expect(screen.getByText('Baneado')).toBeTruthy();
  });

  it('shows only banned users with the filter', async () => {
    const sent = mockApi();
    await renderRouter('./app', { initialUrl: '/perfil/admin/usuarios' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Solo baneados' }));
    await waitFor(() => expect(sent.some((s) => s.url.includes('/api/admin/users?banned=1'))).toBe(true));
  });

  it('bans a user with a reason', async () => {
    const sent = mockApi(ME, (url, method) => {
      if (method === 'GET' && url.endsWith('/api/admin/users/u2')) return json(200, DETAIL);
      if (method === 'PUT' && url.endsWith('/api/admin/users/u2/ban')) return json(200, { ...DETAIL, bannedAt: '2026-12-17T12:00:00Z', banReason: 'spam' });
      return undefined;
    });
    await renderRouter('./app', { initialUrl: '/perfil/admin/usuarios/u2' });
    expect(await screen.findByText('Lector Uno')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    await fireEvent.changeText(screen.getByPlaceholderText('Motivo (opcional)'), 'spam');
    await fireEvent.press(screen.getByRole('button', { name: 'Banear' }));
    expect(await screen.findByRole('button', { name: 'Quitar baneo' })).toBeTruthy();
    expect(sent.find((s) => s.method === 'PUT')?.body).toEqual({ reason: 'spam' });
  });

  it('keeps the activity when the ban answer leaves it out', async () => {
    // A deployment older than the fix answers the ban without counts.
    const { counts: _, ...withoutCounts } = DETAIL;
    mockApi(ME, (url, method) => {
      if (method === 'GET' && url.endsWith('/api/admin/users/u2')) return json(200, DETAIL);
      if (method === 'PUT' && url.endsWith('/api/admin/users/u2/ban')) return json(200, { ...withoutCounts, bannedAt: '2026-12-17T12:00:00Z' });
      return undefined;
    });
    await renderRouter('./app', { initialUrl: '/perfil/admin/usuarios/u2' });
    expect(await screen.findByText('Lector Uno')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Banear' }));
    expect(await screen.findByRole('button', { name: 'Quitar baneo' })).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
  });

  it('lifts a ban', async () => {
    const sent = mockApi(ME, (url, method) => {
      if (method === 'GET' && url.endsWith('/api/admin/users/u2')) return json(200, { ...DETAIL, bannedAt: '2026-12-17T12:00:00Z', banReason: 'spam' });
      if (method === 'DELETE' && url.endsWith('/api/admin/users/u2/ban')) return json(200, DETAIL);
      return undefined;
    });
    await renderRouter('./app', { initialUrl: '/perfil/admin/usuarios/u2' });
    expect(await screen.findByText(/spam/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Quitar baneo' }));
    expect(await screen.findByRole('button', { name: 'Banear' })).toBeTruthy();
    expect(sent.some((s) => s.method === 'DELETE')).toBe(true);
  });

  it('offers no ban for another admin', async () => {
    mockApi(ME, (url) => (url.endsWith('/api/admin/users/u2') ? json(200, { ...DETAIL, role: 'admin' }) : undefined));
    await renderRouter('./app', { initialUrl: '/perfil/admin/usuarios/u2' });
    expect(await screen.findByText('Lector Uno')).toBeTruthy();
    expect(screen.getByText('Es administrador: no se puede banear.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Banear' })).toBeNull();
  });
});

describe('catalogue books', () => {
  const BLOB = 'https://abc123.public.blob.vercel-storage.com';
  const B1 = {
    id: 'b1', title: 'Rayuela', author: 'Julio Cortázar', type: 'book', isbn: null, synopsis: null,
    coverUrl: null, pageCount: null, publishedDate: '1963-06-28', publisher: null, language: 'es',
    genres: [{ slug: 'clasicos', name: 'Clásicos' }], missing: ['cover', 'pages', 'synopsis', 'publisher', 'isbn'],
  };
  const DETAIL = { ...B1, avgRating: null, ratingCount: 0, createdAt: '2026-12-01T10:00:00Z' };
  const GENRES = [{ id: 1, slug: 'clasicos', name: 'Clásicos' }, { id: 2, slug: 'fantasia', name: 'Fantasía' }];

  let alertSpy: jest.SpyInstance;
  beforeEach(() => {
    mockPick.mockReset();
    mockPick.mockResolvedValue({ status: 'picked', image: { uri: 'file:///c.jpg', base64: '/9j/AAAA' } });
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });
  afterEach(() => alertSpy.mockRestore());

  const bookRoutes = (patch: () => Promise<unknown> = () => json(200, DETAIL)): Route => (url, method) => {
    if (url.includes('/api/genres')) return json(200, GENRES);
    if (method === 'GET' && url.endsWith('/api/books/b1')) return json(200, DETAIL);
    if (method === 'PATCH' && url.endsWith('/api/admin/books/b1')) return patch();
    if (method === 'POST' && url.endsWith('/api/uploads')) return json(200, { url: `${BLOB}/book-cover/new.jpg` });
    if (method === 'GET' && url.includes('/api/admin/books?')) return page([B1]);
    return undefined;
  };

  it('filters by what books lack and says what each one misses', async () => {
    const sent = mockApi(ME, bookRoutes());
    await renderRouter('./app', { initialUrl: '/perfil/admin/libros' });
    for (const label of ['Todo', 'Sin portada', 'Sin páginas', 'Sin sinopsis', 'Sin editorial', 'Sin género', 'Sin ISBN']) {
      expect(await screen.findByRole('button', { name: label })).toBeTruthy();
    }
    expect(await screen.findByText('Falta: portada, páginas, sinopsis, editorial, ISBN')).toBeTruthy();
    expect(sent.some((s) => s.url.includes('/api/admin/books?missing=any'))).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Sin portada' }));
    await waitFor(() => expect(sent.some((s) => s.url.includes('/api/admin/books?missing=cover'))).toBe(true));
  });

  it('saves only the fields that changed', async () => {
    const sent = mockApi(ME, bookRoutes());
    await renderRouter('./app', { initialUrl: '/perfil/admin/libros/b1' });
    await fireEvent.changeText(await screen.findByLabelText('Páginas'), '320');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByText('Cambios guardados')).toBeTruthy();
    expect(sent.find((s) => s.method === 'PATCH')?.body).toEqual({ pageCount: 320 });
  });

  it('uploads a new cover before saving it', async () => {
    const sent = mockApi(ME, bookRoutes());
    await renderRouter('./app', { initialUrl: '/perfil/admin/libros/b1' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Añadir portada' }));
    const buttons = alertSpy.mock.calls.at(-1)![2] as AlertButton[];
    buttons.find((b) => b.text === 'Elegir de la galería')!.onPress?.();
    await waitFor(() => expect(mockPick).toHaveBeenCalled());
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await screen.findByText('Cambios guardados');
    expect(sent.find((s) => s.url.endsWith('/api/uploads'))?.body).toEqual({ kind: 'book-cover', data: '/9j/AAAA' });
    expect(sent.find((s) => s.method === 'PATCH')?.body).toEqual({ coverUrl: `${BLOB}/book-cover/new.jpg` });
  });

  it('explains when another book has the ISBN', async () => {
    mockApi(ME, bookRoutes(() => json(409, { error: 'Another book has that ISBN' })));
    await renderRouter('./app', { initialUrl: '/perfil/admin/libros/b1' });
    await fireEvent.changeText(await screen.findByLabelText('ISBN'), '9788420412146');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByText('Ese ISBN ya lo tiene otro libro')).toBeTruthy();
  });

  it('changes the genres', async () => {
    const sent = mockApi(ME, bookRoutes());
    await renderRouter('./app', { initialUrl: '/perfil/admin/libros/b1' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Fantasía' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await screen.findByText('Cambios guardados');
    expect(sent.find((s) => s.method === 'PATCH')?.body).toEqual({ genres: ['clasicos', 'fantasia'] });
  });
});
