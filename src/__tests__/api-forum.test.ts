import type { VercelRequest, VercelResponse } from '@vercel/node';

type Call = { text: string; values: unknown[] };
const calls: Call[] = [];
/** Answers each SQL statement with the first handler whose pattern matches its text. */
let answers: [RegExp, (values: unknown[]) => unknown][] = [];

const mockSql = Object.assign(
  jest.fn((strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join('?').replace(/\s+/g, ' ');
    calls.push({ text, values });
    const hit = answers.find(([pattern]) => pattern.test(text));
    return Promise.resolve(hit ? hit[1](values) : []);
  }),
  {
    transaction: jest.fn((queries: Promise<unknown>[]) => Promise.all(queries)),
    unsafe: jest.fn((s: string) => ({ unsafe: s })),
  },
);
jest.mock('@neondatabase/serverless', () => ({ neon: () => mockSql }));
const mockRequireAuth = jest.fn(async () => ({ clerkId: 'clerk_1' }));
jest.mock('../../api/_auth', () => ({ requireAuth: () => mockRequireAuth() }));

// eslint-disable-next-line import/first
import handler from '../../api/router';

function fakeRes() {
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    setHeader() {
      return res;
    },
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(body: unknown) {
      res.body = body;
      return res;
    },
    end() {
      return res;
    },
  };
  return res;
}

async function call(
  method: string,
  path: string,
  { body, query = {}, signedIn = true }: { body?: unknown; query?: Record<string, string>; signedIn?: boolean } = {},
) {
  const headers = signedIn ? { authorization: 'Bearer t' } : {};
  const req = { method, headers, query: { path, ...query }, body } as unknown as VercelRequest;
  const res = fakeRes();
  await handler(req, res as unknown as VercelResponse);
  return res;
}

const sent = (pattern: RegExp) => calls.filter((c) => pattern.test(c.text));

const POST_ROW = {
  id: 'p1', title: null, content: '¿Alguna novela histórica?', category: 'preguntas',
  club_id: null, book_id: null, created_at: '2026-12-15T14:20:00Z',
  user_id: 'u2', username: 'clotilde', display_name: 'Clotilde R.', avatar_url: 'preset:avatar-2',
  like_count: 12, comment_count: 5, liked_by_me: true,
};

beforeEach(() => {
  calls.length = 0;
  answers = [];
  mockRequireAuth.mockClear();
});

describe('GET /api/posts', () => {
  it('returns each post with its category and whether the viewer likes it', async () => {
    answers = [
      [/COUNT\(\*\)::int AS total FROM posts/, () => [{ total: 1 }]],
      [/FROM posts p JOIN users u/, () => [POST_ROW]],
    ];
    const res = await call('GET', 'posts', { query: { scope: 'global' } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      items: [
        {
          id: 'p1', title: null, content: '¿Alguna novela histórica?', category: 'preguntas',
          clubId: null, bookId: null, imageUrl: null, likeCount: 12, commentCount: 5, likedByMe: true,
          createdAt: '2026-12-15T14:20:00Z',
          user: { id: 'u2', username: 'clotilde', displayName: 'Clotilde R.', avatarUrl: 'preset:avatar-2' },
        },
      ],
      total: 1, limit: 20, offset: 0,
    });
    // The viewer is matched by their Clerk id inside the same query.
    expect(sent(/FROM posts p JOIN users u/)[0].values).toContain('clerk_1');
  });

  it('filters by category', async () => {
    await call('GET', 'posts', { query: { scope: 'global', category: 'recomendaciones' } });
    for (const q of sent(/FROM posts p/)) {
      expect(q.text).toMatch(/p\.category = /);
      expect(q.values).toContain('recomendaciones');
    }
  });

  it('rejects an unknown category', async () => {
    const res = await call('GET', 'posts', { query: { category: 'spam' } });
    expect(res.statusCode).toBe(400);
  });

  it('is public: without a session nobody likes anything', async () => {
    answers = [[/FROM posts p JOIN users u/, () => [{ ...POST_ROW, liked_by_me: false }]], [/AS total/, () => [{ total: 1 }]]];
    const res = await call('GET', 'posts', { signedIn: false });
    expect(res.statusCode).toBe(200);
    expect(mockRequireAuth).not.toHaveBeenCalled();
    expect(sent(/FROM posts p JOIN users u/)[0].values).toContain(null);
  });

  it('treats an invalid session as signed out instead of failing', async () => {
    mockRequireAuth.mockRejectedValueOnce({ status: 401, error: 'Invalid or expired token' });
    answers = [[/AS total/, () => [{ total: 0 }]]];
    const res = await call('GET', 'posts');
    expect(res.statusCode).toBe(200);
  });
});

