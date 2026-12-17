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
const mockDel = jest.fn();
jest.mock('@vercel/blob', () => ({ put: jest.fn(async () => ({ url: 'x' })), del: (...args: unknown[]) => mockDel(...args) }));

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
    send(body?: unknown) {
      res.body = body;
      return res;
    },
  };
  return res;
}

async function call(
  method: string,
  path: string,
  { body, query = {} }: { body?: unknown; query?: Record<string, string> } = {},
) {
  const req = { method, headers: { authorization: 'Bearer t' }, query: { path, ...query }, body } as unknown as VercelRequest;
  const res = fakeRes();
  await handler(req, res as unknown as VercelResponse);
  return res;
}

const sent = (pattern: RegExp) => calls.filter((c) => pattern.test(c.text));
const UUID1 = '11111111-1111-4111-8111-111111111111';
const BLOB = 'https://abc.public.blob.vercel-storage.com';

beforeEach(() => {
  calls.length = 0;
  answers = [];
  mockRequireAuth.mockClear();
  mockDel.mockClear();
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_abc_xyz';
});

describe('read-only ban', () => {
  const banned = (): [RegExp, () => unknown][] => [
    [/banned_at IS NOT NULL AS banned/, () => [{ banned: true }]],
    [/FROM posts WHERE id/, () => [{ id: 'p1', club_id: null, user_id: 'u1' }]],
    [/FROM posts p JOIN users u/, () => [{ id: 'p1', club_id: null, user_id: 'u1' }]],
    [/SELECT \* FROM clubs WHERE id/, () => [{ id: 'c1', creator_id: 'u1' }]],
    [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
    [/FROM comments c JOIN posts p/, () => [{ id: 'c1', user_id: 'u1', post_author_id: 'u1', content: 'x' }]],
  ];
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0xff, 0xd9]).toString('base64');
  const cases: [string, string, unknown][] = [
    ['POST', 'posts', { content: 'Hola' }],
    ['PATCH', 'posts/p1', { content: 'Hola' }],
    ['POST', 'posts/p1/comments', { content: 'Hola' }],
    ['POST', 'clubs', { name: 'Club' }],
    ['PATCH', 'clubs/c1', { name: 'Club' }],
    ['POST', 'challenge-board', { title: 'Reto', type: 'genre_variety', targetValue: 3, months: 1 }],
    ['POST', 'books', { title: 'Libro', author: 'Autora' }],
    ['POST', `books/${UUID1}/isbn`, { title: 'Libro', author: 'Autora', isbn: '9788420412146' }],
    ['POST', 'uploads', { kind: 'post', data: jpeg }],
    ['PATCH', 'comments/c1', { content: 'Hola' }],
  ];

  it.each(cases)('%s /api/%s answers 403 banned and writes nothing', async (method, path, body) => {
    answers = banned();
    const res = await call(method, path, { body, query: { today: '2026-12-17' } });
    expect(res.statusCode).toBe(403);
    expect(res.body).toEqual({ error: 'banned' });
    expect(sent(/^\s*(INSERT|UPDATE|WITH)/)).toHaveLength(0);
  });

  it('GET /api/users/me says whether the user is banned and why', async () => {
    answers = [[/FROM users u/, () => [{ id: 'u1', role: 'user', banned_at: '2026-12-17T10:00:00Z', ban_reason: 'spam' }]]];
    const res = await call('GET', 'users/me');
    expect(res.body).toMatchObject({ role: 'user', bannedAt: '2026-12-17T10:00:00Z', banReason: 'spam' });
  });
});

const ADMIN: [RegExp, () => unknown] = [/SELECT id, role FROM users WHERE clerk_id/, () => [{ id: 'a1', role: 'admin' }]];
const PID = '22222222-2222-4222-8222-222222222222';
const CID = '33333333-3333-4333-8333-333333333333';
const CHID = '44444444-4444-4444-8444-444444444444';
const logged = () => sent(/INSERT INTO admin_actions/);

describe('admin access', () => {
  it('refuses readers who are not admins', async () => {
    answers = [[/SELECT id, role FROM users WHERE clerk_id/, () => [{ id: 'u1', role: 'user' }]]];
    const res = await call('GET', 'admin/posts');
    expect(res.statusCode).toBe(403);
    expect(res.body).toEqual({ error: 'Forbidden: admin role required' });
  });

  it('needs a session', async () => {
    mockRequireAuth.mockRejectedValueOnce({ status: 401, error: 'Unauthorized' });
    expect((await call('GET', 'admin/posts')).statusCode).toBe(401);
  });

  it('answers 404 for an unknown admin route', async () => {
    answers = [ADMIN];
    expect((await call('GET', 'admin/nothing')).statusCode).toBe(404);
  });
});

