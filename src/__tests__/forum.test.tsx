import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { formatPostDate } from '@/lib/forumDate';

jest.setTimeout(20000);

const user = (id: string, displayName: string) => ({ id, username: id, displayName, avatarUrl: null });

function post(id: string, author: ReturnType<typeof user>, content: string, extra: Record<string, unknown> = {}) {
  return {
    id, title: null, content, category: 'varios', clubId: null, bookId: null,
    likeCount: 0, commentCount: 0, likedByMe: false, createdAt: '2026-12-10T10:00:00Z', user: author, ...extra,
  };
}

const ME = user('u1', 'Ana');
const CLOTILDE = user('u2', 'Clotilde R.');
const POSTS = [
  post('p1', CLOTILDE, '¿Alguien me recomienda una novela histórica?', { category: 'preguntas', likeCount: 12, commentCount: 5 }),
  post('p2', ME, 'Acabo de terminar El infinito en un junco', { likeCount: 18, commentCount: 7, likedByMe: true }),
];

const json = (status: number, body?: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

type Sent = { url: string; method: string; body: unknown };
const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

function mockApi({ posts = POSTS as unknown[] | 'error' } = {}) {
  const sent: Sent[] = [];
  global.fetch = jest.fn((url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    sent.push({ url, method, body: init.body ? JSON.parse(init.body as string) : undefined });
    if (url.endsWith('/api/users/me')) return json(200, { id: 'u1', username: 'u1', displayName: 'Ana', stats: {} });
    if (method === 'GET' && url.includes('/api/posts?')) {
      if (posts === 'error') return json(500, {});
      return json(200, { items: posts, total: posts.length, limit: 20, offset: 0 });
    }
    if (method === 'POST' && url.endsWith('/api/posts')) {
      const body = JSON.parse(init.body as string);
      return json(201, post('p9', ME, body.content, {
        title: body.title ?? null, category: body.category, createdAt: new Date().toISOString(),
      }));
    }
    const like = url.match(/\/api\/posts\/(\w+)\/like$/);
    if (like) return json(200, { liked: true, likeCount: 13 });
    if (method === 'DELETE') return json(204);
    if (method === 'GET' && /\/api\/posts\/p1$/.test(url)) return json(200, POSTS[0]);
    if (method === 'GET' && url.includes('/api/posts/p1/comments')) {
      return json(200, {
        items: [{ id: 'c1', postId: 'p1', content: 'Prueba «Los pilares de la Tierra»', createdAt: '2026-12-10T11:00:00Z', user: ME }],
        total: 1, limit: 50, offset: 0,
      });
    }
    if (method === 'POST' && url.endsWith('/api/posts/p1/comments')) {
      const body = JSON.parse(init.body as string);
      return json(201, { id: 'c2', postId: 'p1', content: body.content, createdAt: new Date().toISOString(), user: ME });
    }
    return new Promise(() => {});
  }) as unknown as typeof fetch;
  return sent;
}

async function openForum() {
  await renderRouter('./app', { initialUrl: '/comunidad' });
}

describe('El Foro', () => {
  it('shows the forum title, the composer, the filters and the posts from the API', async () => {
    const sent = mockApi();
    await openForum();
    expect(screen.getByText('El Foro de Narrathia')).toBeTruthy();
    expect(screen.getByPlaceholderText('Escribe un mensaje...')).toBeTruthy();
    for (const label of ['Todos', 'Recomendaciones', 'Preguntas']) expect(screen.getByText(label)).toBeTruthy();
    expect(screen.queryByText('Varios')).toBeNull();
    expect(await screen.findByText('Clotilde R.')).toBeTruthy();
    expect(screen.getByText('¿Alguien me recomienda una novela histórica?')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();
    expect(sent.some((s) => /\/api\/posts\?limit=/.test(s.url))).toBe(true);
  });

  it('asks the API for a category when a filter is chosen', async () => {
    const sent = mockApi();
    await openForum();
    await screen.findByText('Clotilde R.');
    await fireEvent.press(screen.getByText('Preguntas'));
    await waitFor(() => expect(sent.some((s) => s.url.includes('category=preguntas'))).toBe(true));
  });

  it('publishes a message and shows it first', async () => {
    const sent = mockApi();
    await openForum();
    await screen.findByText('Clotilde R.');
    await fireEvent.changeText(screen.getByPlaceholderText('Escribe un mensaje...'), '¿Qué leéis este mes?');
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar mensaje' }));
    expect(await screen.findByText('¿Qué leéis este mes?')).toBeTruthy();
    expect(sent.find((s) => s.method === 'POST' && s.url.endsWith('/api/posts'))?.body).toEqual({
      content: '¿Qué leéis este mes?',
      category: 'varios',
    });
    expect(screen.getByPlaceholderText('Escribe un mensaje...').props.value).toBe('');
  });

  it('publishes a message with an optional title and shows it', async () => {
    const sent = mockApi();
    await openForum();
    await screen.findByText('Clotilde R.');
    await fireEvent.changeText(screen.getByPlaceholderText('Título (opcional)'), '  Club de Dune  ');
    await fireEvent.changeText(screen.getByPlaceholderText('Escribe un mensaje...'), '¿Quién se apunta?');
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar mensaje' }));
    expect(await screen.findByText('Club de Dune')).toBeTruthy();
    expect(sent.find((s) => s.method === 'POST' && s.url.endsWith('/api/posts'))?.body).toEqual({
      title: 'Club de Dune',
      content: '¿Quién se apunta?',
      category: 'varios',
    });
    expect(screen.getByPlaceholderText('Título (opcional)').props.value).toBe('');
  });

  it('does not offer a title when commenting', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/comunidad/p1' });
    expect(await screen.findByText('Prueba «Los pilares de la Tierra»')).toBeTruthy();
    expect(screen.queryByPlaceholderText('Título (opcional)')).toBeNull();
  });

  it('files the message under the chosen filter', async () => {
    const sent = mockApi();
    await openForum();
    await screen.findByText('Clotilde R.');
    await fireEvent.press(screen.getByText('Recomendaciones'));
    await fireEvent.changeText(screen.getByPlaceholderText('Escribe un mensaje...'), 'Leed Dune');
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar mensaje' }));
    await waitFor(() =>
      expect(sent.find((s) => s.method === 'POST' && s.url.endsWith('/api/posts'))?.body).toEqual({
        content: 'Leed Dune',
        category: 'recomendaciones',
      }),
    );
  });

  it('likes a post', async () => {
    const sent = mockApi();
    await openForum();
    await screen.findByText('Clotilde R.');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Me gusta' })[0]);
    expect(await screen.findByText('13')).toBeTruthy();
    expect(sent.some((s) => s.method === 'POST' && s.url.endsWith('/api/posts/p1/like'))).toBe(true);
  });

  it('offers more options only on the user’s own posts', async () => {
    mockApi();
    await openForum();
    await screen.findByText('Clotilde R.');
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Más opciones' })).toHaveLength(1));
  });

  it('says so when there are no messages', async () => {
    mockApi({ posts: [] });
    await openForum();
    expect(await screen.findByText('Aún no hay mensajes')).toBeTruthy();
  });

  it('says so when the forum cannot be loaded, and retries', async () => {
    mockApi({ posts: 'error' });
    await openForum();
    expect(await screen.findByText('No se pudo cargar el foro')).toBeTruthy();
    mockApi();
    await fireEvent.press(screen.getByText('Reintentar'));
    expect(await screen.findByText('Clotilde R.')).toBeTruthy();
  });

  it('opens a conversation with its comments and adds one', async () => {
    const sent = mockApi();
    await openForum();
    await fireEvent.press(await screen.findByText('¿Alguien me recomienda una novela histórica?'));
    expect(screen).toHavePathname('/comunidad/p1');
    expect(await screen.findByText('Prueba «Los pilares de la Tierra»')).toBeTruthy();
    await fireEvent.changeText(screen.getByPlaceholderText('Escribe un comentario...'), '¡Gracias!');
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar comentario' }));
    expect(await screen.findByText('¡Gracias!')).toBeTruthy();
    expect(sent.find((s) => s.method === 'POST' && s.url.endsWith('/api/posts/p1/comments'))?.body).toEqual({
      content: '¡Gracias!',
    });
  });
});

describe('formatPostDate', () => {
  const now = new Date(2026, 11, 15, 18, 0);
  it('says today, yesterday or the day', () => {
    expect(formatPostDate(new Date(2026, 11, 15, 14, 20).toISOString(), now)).toBe('Hoy, 14:20');
    expect(formatPostDate(new Date(2026, 11, 14, 19, 47).toISOString(), now)).toBe('Ayer, 19:47');
    expect(formatPostDate(new Date(2026, 11, 1, 9, 5).toISOString(), now)).toBe('01/12/2026, 09:05');
  });
});