describe('POST /api/posts', () => {
  const CALLER = { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: null };

  function signedInCaller(count = 1) {
    answers = [
      [/INSERT INTO api_rate_limits/, () => [{ count }]],
      [/FROM users WHERE clerk_id/, () => [CALLER]],
      [/INSERT INTO posts/, (v) => [{
        id: 'p9', title: v[1], content: v[2], category: v[3], club_id: null, book_id: null,
        created_at: '2026-12-15T15:00:00Z',
      }]],
    ];
  }

  it('creates a message without a title and answers with the full post', async () => {
    signedInCaller();
    const res = await call('POST', 'posts', { body: { content: '  Acabo de terminar Dune  ', category: 'varios' } });
    expect(res.statusCode).toBe(201);
    expect(res.body).toEqual({
      id: 'p9', title: null, content: 'Acabo de terminar Dune', category: 'varios',
      clubId: null, bookId: null, imageUrl: null, likeCount: 0, commentCount: 0, likedByMe: false,
      createdAt: '2026-12-15T15:00:00Z',
      user: { id: 'u1', username: 'ana', displayName: 'Ana', avatarUrl: null },
    });
  });

  it('saves a trimmed title, and no title when it is blank', async () => {
    signedInCaller();
    const res = await call('POST', 'posts', { body: { title: '  Club de Dune  ', content: 'Hola' } });
    expect((res.body as { title: string }).title).toBe('Club de Dune');
    await call('POST', 'posts', { body: { title: '   ', content: 'Hola' } });
    expect(sent(/INSERT INTO posts/)[1].values[1]).toBeNull();
  });

  it('rejects a title longer than 120 characters', async () => {
    signedInCaller();
    const res = await call('POST', 'posts', { body: { title: 'a'.repeat(121), content: 'Hola' } });
    expect(res.statusCode).toBe(400);
    expect(sent(/INSERT INTO posts/)).toHaveLength(0);
  });

  it('files a message without a category under varios', async () => {
    signedInCaller();
    const res = await call('POST', 'posts', { body: { content: 'Hola' } });
    expect((res.body as { category: string }).category).toBe('varios');
  });

  it('rejects an unknown category, an empty message and a too long one', async () => {
    signedInCaller();
    expect((await call('POST', 'posts', { body: { content: 'Hola', category: 'spam' } })).statusCode).toBe(400);
    expect((await call('POST', 'posts', { body: { content: '   ' } })).statusCode).toBe(400);
    expect((await call('POST', 'posts', { body: { content: 'a'.repeat(2001) } })).statusCode).toBe(400);
    expect(sent(/INSERT INTO posts/)).toHaveLength(0);
  });

  it('answers 429 past the daily limit of messages', async () => {
    signedInCaller(51);
    const res = await call('POST', 'posts', { body: { content: 'Hola' } });
    expect(res.statusCode).toBe(429);
    expect(sent(/INSERT INTO api_rate_limits/)[0].values).toEqual(expect.arrayContaining(['clerk_1', 'post-create']));
    expect(sent(/INSERT INTO posts/)).toHaveLength(0);
  });
});

