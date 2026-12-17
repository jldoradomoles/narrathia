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
  { body, query = {} }: { body?: unknown; query?: Record<string, string> } = {},
) {
  const req = { method, headers: { authorization: 'Bearer t' }, query: { path, ...query }, body } as unknown as VercelRequest;
  const res = fakeRes();
  await handler(req, res as unknown as VercelResponse);
  return res;
}

const sent = (pattern: RegExp) => calls.filter((c) => pattern.test(c.text));

const challenge = (extra: Record<string, unknown>) => ({
  id: 'c1', slug: 'descubre-un-genero', title: 'Descubre un género', description: 'Lee un libro de un género diferente al habitual.',
  type: 'new_genre', target_value: 1, genre_slugs: null, audience: 'todos', is_monthly: true, art: 'books', narra_quantity: 2, narra_tier: 'bronce',
  starts_on: null, ends_on: null, created_by: null, creator_username: null, creator_name: null, genre_names: null,
  ...extra,
});

const CHALLENGES = [
  challenge({}),
  challenge({ id: 'c2', slug: 'la-vuelta-al-mundo', title: 'La vuelta al mundo', type: 'manual', is_monthly: false, art: 'globe', narra_quantity: 3 }),
  challenge({ id: 'c3', slug: 'maraton-lector', title: 'Maratón lector', type: 'books_count', target_value: 10, audience: 'expertos', is_monthly: false, art: 'stack', narra_quantity: 5, narra_tier: 'plata' }),
];

