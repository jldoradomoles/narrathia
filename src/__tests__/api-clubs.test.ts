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

beforeEach(() => {
  calls.length = 0;
  answers = [];
  mockRequireAuth.mockClear();
});

const CLUB_ROW = {
  id: 'cl1', name: 'Realismo mágico', description: 'García Márquez y compañía', cover_url: null,
  is_public: true, created_at: '2026-12-01T10:00:00Z', member_count: 3, is_member: true,
  current_book_id: 'b1', current_book_title: 'Cien años de soledad',
  current_book_author: 'Gabriel García Márquez', current_book_cover_url: null,
};
const CLUB_JSON = {
  id: 'cl1', name: 'Realismo mágico', description: 'García Márquez y compañía', coverUrl: null,
  isPublic: true, memberCount: 3, isMember: true, createdAt: '2026-12-01T10:00:00Z',
  currentBook: { id: 'b1', title: 'Cien años de soledad', author: 'Gabriel García Márquez', coverUrl: null },
};

describe('GET /api/clubs', () => {
  it('lists clubs with membership and current book', async () => {
    answers = [
      [/AS total FROM clubs/, () => [{ total: 2 }]],
      [/FROM clubs c/, () => [CLUB_ROW, { ...CLUB_ROW, id: 'cl2', is_member: false, current_book_id: null }]],
    ];
    const res = await call('GET', 'clubs');
    expect(res.statusCode).toBe(200);
    const body = res.body as { items: unknown[]; total: number };
    expect(body.total).toBe(2);
    expect(body.items[0]).toEqual(CLUB_JSON);
    expect(body.items[1]).toMatchObject({ id: 'cl2', isMember: false, currentBook: null });
    // The viewer is matched by Clerk id, and only public clubs or their own are listed.
    const list = sent(/FROM clubs c/).find((c) => /LIMIT/.test(c.text))!;
    expect(list.values).toContain('clerk_1');
    expect(list.text).toMatch(/is_public OR/);
  });

  it('filters by mine', async () => {
    answers = [[/AS total/, () => [{ total: 0 }]]];
    await call('GET', 'clubs', { query: { mine: 'true' } });
    expect(sent(/FROM clubs c/)[0].values).toContain(true);
    calls.length = 0;
    await call('GET', 'clubs', { query: { mine: 'false' } });
    expect(sent(/FROM clubs c/)[0].values).toContain(false);
    calls.length = 0;
    await call('GET', 'clubs');
    expect(sent(/FROM clubs c/)[0].values).not.toContain(true);
    expect(sent(/FROM clubs c/)[0].values).not.toContain(false);
  });

  it('works signed out, with no membership', async () => {
    answers = [[/AS total/, () => [{ total: 0 }]]];
    const res = await call('GET', 'clubs', { signedIn: false });
    expect(res.statusCode).toBe(200);
    expect(mockRequireAuth).not.toHaveBeenCalled();
  });
});

describe('GET /api/clubs/:id', () => {
  it('shows a club with the viewer’s role', async () => {
    answers = [
      [/AS is_member FROM clubs c WHERE c\.id/, () => [{ is_public: true, is_member: true }]],
      [/my_role/, () => [{ ...CLUB_ROW, creator_id: 'u1', updated_at: '2026-12-02T10:00:00Z', my_role: 'admin' }]],
    ];
    const res = await call('GET', 'clubs/cl1');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ ...CLUB_JSON, creatorId: 'u1', updatedAt: '2026-12-02T10:00:00Z', myRole: 'admin' });
  });

  it('hides a private club from non-members', async () => {
    answers = [[/AS is_member FROM clubs c WHERE c\.id/, () => [{ is_public: false, is_member: false }]]];
    const res = await call('GET', 'clubs/cl1');
    expect(res.statusCode).toBe(404);
  });
});

