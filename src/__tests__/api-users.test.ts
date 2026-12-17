import type { VercelRequest, VercelResponse } from '@vercel/node';

const mockSql = Object.assign(jest.fn(), {
  transaction: jest.fn(),
  unsafe: jest.fn((s: string) => ({ unsafe: s })),
});
jest.mock('@neondatabase/serverless', () => ({ neon: () => mockSql }));
jest.mock('../../api/_auth', () => ({ requireAuth: jest.fn(async () => ({ clerkId: 'clerk_1' })) }));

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

async function call(method: string, path: string, body?: unknown) {
  const req = { method, headers: {}, query: { path }, body } as unknown as VercelRequest;
  const res = fakeRes();
  await handler(req, res as unknown as VercelResponse);
  return res;
}

beforeEach(() => {
  mockSql.mockReset();
  mockSql.transaction.mockReset();
});

/** Text of a tagged-template query, with its values replaced by "?". */
const textOf = (strings: TemplateStringsArray) => strings.join('?').replace(/\s+/g, ' ');

const ME_ROW = {
  id: 'u1', clerk_id: 'clerk_1', username: 'ana_lee', display_name: 'Ana', bio: null, avatar_url: null,
  role: 'user', created_at: '2026-12-01T00:00:00Z',
  level_id: 1, level_slug: 'aprendiz', level_name: 'Aprendiz', level_min_books: 0, level_next_min_books: 5,
  books_read: 2, to_read: 3,
};

describe('GET /api/users/me', () => {
  it('returns the favourite genres', async () => {
    mockSql.mockResolvedValueOnce([
      { ...ME_ROW, favorite_genres: [{ slug: 'fantasia', name: 'Fantasía' }, { slug: 'misterio', name: 'Misterio' }] },
    ]);
    const res = await call('GET', 'users/me');
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      username: 'ana_lee',
      favoriteGenres: [{ slug: 'fantasia', name: 'Fantasía' }, { slug: 'misterio', name: 'Misterio' }],
    });
  });

  it('returns an empty list for a user with no favourite genres', async () => {
    mockSql.mockResolvedValueOnce([{ ...ME_ROW, favorite_genres: [] }]);
    const res = await call('GET', 'users/me');
    expect(res.body).toMatchObject({ favoriteGenres: [] });
  });

  it('answers 404 when the user has no profile', async () => {
    mockSql.mockResolvedValueOnce([]);
    const res = await call('GET', 'users/me');
    expect(res.statusCode).toBe(404);
  });
});