describe('admin posts and comments', () => {
  const POST = {
    id: PID, title: 'Hola', content: 'Texto del mensaje', image_url: null, created_at: '2026-12-17T10:00:00Z',
    club_id: 'c9', club_name: 'Club Norte', user_id: 'u2', username: 'lector', display_name: 'Lector', comment_count: 3,
  };

  it('lists forum and club posts, searching title, text and author', async () => {
    answers = [ADMIN, [/COUNT\(\*\)::int AS total FROM posts/, () => [{ total: 1 }]], [/FROM posts p JOIN users u/, () => [POST]]];
    const res = await call('GET', 'admin/posts', { query: { q: 'hola' } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      items: [{
        id: PID, title: 'Hola', content: 'Texto del mensaje', imageUrl: null, createdAt: '2026-12-17T10:00:00Z',
        commentCount: 3, club: { id: 'c9', name: 'Club Norte' }, user: { id: 'u2', username: 'lector', displayName: 'Lector' },
      }],
      total: 1, limit: 20, offset: 0,
    });
    expect(sent(/FROM posts p JOIN users u/)[0].values).toContain('%hola%');
  });

  it('deletes a post with its uploaded image and logs it in the same transaction', async () => {
    const image = `${BLOB}/post/abc.jpg`;
    answers = [ADMIN, [/FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id/, () => [{ ...POST, image_url: image }]]];
    const res = await call('DELETE', `admin/posts/${PID}`);
    expect(res.statusCode).toBe(204);
    expect(sent(/DELETE FROM posts WHERE id/)[0].values).toEqual([PID]);
    expect(logged()[0].values).toEqual(expect.arrayContaining(['a1', 'delete_post', 'post', PID]));
    expect(String(logged()[0].values.find((v) => typeof v === 'string' && v.startsWith('{')))).toContain('lector');
    expect(mockSql.transaction).toHaveBeenCalledTimes(1);
    expect(mockDel).toHaveBeenCalledWith(image);
  });

  it('answers 404 for an unknown post and logs nothing', async () => {
    answers = [ADMIN];
    expect((await call('DELETE', `admin/posts/${PID}`)).statusCode).toBe(404);
    expect((await call('DELETE', 'admin/posts/not-a-uuid')).statusCode).toBe(404);
    expect(logged()).toHaveLength(0);
  });

  it('lists comments with the post they answer', async () => {
    answers = [
      ADMIN,
      [/COUNT\(\*\)::int AS total FROM comments/, () => [{ total: 1 }]],
      [/FROM comments cm JOIN posts p/, () => [{
        id: CID, content: 'Comentario', created_at: '2026-12-17T11:00:00Z', post_id: PID, post_title: null,
        post_content: 'Texto del mensaje', user_id: 'u2', username: 'lector', display_name: 'Lector',
      }]],
    ];
    const res = await call('GET', 'admin/comments');
    expect(res.body).toEqual({
      items: [{
        id: CID, content: 'Comentario', createdAt: '2026-12-17T11:00:00Z',
        post: { id: PID, title: null, excerpt: 'Texto del mensaje' }, user: { id: 'u2', username: 'lector', displayName: 'Lector' },
      }],
      total: 1, limit: 20, offset: 0,
    });
  });

  it('deletes a comment and logs it', async () => {
    answers = [ADMIN, [/FROM comments cm JOIN users u ON u.id = cm.user_id WHERE cm.id/, () => [{ id: CID, content: 'Comentario', username: 'lector' }]]];
    const res = await call('DELETE', `admin/comments/${CID}`);
    expect(res.statusCode).toBe(204);
    expect(sent(/DELETE FROM comments WHERE id/)).toHaveLength(1);
    expect(logged()[0].values).toEqual(expect.arrayContaining(['delete_comment', 'comment', CID]));
  });
});

