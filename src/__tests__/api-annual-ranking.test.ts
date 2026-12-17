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

const reader = (position: number, id: string, books: number) => ({
  position, id, username: id, display_name: `Lector ${id}`, avatar_url: null, books,
});

/** The live standings of the year, the frozen ones and the winner rows. */
function annualAnswers({
  live = [] as unknown[], frozen = [] as unknown[], closedYears = [] as unknown[], winner = [] as unknown[],
  uncelebrated = [] as unknown[], celebrated = [] as unknown[], isWinner = [] as unknown[],
} = {}) {
  answers = [
    [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
    [/SELECT year FROM annual_reading_winners WHERE year = ANY/, () => closedYears],
    [/UPDATE annual_reading_winners SET celebrated_at/, () => celebrated],
    [/FROM annual_reading_winners WHERE user_id = \? AND celebrated_at IS NULL/, () => uncelebrated],
    [/SELECT 1 FROM annual_reading_winners WHERE year/, () => isWinner],
    [/FROM annual_reading_winners w LEFT JOIN users/, () => winner],
    [/FROM annual_reading_results r JOIN users/, () => frozen],
    [/WITH ranked AS .*SELECT \* FROM ranked/, () => live],
    [/FROM challenges c LEFT JOIN users u/, () => []],
    [/AS reviews_total/, () => [{ reviews_total: 0, reviews_month: 0, club_posts_total: 0, club_posts_month: 0 }]],
  ];
}

const closing = () => sent(/INSERT INTO annual_reading_winners/);

beforeEach(() => {
  calls.length = 0;
  answers = [];
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const at = (iso: string) => jest.useFakeTimers({ now: new Date(iso) });

describe('GET /api/annual-ranking', () => {
  it('ranks the year live before the cut-off', async () => {
    at('2026-12-17T10:00:00Z');
    annualAnswers({ live: [reader(1, 'u2', 12), reader(2, 'u1', 7)] });
    const res = await call('GET', 'annual-ranking');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      year: 2026, closed: false, closesAt: '2026-12-31T11:00:00.000Z', winner: null,
      items: [
        { position: 1, id: 'u2', username: 'u2', displayName: 'Lector u2', avatarUrl: null, books: 12, isMe: false },
        { position: 2, id: 'u1', username: 'u1', displayName: 'Lector u1', avatarUrl: null, books: 7, isMe: true },
      ],
    });
    expect(closing()).toHaveLength(0);
    const live = sent(/WITH ranked AS .*SELECT \* FROM ranked/)[0];
    expect(live.values).toEqual(expect.arrayContaining(['2026-01-01', '2026-12-31']));
    expect(live.text).toContain('ORDER BY COUNT(*) DESC, MAX(ub.end_date), u.created_at, u.id');
  });

  it('closes the year on the first visit after noon of 31 December', async () => {
    at('2026-12-31T11:05:00Z');
    annualAnswers();
    await call('GET', 'annual-ranking');
    expect(closing()).toHaveLength(1);
    expect(closing()[0].text).toContain('INSERT INTO annual_reading_results');
    expect(closing()[0].values).toContain(2026);
  });

  it('closing is a single idempotent statement', async () => {
    at('2026-12-31T11:05:00Z');
    annualAnswers();
    await call('GET', 'annual-ranking');
    expect(closing()[0].text).toContain('ON CONFLICT (year) DO NOTHING');
    expect(closing()[0].text).toContain('WHERE EXISTS (SELECT 1 FROM claimed)');
  });

  it('does not close a year that is already closed', async () => {
    at('2026-12-31T15:00:00Z');
    annualAnswers({ closedYears: [{ year: 2026 }] });
    await call('GET', 'annual-ranking');
    expect(closing()).toHaveLength(0);
  });

  it('closes the previous year on the first visit in January', async () => {
    at('2027-01-01T08:00:00Z');
    annualAnswers();
    const res = await call('GET', 'annual-ranking');
    expect(closing()).toHaveLength(1);
    expect(closing()[0].values).toContain(2026);
    expect(res.body).toMatchObject({ year: 2027, closed: false });
  });

  it('a closed year reads the frozen results and the winner', async () => {
    at('2026-12-31T15:00:00Z');
    annualAnswers({
      closedYears: [{ year: 2026 }],
      winner: [{ year: 2026, books_count: 12, username: 'u2', display_name: 'Lector u2' }],
      frozen: [reader(1, 'u2', 12), reader(2, 'u1', 7)],
    });
    const res = await call('GET', 'annual-ranking');
    expect(res.body).toMatchObject({
      year: 2026, closed: true, winner: { username: 'u2', displayName: 'Lector u2', books: 12 },
    });
    expect((res.body as { items: unknown[] }).items).toHaveLength(2);
    expect(sent(/WITH ranked AS .*SELECT \* FROM ranked/)).toHaveLength(0);
  });

  it('a closed year with no readers has no winner', async () => {
    at('2026-12-31T15:00:00Z');
    annualAnswers({ closedYears: [{ year: 2026 }], winner: [{ year: 2026, books_count: 0, username: null, display_name: null }] });
    const res = await call('GET', 'annual-ranking');
    expect(res.body).toMatchObject({ closed: true, winner: null, items: [] });
  });
});

describe('GET /api/challenge-board with the annual challenge', () => {
  it('carries the summary of the year and the win still to celebrate', async () => {
    at('2026-12-31T15:00:00Z');
    annualAnswers({
      closedYears: [{ year: 2026 }],
      winner: [{ year: 2026, books_count: 12, username: 'u1', display_name: 'Lector u1' }],
      frozen: [reader(1, 'u1', 12), reader(2, 'u2', 7)],
      uncelebrated: [{ year: 2026, books_count: 12 }],
    });
    const res = await call('GET', 'challenge-board', { query: { today: '2026-12-31' } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      items: [],
      annual: {
        year: 2026, closed: true,
        me: { position: 1, books: 12 },
        leader: { username: 'u1', displayName: 'Lector u1', books: 12 },
      },
      annualWin: { year: 2026, books: 12 },
    });
  });

  it('has no win to celebrate otherwise', async () => {
    at('2026-12-17T10:00:00Z');
    annualAnswers({ live: [reader(1, 'u2', 3)] });
    const res = await call('GET', 'challenge-board', { query: { today: '2026-12-17' } });
    expect(res.body).toMatchObject({
      annual: { year: 2026, closed: false, me: null, leader: { username: 'u2', books: 3 } },
      annualWin: null,
    });
  });
});

describe('GET /api/challenge-board when the annual part fails or closes', () => {
  it('closes the year before looking for a win to celebrate', async () => {
    at('2026-12-31T11:05:00Z');
    annualAnswers();
    await call('GET', 'challenge-board', { query: { today: '2026-12-31' } });
    const closeAt = calls.findIndex((c) => /INSERT INTO annual_reading_winners/.test(c.text));
    const winAt = calls.findIndex((c) => /WHERE user_id = \? AND celebrated_at IS NULL/.test(c.text));
    expect(closeAt).toBeGreaterThanOrEqual(0);
    expect(winAt).toBeGreaterThan(closeAt);
  });

  it('still lists the challenges if the annual tables are missing', async () => {
    at('2026-12-17T10:00:00Z');
    annualAnswers();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    answers.unshift([/annual_reading_winners|WITH ranked AS/, () => Promise.reject(new Error('relation "annual_reading_winners" does not exist'))]);
    const res = await call('GET', 'challenge-board', { query: { today: '2026-12-17' } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ items: [], annual: null, annualWin: null });
  });
});

describe('POST /api/annual-ranking/:year/celebrated', () => {
  it('marks the win as celebrated for the winner', async () => {
    annualAnswers({ celebrated: [{ year: 2026 }] });
    const res = await call('POST', 'annual-ranking/2026/celebrated');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ celebrated: true });
    expect(sent(/UPDATE annual_reading_winners SET celebrated_at = now\(\)/)[0].values).toEqual([2026, 'u1']);
  });

  it('is fine to celebrate twice', async () => {
    annualAnswers({ celebrated: [], isWinner: [{ '?column?': 1 }] });
    const res = await call('POST', 'annual-ranking/2026/celebrated');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ celebrated: true });
  });

  it('answers 404 to anyone else', async () => {
    annualAnswers();
    const res = await call('POST', 'annual-ranking/2026/celebrated');
    expect(res.statusCode).toBe(404);
  });

  it('answers 400 to a year that is not one', async () => {
    annualAnswers();
    const res = await call('POST', 'annual-ranking/abc/celebrated');
    expect(res.statusCode).toBe(400);
  });

  it('answers 405 to other methods', async () => {
    annualAnswers();
    const res = await call('GET', 'annual-ranking/2026/celebrated');
    expect(res.statusCode).toBe(405);
  });
});