describe('POST /api/clubs', () => {
  function signedInCaller(count = 1) {
    answers = [
      [/INSERT INTO api_rate_limits/, () => [{ count }]],
      [/FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/INSERT INTO clubs/, (v) => [{
        id: 'cl9', name: v[0], description: v[1], cover_url: null, is_public: true,
        creator_id: 'u1', created_at: '2026-12-15T15:00:00Z', updated_at: '2026-12-15T15:00:00Z',
      }]],
    ];
  }

  it('trims the name and rejects an empty or too long one', async () => {
    signedInCaller();
    expect((await call('POST', 'clubs', { body: { name: '   ' } })).statusCode).toBe(400);
    expect((await call('POST', 'clubs', { body: { name: 'x'.repeat(81) } })).statusCode).toBe(400);
    expect((await call('POST', 'clubs', { body: { name: 'x', description: 'y'.repeat(501) } })).statusCode).toBe(400);
    expect(sent(/INSERT INTO clubs/)).toHaveLength(0);
    const res = await call('POST', 'clubs', { body: { name: '  Lectores de Borges  ', description: '  ' } });
    expect(res.statusCode).toBe(201);
    expect(sent(/INSERT INTO clubs/)[0].values).toEqual(expect.arrayContaining(['Lectores de Borges', null]));
    expect(sent(/INSERT INTO club_members/)).toHaveLength(1);
    expect(res.body).toEqual({
      id: 'cl9', name: 'Lectores de Borges', description: null, coverUrl: null, isPublic: true,
      memberCount: 1, isMember: true, currentBook: null, createdAt: '2026-12-15T15:00:00Z',
      creatorId: 'u1', updatedAt: '2026-12-15T15:00:00Z', myRole: 'admin',
    });
  });

  it('answers 429 past the daily limit of new clubs', async () => {
    signedInCaller(6);
    const res = await call('POST', 'clubs', { body: { name: 'Otro club' } });
    expect(res.statusCode).toBe(429);
    expect(sent(/INSERT INTO api_rate_limits/)[0].values).toEqual(expect.arrayContaining(['clerk_1', 'club-create']));
    expect(sent(/INSERT INTO clubs/)).toHaveLength(0);
  });
});

describe('private clubs', () => {
  const privateClub: [RegExp, () => unknown] = [/AS is_member FROM clubs c WHERE c\.id/, () => [{ is_public: false, is_member: false }]];

  it('cannot be joined by someone who is not a member', async () => {
    answers = [privateClub, [/SELECT id FROM clubs WHERE id/, () => [{ id: 'cl1' }]], [/FROM users WHERE clerk_id/, () => [{ id: 'u1' }]]];
    const res = await call('POST', 'clubs/cl1/members');
    expect(res.statusCode).toBe(404);
    expect(sent(/INSERT INTO club_members/)).toHaveLength(0);
  });

  it('hides its members and its books from non-members', async () => {
    answers = [privateClub, [/SELECT id FROM clubs WHERE id/, () => [{ id: 'cl1' }]]];
    expect((await call('GET', 'clubs/cl1/members')).statusCode).toBe(404);
    expect((await call('GET', 'clubs/cl1/books')).statusCode).toBe(404);
    expect(sent(/FROM club_members cm JOIN users u ON u\.id = cm\.user_id WHERE cm\.club_id = \? ORDER/)).toHaveLength(0);
    expect(sent(/FROM club_books cb JOIN books b/)).toHaveLength(0);
  });

  it('lets anyone join a public club', async () => {
    answers = [
      [/AS is_member FROM clubs c WHERE c\.id/, () => [{ is_public: true, is_member: false }]],
      [/SELECT id FROM clubs WHERE id/, () => [{ id: 'cl1' }]],
      [/FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/INSERT INTO club_members/, () => [{ user_id: 'u1', role: 'member', joined_at: '2026-12-15T10:00:00Z' }]],
    ];
    expect((await call('POST', 'clubs/cl1/members')).statusCode).toBe(201);
  });
});