describe('POST /api/posts/:id/comments', () => {
  it('answers with the comment and its author', async () => {
    answers = [
      [/INSERT INTO api_rate_limits/, () => [{ count: 1 }]],
      [/FROM posts WHERE id/, () => [{ id: 'p1' }]],
      [/FROM users WHERE clerk_id/, () => [{ id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: null }]],
      [/INSERT INTO comments/, (v) => [{ id: 'c1', post_id: 'p1', user_id: 'u1', content: v[2], created_at: '2026-12-15T15:00:00Z' }]],
    ];
    const res = await call('POST', 'posts/p1/comments', { body: { content: ' ¡Me apunto! ' } });
    expect(res.statusCode).toBe(201);
    expect(res.body).toEqual({
      id: 'c1', postId: 'p1', content: '¡Me apunto!', createdAt: '2026-12-15T15:00:00Z',
      user: { id: 'u1', username: 'ana', displayName: 'Ana', avatarUrl: null },
    });
  });

  it('answers 429 past the daily limit of comments', async () => {
    answers = [
      [/INSERT INTO api_rate_limits/, () => [{ count: 201 }]],
      [/FROM posts WHERE id/, () => [{ id: 'p1' }]],
    ];
    const res = await call('POST', 'posts/p1/comments', { body: { content: 'Hola' } });
    expect(res.statusCode).toBe(429);
  });
});

describe('GET /api/posts/:id', () => {
  it('includes the category and whether the viewer likes it', async () => {
    answers = [[/FROM posts p JOIN users u/, () => [{ ...POST_ROW, updated_at: POST_ROW.created_at }]]];
    const res = await call('GET', 'posts/p1');
    expect(res.body).toMatchObject({ category: 'preguntas', likedByMe: true, likeCount: 12 });
  });
});

describe('club privacy', () => {
  const clubAnswer = (isPublic: boolean, isMember = false): [RegExp, () => unknown] =>
    [/FROM clubs c WHERE c\.id/, () => [{ is_public: isPublic, is_member: isMember }]];

  it('lists only global posts when no club is asked for', async () => {
    answers = [[/AS total/, () => [{ total: 0 }]]];
    await call('GET', 'posts');
    // Without a club, the only posts are those with no club, whatever scope says.
    for (const q of sent(/FROM posts p/)) expect(q.text).toMatch(/IS NULL AND p\.club_id IS NULL/);
    expect(sent(/FROM posts p/)[0].values).toContain(null);
  });

  it('hides the posts of a private club from non-members', async () => {
    answers = [clubAnswer(false)];
    const res = await call('GET', 'posts', { query: { clubId: 'cl1' } });
    expect(res.statusCode).toBe(404);
    expect(sent(/FROM posts p/)).toHaveLength(0);
  });

  it('shows the posts of a private club to its members', async () => {
    answers = [clubAnswer(false, true), [/AS total/, () => [{ total: 0 }]]];
    const res = await call('GET', 'posts', { query: { clubId: 'cl1' } });
    expect(res.statusCode).toBe(200);
    expect(sent(/FROM posts p/)[0].values).toContain('cl1');
  });

  it('shows a public club’s posts to anyone', async () => {
    answers = [clubAnswer(true), [/AS total/, () => [{ total: 0 }]]];
    const res = await call('GET', 'posts', { query: { clubId: 'cl1' }, signedIn: false });
    expect(res.statusCode).toBe(200);
  });

  it('hides one post of a private club, its comments and its like from non-members', async () => {
    answers = [
      [/FROM posts p JOIN users u/, () => [{ ...POST_ROW, club_id: 'cl1', updated_at: POST_ROW.created_at }]],
      [/SELECT id, club_id FROM posts WHERE id/, () => [{ id: 'p1', club_id: 'cl1' }]],
      [/INSERT INTO api_rate_limits/, () => [{ count: 1 }]],
      clubAnswer(false),
    ];
    expect((await call('GET', 'posts/p1')).statusCode).toBe(404);
    expect((await call('GET', 'posts/p1/comments')).statusCode).toBe(404);
    expect((await call('POST', 'posts/p1/comments', { body: { content: 'hola' } })).statusCode).toBe(404);
    expect((await call('POST', 'posts/p1/like')).statusCode).toBe(404);
    expect(sent(/INSERT INTO comments|INSERT INTO post_likes/)).toHaveLength(0);
  });
});