describe('PATCH /api/users/me', () => {
  const GENRES = ['fantasia', 'misterio', 'romantica', 'clasicos', 'viajes', 'naturaleza', 'terror', 'humor', 'drama'];

  /** Answers the queries the handler builds: genre lookups, the profile reload and the transaction ones. */
  function mockDb({ updated = true, knownGenres = GENRES } = {}) {
    mockSql.mockImplementation((strings: TemplateStringsArray, ...values: unknown[]) => {
      const text = textOf(strings);
      if (text.includes('FROM genres WHERE slug = ANY')) {
        const asked = values[0] as string[];
        return Promise.resolve(asked.filter((s) => knownGenres.includes(s)).map((slug) => ({ slug })));
      }
      if (text.includes('SELECT avatar_url FROM users')) return Promise.resolve([{ avatar_url: null }]);
      if (text.includes('LEFT JOIN reader_levels')) return Promise.resolve([{ ...ME_ROW, username: 'nueva_ana', favorite_genres: [] }]);
      return { text, values }; // queries passed to sql.transaction
    });
    mockSql.transaction.mockImplementation(async (queries: { text: string }[]) =>
      queries.map((q) => (q.text.includes('UPDATE users') ?(updated ? [{ id: 'u1' }] : []) : [])),
    );
  }

  const queriesSent = () => mockSql.transaction.mock.calls[0][0] as { text: string; values: unknown[] }[];

  it('changes a free, valid username and answers with the full profile', async () => {
    mockDb();
    const res = await call('PATCH', 'users/me', { username: 'nueva_ana' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ username: 'nueva_ana', favoriteGenres: [], stats: { booksRead: 2 } });
    expect(queriesSent()[0].values).toContain('nueva_ana');
  });

  it('answers 409 when the username is taken', async () => {
    mockDb();
    mockSql.transaction.mockRejectedValueOnce({ code: '23505' });
    const res = await call('PATCH', 'users/me', { username: 'otra_ana' });
    expect(res.statusCode).toBe(409);
  });

  it('answers 400 for a username that breaks the format rule', async () => {
    mockDb();
    const res = await call('PATCH', 'users/me', { username: 'Ab' });
    expect(res.statusCode).toBe(400);
    expect(mockSql.transaction).not.toHaveBeenCalled();
  });

  it.each([3, 9])('answers 400 for %i genres and leaves them untouched', async (n) => {
    mockDb();
    const res = await call('PATCH', 'users/me', { genreSlugs: GENRES.slice(0, n) });
    expect(res.statusCode).toBe(400);
    expect(mockSql.transaction).not.toHaveBeenCalled();
  });

  it('answers 400 for repeated genres', async () => {
    mockDb();
    const res = await call('PATCH', 'users/me', { genreSlugs: ['fantasia', 'fantasia', 'misterio', 'terror'] });
    expect(res.statusCode).toBe(400);
  });

  it('answers 400 for a genre that does not exist', async () => {
    mockDb();
    const res = await call('PATCH', 'users/me', { genreSlugs: ['fantasia', 'misterio', 'terror', 'inventado'] });
    expect(res.statusCode).toBe(400);
    expect(mockSql.transaction).not.toHaveBeenCalled();
  });

  it('replaces the genres in the same transaction as the profile update', async () => {
    mockDb();
    const slugs = ['fantasia', 'misterio', 'terror', 'humor'];
    const res = await call('PATCH', 'users/me', { displayName: 'Ana', genreSlugs: slugs });
    expect(res.statusCode).toBe(200);
    const texts = queriesSent().map((q) => q.text);
    expect(texts.some((t) => t.includes('DELETE FROM user_favorite_genres'))).toBe(true);
    const insert = queriesSent().find((q) => q.text.includes('INSERT INTO user_favorite_genres'));
    expect(insert?.values).toContainEqual(slugs);
  });

  it('clears every genre with an empty list', async () => {
    mockDb();
    const res = await call('PATCH', 'users/me', { genreSlugs: [] });
    expect(res.statusCode).toBe(200);
    const texts = queriesSent().map((q) => q.text);
    expect(texts.some((t) => t.includes('DELETE FROM user_favorite_genres'))).toBe(true);
    expect(texts.some((t) => t.includes('INSERT INTO user_favorite_genres'))).toBe(false);
  });

  it.each([
    ['an unknown preset', { avatarUrl: 'preset:avatar-99' }],
    ['a plain http URL', { avatarUrl: 'http://example.com/a.png' }],
    ['an empty display name', { displayName: '   ' }],
    ['a display name over 40 characters', { displayName: 'a'.repeat(41) }],
    ['a bio over 160 characters', { bio: 'a'.repeat(161) }],
    ['no fields', {}],
  ])('answers 400 for %s', async (_label, body) => {
    mockDb();
    const res = await call('PATCH', 'users/me', body);
    expect(res.statusCode).toBe(400);
    expect(mockSql.transaction).not.toHaveBeenCalled();
  });

  it.each([
    ['a gallery avatar', { avatarUrl: 'preset:avatar-7' }, 'preset:avatar-7'],
    ['a remote https avatar', { avatarUrl: 'https://example.com/a.png' }, 'https://example.com/a.png'],
    ['no avatar', { avatarUrl: null }, null],
    ['an empty bio, saved as null', { bio: '' }, null],
    ['a trimmed display name', { displayName: '  Ana  ' }, 'Ana'],
  ])('accepts %s', async (_label, body, stored) => {
    mockDb();
    const res = await call('PATCH', 'users/me', body);
    expect(res.statusCode).toBe(200);
    expect(queriesSent()[0].values).toContain(stored);
  });

  it('answers 404 when the user has no profile', async () => {
    mockDb({ updated: false });
    const res = await call('PATCH', 'users/me', { bio: 'Hola' });
    expect(res.statusCode).toBe(404);
  });
});

describe('POST /api/users', () => {
  it('rejects a username that breaks the format rule', async () => {
    const res = await call('POST', 'users', { username: 'Mi Usuario', displayName: 'Ana' });
    expect(res.statusCode).toBe(400);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it('creates the user when the username is valid', async () => {
    mockSql.mockResolvedValueOnce([{ id: 'u1', username: 'ana_lee' }]);
    const res = await call('POST', 'users', { username: 'ana_lee', displayName: 'Ana' });
    expect(res.statusCode).toBe(200);
  });
});