describe('club emblems and editing', () => {
  const DETAIL_ROW = { ...CLUB_ROW, creator_id: 'u1', updated_at: '2026-12-15T16:00:00Z', my_role: 'admin' };

  it('accepts a known emblem and rejects others on creation', async () => {
    answers = [
      [/INSERT INTO api_rate_limits/, () => [{ count: 1 }]],
      [/FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/INSERT INTO clubs/, (v) => [{ id: 'cl9', name: v[0], description: v[1], cover_url: v[2], is_public: true, creator_id: 'u1', created_at: 'x', updated_at: 'x' }]],
    ];
    expect((await call('POST', 'clubs', { body: { name: 'A', coverUrl: 'preset:nope' } })).statusCode).toBe(400);
    expect((await call('POST', 'clubs', { body: { name: 'A', coverUrl: 'https://x.test/y.png' } })).statusCode).toBe(400);
    expect(sent(/INSERT INTO clubs/)).toHaveLength(0);
    const res = await call('POST', 'clubs', { body: { name: 'A', coverUrl: 'preset:fantasia' } });
    expect(res.statusCode).toBe(201);
    expect(sent(/INSERT INTO clubs/)[0].values).toContain('preset:fantasia');
    expect((res.body as { coverUrl: string }).coverUrl).toBe('preset:fantasia');
  });

  function admin(role = 'admin') {
    answers = [
      [/SELECT \* FROM clubs WHERE id/, () => [{ id: 'cl1', creator_id: 'u2' }]],
      [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/SELECT role FROM club_members/, () => [{ role }]],
      [/UPDATE clubs SET/, () => [{ id: 'cl1' }]],
      [/my_role/, () => [{ ...DETAIL_ROW, description: null, cover_url: 'preset:misterio' }]],
    ];
  }

  it('edits only the given fields and answers with the full club', async () => {
    admin();
    const res = await call('PATCH', 'clubs/cl1', { body: { description: '  ', coverUrl: 'preset:misterio' } });
    expect(res.statusCode).toBe(200);
    const update = sent(/UPDATE clubs SET/)[0];
    expect(update.values).toEqual(expect.arrayContaining([null, 'preset:misterio']));
    expect(update.values).toContainEqual({ unsafe: 'name' });
    expect(res.body).toMatchObject({ id: 'cl1', description: null, coverUrl: 'preset:misterio', memberCount: 3, myRole: 'admin', isMember: true });
  });

  it('rejects an empty or too long name, a long description and an unknown emblem when editing', async () => {
    admin();
    for (const body of [{ name: '  ' }, { name: 'x'.repeat(81) }, { description: 'y'.repeat(501) }, { coverUrl: 'preset:nope' }, { name: 3 }]) {
      expect((await call('PATCH', 'clubs/cl1', { body })).statusCode).toBe(400);
    }
    expect(sent(/UPDATE clubs SET/)).toHaveLength(0);
  });

  it('forbids editing to members who are not admins', async () => {
    admin('member');
    expect((await call('PATCH', 'clubs/cl1', { body: { name: 'Otro' } })).statusCode).toBe(403);
    expect(sent(/UPDATE clubs SET/)).toHaveLength(0);
  });
});