describe('admin challenges', () => {
  it('lists community challenges, also the finished ones', async () => {
    answers = [
      ADMIN,
      [/COUNT\(\*\)::int AS total FROM challenges/, () => [{ total: 1 }]],
      [/FROM challenges ch LEFT JOIN users u/, () => [{
        id: CHID, title: 'Tres géneros', description: 'Lee tres géneros', created_at: '2026-12-01T10:00:00Z',
        starts_on: '2026-12-01', ends_on: '2026-12-31', image_url: null, completed_count: 2,
        user_id: 'u2', username: 'lector', display_name: 'Lector',
      }]],
    ];
    const res = await call('GET', 'admin/challenges');
    expect(res.body).toEqual({
      items: [{
        id: CHID, title: 'Tres géneros', description: 'Lee tres géneros', createdAt: '2026-12-01T10:00:00Z',
        startsOn: '2026-12-01', endsOn: '2026-12-31', imageUrl: null, completedCount: 2,
        creator: { id: 'u2', username: 'lector', displayName: 'Lector' },
      }],
      total: 1, limit: 20, offset: 0,
    });
    expect(sent(/FROM challenges ch LEFT JOIN users u/)[0].text).toMatch(/audience = 'comunidad'/);
    expect(sent(/FROM challenges ch LEFT JOIN users u/)[0].text).not.toMatch(/ends_on >=/);
  });

  it("refuses to delete Narrathia's own challenges", async () => {
    answers = [ADMIN, [/FROM challenges WHERE id/, () => [{ id: CHID, title: 'Sistema', audience: 'todos', image_url: null }]]];
    expect((await call('DELETE', `admin/challenges/${CHID}`)).statusCode).toBe(403);
    expect(sent(/DELETE FROM challenges/)).toHaveLength(0);
    expect(logged()).toHaveLength(0);
  });

  it('deletes a community challenge with its image and logs it', async () => {
    const image = `${BLOB}/challenge/x.jpg`;
    answers = [ADMIN, [/FROM challenges WHERE id/, () => [{ id: CHID, title: 'Tres géneros', audience: 'comunidad', image_url: image }]]];
    const res = await call('DELETE', `admin/challenges/${CHID}`);
    expect(res.statusCode).toBe(204);
    expect(logged()[0].values).toEqual(expect.arrayContaining(['delete_challenge', 'challenge', CHID]));
    expect(mockDel).toHaveBeenCalledWith(image);
  });
});