function boardAnswers({ finished = [] as unknown[], completed = [] as unknown[], manual = [] as unknown[] } = {}) {
  answers = [
    [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
    [/FROM challenges c LEFT JOIN users u/, () => CHALLENGES],
    [/FROM user_books ub JOIN books b/, () => finished],
    [/AS reviews_total/, () => [{ reviews_total: 0, reviews_month: 0, club_posts_total: 0, club_posts_month: 0 }]],
    [/FROM challenge_books WHERE/, () => manual],
    [/FROM user_challenges WHERE/, () => completed],
  ];
}

beforeEach(() => {
  calls.length = 0;
  answers = [];
});

describe('GET /api/challenge-board', () => {
  it('lists the board with each challenge progress, in the month of the app day', async () => {
    boardAnswers({
      finished: [{ book_id: 'b1', end_date: '2026-12-03', page_count: 120, genres: ['fantasia'], in_club: false }],
      manual: [{ challenge_id: 'c2', period: '', n: 1 }],
    });
    const res = await call('GET', 'challenge-board', { query: { today: '2026-12-15' } });
    expect(res.statusCode).toBe(200);
    const { items } = res.body as { items: Record<string, unknown>[] };
    expect(items.map((i) => [i.id, i.progress, i.target, i.status])).toEqual([
      ['c1', 1, 1, 'completed'],
      ['c2', 1, 1, 'completed'],
      ['c3', 1, 10, 'active'],
    ]);
    expect(items[0]).toMatchObject({
      title: 'Descubre un género', audience: 'todos', isMonthly: true, art: 'books', reward: 2, tier: 'bronce', manual: false,
    });
    expect(items[2]).toMatchObject({ tier: 'plata' });
    expect(items[1]).toMatchObject({ manual: true });
    // The month window of the reviews and posts counts follows the app's day.
    expect(sent(/AS reviews_total/)[0].values).toContain('2026-12-01');
  });

  it('records the challenges just completed, monthly ones in their month', async () => {
    boardAnswers({
      finished: [{ book_id: 'b1', end_date: '2026-12-03', page_count: 120, genres: ['fantasia'], in_club: false }],
      manual: [{ challenge_id: 'c2', period: '', n: 1 }],
    });
    await call('GET', 'challenge-board', { query: { today: '2026-12-15' } });
    const inserts = sent(/INSERT INTO user_challenges/);
    expect(inserts).toHaveLength(2);
    expect(inserts[0].values).toEqual(expect.arrayContaining(['u1', 'c1', '2026-12']));
    expect(inserts[1].values).toEqual(expect.arrayContaining(['u1', 'c2', '']));
  });

  it('does not record a completion twice', async () => {
    boardAnswers({
      finished: [{ book_id: 'b1', end_date: '2026-12-03', page_count: 120, genres: ['fantasia'], in_club: false }],
      completed: [{ challenge_id: 'c1', period: '2026-12' }],
    });
    const res = await call('GET', 'challenge-board', { query: { today: '2026-12-15' } });
    expect(sent(/INSERT INTO user_challenges/)).toHaveLength(0);
    expect((res.body as { items: { status: string }[] }).items[0].status).toBe('completed');
  });

  it("does not count last month's completion of a monthly challenge", async () => {
    boardAnswers({ completed: [{ challenge_id: 'c1', period: '2026-11' }] });
    const res = await call('GET', 'challenge-board', { query: { today: '2026-12-15' } });
    expect((res.body as { items: { status: string }[] }).items[0].status).toBe('active');
  });

  it('hides finished community challenges and marks the reader\'s own', async () => {
    boardAnswers();
    answers.splice(1, 1, [
      /FROM challenges c LEFT JOIN users u/,
      () => [
        challenge({
          id: 'c9', slug: null, title: 'Fantasía a tope', type: 'genre_books', target_value: 5, genre_slugs: ['fantasia'],
          genre_names: ['Fantasía'], audience: 'comunidad', is_monthly: false, narra_quantity: 1,
          starts_on: '2026-12-01', ends_on: '2027-01-01', created_by: 'u1', creator_username: 'yo', creator_name: 'Yo',
        }),
      ],
    ]);
    const res = await call('GET', 'challenge-board', { query: { today: '2026-12-15' } });
    const query = sent(/FROM challenges c LEFT JOIN users u/)[0];
    expect(query.text).toMatch(/ends_on IS NULL OR c.ends_on >=/);
    expect(query.values).toContain('2026-12-15');
    expect((res.body as { items: unknown[] }).items[0]).toMatchObject({
      id: 'c9', audience: 'comunidad', endsOn: '2027-01-01', isMine: true,
      createdBy: { username: 'yo', displayName: 'Yo' }, genreNames: ['Fantasía'],
    });
  });

  it('rejects a malformed day', async () => {
    boardAnswers();
    const res = await call('GET', 'challenge-board', { query: { today: '15/12/2026' } });
    expect(res.statusCode).toBe(400);
  });
});

describe('GET /api/challenge-board/:id', () => {
  it('answers one challenge and the books picked for it', async () => {
    boardAnswers({ manual: [{ challenge_id: 'c2', period: '', n: 1 }] });
    answers.unshift([
      /FROM challenge_books cb JOIN books b/,
      () => [{ id: 'b9', title: 'Shōgun', author: 'James Clavell', cover_url: null }],
    ]);
    const res = await call('GET', 'challenge-board/c2', { query: { today: '2026-12-15' } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      item: { id: 'c2', progress: 1 },
      books: [{ id: 'b9', title: 'Shōgun', author: 'James Clavell', coverUrl: null }],
    });
  });

  it('answers 404 for a challenge off the board', async () => {
    boardAnswers();
    const res = await call('GET', 'challenge-board/nope', { query: { today: '2026-12-15' } });
    expect(res.statusCode).toBe(404);
  });
});

describe('POST /api/challenge-board/:id/books', () => {
  const pickAnswers = (finished: boolean, extra: Record<string, unknown> = {}) => {
    answers = [
      [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/FROM challenges WHERE id =/, () => [{ id: 'c2', type: 'manual', is_monthly: false, ...extra }]],
      [/FROM user_books WHERE user_id/, () => (finished ? [{ end_date: '2026-12-03' }] : [])],
    ];
  };

  it('adds a finished book to a manual challenge', async () => {
    pickAnswers(true);
    const res = await call('POST', 'challenge-board/c2/books', { body: { bookId: 'b9' }, query: { today: '2026-12-15' } });
    expect(res.statusCode).toBe(201);
    const insert = sent(/INSERT INTO challenge_books/)[0];
    expect(insert.values).toEqual(['u1', 'c2', '', 'b9']);
  });

  it('refuses a book the reader has not finished', async () => {
    pickAnswers(false);
    const res = await call('POST', 'challenge-board/c2/books', { body: { bookId: 'b9' }, query: { today: '2026-12-15' } });
    expect(res.statusCode).toBe(400);
    expect(sent(/INSERT INTO challenge_books/)).toHaveLength(0);
  });

  it('refuses a challenge that is not manual', async () => {
    pickAnswers(true, { type: 'books_count' });
    const res = await call('POST', 'challenge-board/c2/books', { body: { bookId: 'b9' }, query: { today: '2026-12-15' } });
    expect(res.statusCode).toBe(400);
  });

  it('refuses, for a monthly challenge, a book finished in another month', async () => {
    pickAnswers(true, { is_monthly: true });
    answers.unshift([/FROM user_books WHERE user_id/, () => [{ end_date: '2026-11-20' }]]);
    const res = await call('POST', 'challenge-board/c2/books', { body: { bookId: 'b9' }, query: { today: '2026-12-15' } });
    expect(res.statusCode).toBe(400);
  });
});

describe('DELETE /api/challenge-board/:id/books/:bookId', () => {
  it('takes the book out of the current period', async () => {
    answers = [
      [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/FROM challenges WHERE id =/, () => [{ id: 'c2', type: 'manual', is_monthly: false }]],
    ];
    const res = await call('DELETE', 'challenge-board/c2/books/b9', { query: { today: '2026-12-15' } });
    expect(res.statusCode).toBe(204);
    expect(sent(/DELETE FROM challenge_books/)[0].values).toEqual(['u1', 'c2', '', 'b9']);
  });
});

describe('GET /api/ranking', () => {
  const ROWS = [
    { id: 'u2', username: 'alvaro', display_name: 'Álvaro T.', avatar_url: null, narras: 40, rank: 1 },
    { id: 'u1', username: 'yo', display_name: 'Yo', avatar_url: 'preset:avatar-3', narras: 12, rank: 2 },
  ];

  beforeEach(() => {
    answers = [
      [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/WITH earned AS/, () => ROWS],
    ];
  });

  it('ranks everyone by Narras and marks the caller', async () => {
    const res = await call('GET', 'ranking', { query: { scope: 'general' } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      items: [
        { rank: 1, id: 'u2', username: 'alvaro', displayName: 'Álvaro T.', avatarUrl: null, narras: 40, isMe: false },
        { rank: 2, id: 'u1', username: 'yo', displayName: 'Yo', avatarUrl: 'preset:avatar-3', narras: 12, isMe: true },
      ],
    });
    const query = sent(/WITH earned AS/)[0];
    expect(query.values).toEqual(expect.arrayContaining([false, null]));
  });

  it('limits «Mi grupo» to the caller and their club mates', async () => {
    await call('GET', 'ranking', { query: { scope: 'group' } });
    const query = sent(/WITH earned AS/)[0];
    expect(query.text).toMatch(/club_members/);
    expect(query.values).toContain(true);
  });

  it('counts only the month for «Mensual»', async () => {
    await call('GET', 'ranking', { query: { scope: 'monthly', month: '2026-02' } });
    const query = sent(/WITH earned AS/)[0];
    expect(query.values).toEqual(expect.arrayContaining(['2026-02-01', '2026-02-28']));
  });

  it('rejects an unknown scope or a monthly ranking without a month', async () => {
    expect((await call('GET', 'ranking', { query: { scope: 'semanal' } })).statusCode).toBe(400);
    expect((await call('GET', 'ranking', { query: { scope: 'monthly' } })).statusCode).toBe(400);
  });
});

describe('POST /api/challenge-board', () => {
  const BODY = { title: 'Fantasía a tope', description: '', type: 'genre_books', targetValue: 10, genreSlugs: ['fantasia', 'terror'], months: 2 };

  const createAnswers = ({ createdThisMonth = 0, genres = [{ slug: 'fantasia', name: 'Fantasía' }, { slug: 'terror', name: 'Terror' }] } = {}) => {
    answers = [
      [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/AS created_this_month/, () => [{ created_this_month: createdThisMonth }]],
      [/FROM genres WHERE slug = ANY/, () => genres],
      [/INSERT INTO challenges/, () => [{ id: 'c9' }]],
    ];
  };

  it('creates a public community challenge with its Narras and end day', async () => {
    createAnswers();
    const res = await call('POST', 'challenge-board', { body: BODY, query: { today: '2026-12-15' } });
    expect(res.statusCode).toBe(201);
    expect(res.body).toEqual({ id: 'c9' });
    const insert = sent(/INSERT INTO challenges/)[0];
    expect(insert.text).toMatch(/'comunidad'/);
    expect(insert.values).toEqual(
      expect.arrayContaining([
        'Fantasía a tope', 'Lee 10 libros de Fantasía o Terror.', 'genre_books', 10, ['fantasia', 'terror'],
        'u1', 2, '2026-12-15', '2027-02-15',
      ]),
    );
    // The month of the limit is the app's month.
    expect(sent(/AS created_this_month/)[0].values).toContain('2026-12-01');
  });

  it('keeps the description the creator wrote', async () => {
    createAnswers();
    await call('POST', 'challenge-board', { body: { ...BODY, description: 'Dragones y más' }, query: { today: '2026-12-15' } });
    expect(sent(/INSERT INTO challenges/)[0].values).toContain('Dragones y más');
  });

  it('allows one challenge a month', async () => {
    createAnswers({ createdThisMonth: 1 });
    const res = await call('POST', 'challenge-board', { body: BODY, query: { today: '2026-12-15' } });
    expect(res.statusCode).toBe(429);
    expect(sent(/INSERT INTO challenges/)).toHaveLength(0);
  });

  it('refuses an invalid challenge or an unknown genre', async () => {
    createAnswers();
    expect((await call('POST', 'challenge-board', { body: { ...BODY, months: 6 }, query: { today: '2026-12-15' } })).statusCode).toBe(400);
    createAnswers({ genres: [{ slug: 'fantasia', name: 'Fantasía' }] });
    expect((await call('POST', 'challenge-board', { body: BODY, query: { today: '2026-12-15' } })).statusCode).toBe(400);
    expect(sent(/INSERT INTO challenges/)).toHaveLength(0);
  });
});

describe('DELETE /api/challenge-board/:id', () => {
  const deleteAnswers = ({ createdBy = 'u1', role = 'user', taken = false, audience = 'comunidad' } = {}) => {
    answers = [
      [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/SELECT created_by, audience, image_url FROM challenges/, () => [{ created_by: createdBy, audience }]],
      [/SELECT role FROM users/, () => [{ role }]],
      [/AS taken/, () => [{ taken }]],
    ];
  };

  it('lets the creator delete it while nobody else has completed it', async () => {
    deleteAnswers();
    const res = await call('DELETE', 'challenge-board/c9');
    expect(res.statusCode).toBe(204);
    expect(sent(/DELETE FROM challenges/)[0].values).toEqual(['c9']);
  });

  it('keeps it once someone else has completed it', async () => {
    deleteAnswers({ taken: true });
    expect((await call('DELETE', 'challenge-board/c9')).statusCode).toBe(409);
    expect(sent(/DELETE FROM challenges/)).toHaveLength(0);
  });

  it('refuses other readers but not admins', async () => {
    deleteAnswers({ createdBy: 'u2' });
    expect((await call('DELETE', 'challenge-board/c9')).statusCode).toBe(403);
    deleteAnswers({ createdBy: 'u2', role: 'admin', taken: true });
    expect((await call('DELETE', 'challenge-board/c9')).statusCode).toBe(204);
  });

  it("refuses Narrathia's own challenges", async () => {
    deleteAnswers({ createdBy: 'u1', audience: 'todos' });
    expect((await call('DELETE', 'challenge-board/c9')).statusCode).toBe(403);
  });
});