describe('PUT /api/clubs/:id/current-book', () => {
  const DETAIL = { ...CLUB_ROW, creator_id: 'u1', updated_at: 'x', my_role: 'admin' };

  function setup({ role = 'admin', current = 'b1' as string | null, bookExists = true, currents = null as string[] | null } = {}) {
    mockSql.transaction.mockClear();
    answers = [
      [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/SELECT id, creator_id FROM clubs WHERE id/, () => [{ id: 'cl1', creator_id: 'u9' }]],
      [/SELECT role FROM club_members/, () => (role ? [{ role }] : [])],
      [/SELECT book_id FROM club_books/, () => (currents ?? (current ? [current] : [])).map((book_id) => ({ book_id }))],
      [/SELECT id FROM books WHERE id/, () => (bookExists ? [{ id: 'b2' }] : [])],
      [/my_role/, () => [DETAIL]],
    ];
  }

  it('sets the current book, closing the previous one', async () => {
    setup();
    const res = await call('PUT', 'clubs/cl1/current-book', { body: { bookId: 'b2' } });
    expect(res.statusCode).toBe(200);
    expect(mockSql.transaction).toHaveBeenCalledTimes(1);
    const close = sent(/UPDATE club_books SET is_current = false/);
    expect(close).toHaveLength(1);
    expect(close[0].values).toContain('cl1');
    const open = sent(/INSERT INTO club_books/);
    expect(open).toHaveLength(1);
    expect(open[0].values).toEqual(expect.arrayContaining(['cl1', 'b2', 'u1']));
    expect(res.body).toMatchObject({ id: 'cl1', currentBook: { id: 'b1' } });
  });

  it('leaves the club without book', async () => {
    setup();
    const res = await call('PUT', 'clubs/cl1/current-book', { body: { bookId: null } });
    expect(res.statusCode).toBe(200);
    expect(sent(/UPDATE club_books SET is_current = false/)).toHaveLength(1);
    expect(sent(/INSERT INTO club_books/)).toHaveLength(0);
  });

  it('does nothing when the book is already the current one', async () => {
    setup({ current: 'b2' });
    const res = await call('PUT', 'clubs/cl1/current-book', { body: { bookId: 'b2' } });
    expect(res.statusCode).toBe(200);
    expect(mockSql.transaction).not.toHaveBeenCalled();
    expect(sent(/UPDATE club_books|INSERT INTO club_books/)).toHaveLength(0);
  });

  it('fixes a club with several current books instead of ignoring the choice', async () => {
    setup({ currents: ['b1', 'b2'] });
    const res = await call('PUT', 'clubs/cl1/current-book', { body: { bookId: 'b2' } });
    expect(res.statusCode).toBe(200);
    expect(mockSql.transaction).toHaveBeenCalledTimes(1);
    expect(sent(/UPDATE club_books SET is_current = false/)).toHaveLength(1);
    expect(sent(/INSERT INTO club_books/)[0].values).toContain('b2');
  });

  it('locks the club first, so two changes at once cannot leave two current books', async () => {
    setup();
    await call('PUT', 'clubs/cl1/current-book', { body: { bookId: 'b2' } });
    const texts = calls.map((c) => c.text);
    const lock = texts.findIndex((t) => /FROM clubs WHERE id = \? FOR UPDATE/.test(t));
    const close = texts.findIndex((t) => /UPDATE club_books SET is_current = false/.test(t));
    expect(lock).toBeGreaterThanOrEqual(0);
    expect(lock).toBeLessThan(close);
    const [statements] = mockSql.transaction.mock.calls[0] as unknown as [unknown[]];
    expect(statements).toHaveLength(3);
  });

  it('rejects non-admins, unknown books and bad bodies', async () => {
    setup({ role: 'member' });
    expect((await call('PUT', 'clubs/cl1/current-book', { body: { bookId: 'b2' } })).statusCode).toBe(403);
    setup({ bookExists: false });
    expect((await call('PUT', 'clubs/cl1/current-book', { body: { bookId: 'b404' } })).statusCode).toBe(404);
    setup();
    expect((await call('PUT', 'clubs/cl1/current-book', { body: { bookId: 7 } })).statusCode).toBe(400);
    expect((await call('PUT', 'clubs/cl1/current-book', { body: {} })).statusCode).toBe(400);
    expect(sent(/UPDATE club_books|INSERT INTO club_books/)).toHaveLength(0);
  });

  it('only lets admins add books to the history', async () => {
    answers = [
      [/SELECT id FROM clubs WHERE id/, () => [{ id: 'cl1', creator_id: 'u9' }]],
      [/SELECT id, creator_id FROM clubs WHERE id/, () => [{ id: 'cl1', creator_id: 'u9' }]],
      [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/SELECT role FROM club_members/, () => [{ role: 'member' }]],
      [/SELECT 1 FROM club_members/, () => [{ '?column?': 1 }]],
      [/SELECT id FROM books WHERE id/, () => [{ id: 'b2' }]],
    ];
    expect((await call('POST', 'clubs/cl1/books', { body: { bookId: 'b2', isCurrent: true } })).statusCode).toBe(403);
    expect(sent(/INSERT INTO club_books/)).toHaveLength(0);
  });
});