describe('admin users and bans', () => {
  const UID = '55555555-5555-4555-8555-555555555555';
  const USER = {
    id: UID, username: 'lector', display_name: 'Lector', avatar_url: null, role: 'user',
    banned_at: null, ban_reason: null, created_at: '2026-11-01T10:00:00Z',
  };
  const target = (row: Record<string, unknown>): [RegExp, () => unknown] =>
    [/FROM users WHERE id = \?$|FROM users u WHERE u.id/, () => [row]];

  it('lists users, only the banned ones with banned=1', async () => {
    answers = [ADMIN, [/COUNT\(\*\)::int AS total FROM users/, () => [{ total: 1 }]], [/FROM users u WHERE/, () => [USER]]];
    const res = await call('GET', 'admin/users', { query: { q: 'lec', banned: '1' } });
    expect(res.body).toEqual({
      items: [{ id: UID, username: 'lector', displayName: 'Lector', avatarUrl: null, role: 'user', bannedAt: null, createdAt: '2026-11-01T10:00:00Z' }],
      total: 1, limit: 20, offset: 0,
    });
    const q = sent(/FROM users u WHERE/)[0];
    expect(q.values).toEqual(expect.arrayContaining(['%lec%', true]));
    expect(q.text).toMatch(/banned_at IS NOT NULL/);
  });

  it("shows a user's details and activity", async () => {
    answers = [ADMIN, target({ ...USER, ban_reason: null, posts: 4, comments: 7, books_read: 12, clubs: 2, challenges: 1 })];
    const res = await call('GET', `admin/users/${UID}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      id: UID, username: 'lector', bannedAt: null, banReason: null,
      counts: { posts: 4, comments: 7, booksRead: 12, clubs: 2, challenges: 1 },
    });
  });

  const ACTIVITY = { posts: 4, comments: 7, books_read: 12, clubs: 2, challenges: 1 };
  const COUNTS = { posts: 4, comments: 7, booksRead: 12, clubs: 2, challenges: 1 };

  it('bans a reader with a reason and logs it', async () => {
    const bannedRow = { ...USER, banned_at: '2026-12-17T12:00:00Z', ban_reason: 'spam' };
    answers = [
      ADMIN, [/FROM users u WHERE u.id/, () => [{ ...bannedRow, ...ACTIVITY }]], target(USER),
      [/UPDATE users SET banned_at/, () => [bannedRow]],
    ];
    const res = await call('PUT', `admin/users/${UID}/ban`, { body: { reason: ' spam ' } });
    expect(res.statusCode).toBe(200);
    // The screen replaces the user it shows with this answer, so it carries the activity too.
    expect(res.body).toMatchObject({ bannedAt: '2026-12-17T12:00:00Z', banReason: 'spam', counts: COUNTS });
    expect(sent(/UPDATE users SET banned_at/)[0].values).toContain('spam');
    expect(logged()[0].values).toEqual(expect.arrayContaining(['ban_user', 'user', UID]));
  });

  it('refuses a reason over 300 characters', async () => {
    answers = [ADMIN, target(USER)];
    expect((await call('PUT', `admin/users/${UID}/ban`, { body: { reason: 'x'.repeat(301) } })).statusCode).toBe(400);
    expect(logged()).toHaveLength(0);
  });

  it('refuses to ban yourself or another admin', async () => {
    answers = [[/SELECT id, role FROM users WHERE clerk_id/, () => [{ id: UID, role: 'admin' }]], target({ ...USER, role: 'admin' })];
    expect((await call('PUT', `admin/users/${UID}/ban`, { body: {} })).statusCode).toBe(400);
    answers = [ADMIN, target({ ...USER, role: 'admin' })];
    expect((await call('PUT', `admin/users/${UID}/ban`, { body: {} })).statusCode).toBe(403);
    expect(logged()).toHaveLength(0);
  });

  it('answers 404 for an unknown user', async () => {
    answers = [ADMIN];
    expect((await call('PUT', `admin/users/${UID}/ban`, { body: {} })).statusCode).toBe(404);
    expect((await call('GET', `admin/users/${UID}`)).statusCode).toBe(404);
  });

  it('lifts a ban and logs it', async () => {
    answers = [
      ADMIN, [/FROM users u WHERE u.id/, () => [{ ...USER, ...ACTIVITY }]],
      target({ ...USER, banned_at: '2026-12-17T12:00:00Z' }), [/UPDATE users SET banned_at = NULL/, () => [USER]],
    ];
    const res = await call('DELETE', `admin/users/${UID}/ban`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ bannedAt: null, banReason: null, counts: COUNTS });
    expect(logged()[0].values).toEqual(expect.arrayContaining(['unban_user', 'user', UID]));
  });
});

describe('admin books', () => {
  const BID = '66666666-6666-4666-8666-666666666666';
  const ROW = {
    id: BID, title: 'Rayuela', author: 'Julio Cortázar', type: 'book', isbn: null, synopsis: null,
    cover_url: null, page_count: null, published_date: '1963-06-28', publisher: null, language: 'es',
    avg_rating: null, rating_count: 0, created_at: '2026-12-01T10:00:00Z',
    genres: [{ slug: 'clasicos', name: 'Clásicos' }],
  };
  const current = (row: Record<string, unknown> = ROW): [RegExp, () => unknown] => [/FROM books b LEFT JOIN book_genres bg/, () => [row]];

  it('lists catalogue books with what each one lacks', async () => {
    answers = [ADMIN, [/COUNT\(\*\)::int AS total FROM books/, () => [{ total: 1 }]], [/FROM books b WHERE/, () => [ROW]]];
    const res = await call('GET', 'admin/books', { query: { missing: 'cover', q: 'rayu' } });
    expect(res.statusCode).toBe(200);
    expect((res.body as any).items[0]).toMatchObject({
      id: BID, title: 'Rayuela', coverUrl: null, genres: [{ slug: 'clasicos', name: 'Clásicos' }],
      missing: ['cover', 'pages', 'synopsis', 'publisher', 'isbn'],
    });
    expect(sent(/FROM books b WHERE/)[0].values).toEqual(expect.arrayContaining(['cover', '%rayu%']));
  });

  it('refuses an unknown gap', async () => {
    answers = [ADMIN];
    expect((await call('GET', 'admin/books', { query: { missing: 'title' } })).statusCode).toBe(400);
  });

  it('edits only the fields sent and logs which ones changed', async () => {
    answers = [ADMIN, current()];
    const res = await call('PATCH', `admin/books/${BID}`, { body: { pageCount: 320 } });
    expect(res.statusCode).toBe(200);
    const update = sent(/UPDATE books SET/)[0];
    expect(update.values).toEqual(expect.arrayContaining(['Rayuela', 'Julio Cortázar', 320, '1963-06-28', BID]));
    expect(sent(/DELETE FROM book_genres/)).toHaveLength(0);
    expect(logged()[0].values).toEqual(expect.arrayContaining(['edit_book', 'book', BID]));
    expect(String(logged()[0].values.find((v) => typeof v === 'string' && v.startsWith('{')))).toContain('"fields":["pageCount"]');
  });

  it('replaces the genres when they are sent', async () => {
    answers = [ADMIN, current()];
    await call('PATCH', `admin/books/${BID}`, { body: { genres: ['fantasia', 'clasicos'] } });
    expect(sent(/DELETE FROM book_genres/)).toHaveLength(1);
    expect(sent(/INSERT INTO book_genres/)[0].values).toEqual(expect.arrayContaining([BID, ['fantasia', 'clasicos']]));
  });

  it('refuses an ISBN another book has and changes nothing', async () => {
    answers = [ADMIN, current(), [/SELECT id FROM books WHERE isbn = \? AND id <> \?/, () => [{ id: 'other' }]]];
    const res = await call('PATCH', `admin/books/${BID}`, { body: { isbn: '9788420412146' } });
    expect(res.statusCode).toBe(409);
    expect(sent(/UPDATE books SET/)).toHaveLength(0);
    expect(logged()).toHaveLength(0);
  });

  it('refuses invalid values', async () => {
    answers = [ADMIN, current()];
    expect((await call('PATCH', `admin/books/${BID}`, { body: { pageCount: -1 } })).statusCode).toBe(400);
    expect((await call('PATCH', `admin/books/${BID}`, { body: { title: '' } })).statusCode).toBe(400);
    expect(sent(/UPDATE books SET/)).toHaveLength(0);
  });

  it('answers 404 for an unknown book', async () => {
    answers = [ADMIN];
    expect((await call('PATCH', `admin/books/${BID}`, { body: { pageCount: 3 } })).statusCode).toBe(404);
  });

  it('deletes the uploaded cover it replaces', async () => {
    const old = `${BLOB}/book-cover/old.jpg`;
    answers = [ADMIN, current({ ...ROW, cover_url: old })];
    await call('PATCH', `admin/books/${BID}`, { body: { coverUrl: `${BLOB}/book-cover/new.jpg` } });
    expect(mockDel).toHaveBeenCalledWith(old);
  });

  it('deletes the cover uploaded for an edit it refuses as invalid', async () => {
    const fresh = `${BLOB}/book-cover/new.jpg`;
    answers = [ADMIN, current()];
    const res = await call('PATCH', `admin/books/${BID}`, { body: { coverUrl: fresh, pageCount: -1 } });
    expect(res.statusCode).toBe(400);
    expect(mockDel).toHaveBeenCalledWith(fresh);
  });

  it('leaves an outside cover it replaces alone', async () => {
    answers = [ADMIN, current({ ...ROW, cover_url: 'https://covers.openlibrary.org/b/id/1-L.jpg' })];
    await call('PATCH', `admin/books/${BID}`, { body: { coverUrl: `${BLOB}/book-cover/new.jpg` } });
    expect(mockDel).not.toHaveBeenCalled();
  });
});

describe('admin action log', () => {
  it('lists the actions with the admin who made them', async () => {
    answers = [
      ADMIN,
      [/COUNT\(\*\)::int AS total FROM admin_actions/, () => [{ total: 1 }]],
      [/FROM admin_actions a LEFT JOIN users u/, () => [{
        id: 'x1', action: 'edit_book', target_type: 'book', target_id: 'b1', details: { fields: ['pageCount'] },
        created_at: '2026-12-17T12:00:00Z', user_id: 'a1', username: 'admin', display_name: 'Admin',
      }]],
    ];
    const res = await call('GET', 'admin/actions');
    expect(res.body).toEqual({
      items: [{
        id: 'x1', action: 'edit_book', targetType: 'book', targetId: 'b1', details: { fields: ['pageCount'] },
        createdAt: '2026-12-17T12:00:00Z', admin: { id: 'a1', username: 'admin', displayName: 'Admin' },
      }],
      total: 1, limit: 20, offset: 0,
    });
  });
});
