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
  genre_names: null,
  ...extra,
});

const CHALLENGES = [
  challenge({}),
  challenge({ id: 'c2', slug: 'la-vuelta-al-mundo', title: 'La vuelta al mundo', type: 'manual', is_monthly: false, art: 'globe', narra_quantity: 3 }),
  challenge({ id: 'c3', slug: 'maraton-lector', title: 'Maratón lector', type: 'books_count', target_value: 10, is_monthly: false, art: 'stack', narra_quantity: 5, narra_tier: 'plata' }),
];

function boardAnswers({ finished = [] as unknown[], completed = [] as unknown[], manual = [] as unknown[] } = {}) {
  answers = [
    [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
    [/FROM challenges c WHERE/, () => CHALLENGES],
    [/FROM user_books ub JOIN books b/, () => finished],
    [/AS reviews_total/, () => [{ reviews_total: 0, reviews_month: 0, club_posts_total: 0, club_posts_month: 0, forum_posts_total: 0, forum_posts_month: 0 }]],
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

describe('valid contributions', () => {
  it('counts only reviews with some text, equal texts once, and only the global forum', async () => {
    boardAnswers();
    await call('GET', 'challenge-board', { query: { today: '2026-12-15' } });
    const [counts] = sent(/AS reviews_total/);
    expect(counts.values).toContain(20);
    expect(counts.text).toMatch(/COUNT\(DISTINCT/);
    expect(counts.text).toMatch(/AS forum_posts_month/);
    expect(counts.text).toMatch(/p\.club_id IS NULL/);
  });

  it('counts a book of type manga as manga even without the genre', async () => {
    boardAnswers({ finished: [{ book_id: 'b1', book_type: 'manga', end_date: '2026-12-03', page_count: 120, genres: [], in_club: false }] });
    answers.unshift([/FROM challenges c WHERE/, () => [challenge({ id: 'c5', type: 'genre_books', genre_slugs: ['manga'] })]]);
    const res = await call('GET', 'challenge-board', { query: { today: '2026-12-15' } });
    expect((res.body as { items: { progress: number }[] }).items[0].progress).toBe(1);
  });
});

describe('challenges are no longer created or deleted by readers', () => {
  it('answers 405', async () => {
    expect((await call('POST', 'challenge-board', { body: {}, query: { today: '2026-12-15' } })).statusCode).toBe(405);
    expect((await call('DELETE', 'challenge-board/c9')).statusCode).toBe(405);
  });
});

describe('GET /api/badges', () => {
  it('counts how many times each badge was earned, recording what was just completed', async () => {
    boardAnswers({ finished: [{ book_id: 'b1', end_date: '2026-12-03', page_count: 120, genres: ['fantasia'], in_club: false }] });
    answers.unshift([/AS explorer/, () => [{ champion: 1, explorer: 2, critic: 0 }]]);
    const res = await call('GET', 'badges', { query: { today: '2026-12-15' } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      items: [{ key: 'gran-lector', count: 1 }, { key: 'explorador', count: 2 }, { key: 'critico', count: 0 }],
    });
    const insert = calls.findIndex((c) => /INSERT INTO user_challenges/.test(c.text));
    const count = calls.findIndex((c) => /AS explorer/.test(c.text));
    expect(insert).toBeGreaterThan(-1);
    expect(count).toBeGreaterThan(insert);
    expect(calls[count].values).toEqual(expect.arrayContaining(['u1', 'mensual-explorador', 'mensual-critico']));
  });

  it('rejects a malformed day and other methods', async () => {
    boardAnswers();
    expect((await call('GET', 'badges', { query: { today: 'hoy' } })).statusCode).toBe(400);
    expect((await call('POST', 'badges')).statusCode).toBe(405);
  });
});
