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

async function call(method: string, query: Record<string, string> = {}) {
  const req = {
    method,
    headers: { authorization: 'Bearer t' },
    query: { path: 'diary/summary', ...query },
  } as unknown as VercelRequest;
  const res = fakeRes();
  await handler(req, res as unknown as VercelResponse);
  return res;
}

beforeEach(() => {
  calls.length = 0;
  answers = [[/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]]];
});

describe('GET /api/diary/summary', () => {
  it('rejects a missing or invalid month', async () => {
    for (const month of [undefined, '2026-13', '2026-1', 'abc']) {
      const res = await call('GET', month === undefined ? {} : { month });
      expect(res.statusCode).toBe(400);
    }
  });

  it('rejects other methods', async () => {
    const res = await call('POST', { month: '2026-11' });
    expect(res.statusCode).toBe(405);
  });

  it('answers the month figures and reviews', async () => {
    answers.push(
      [
        /AS books_month/,
        () => [
          { books_month: 3, books_total: 14, pages_month: 842, pages_total: 4120, days_month: 20, days_total: 133 },
        ],
      ],
      [
        /FROM reviews r/,
        () => [
          {
            id: 'r1', rating: 4, body: 'Muy bueno', day: '2026-11-20',
            book_id: 'b1', title: 'Ficciones', author: 'Borges', cover_url: null,
          },
        ],
      ],
    );
    const res = await call('GET', { month: '2026-11' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      month: '2026-11',
      books: { month: 3, total: 14 },
      pages: { month: 842, total: 4120 },
      days: { month: 20, total: 133 },
      reviews: [
        {
          id: 'r1', rating: 4, body: 'Muy bueno', date: '2026-11-20',
          book: { id: 'b1', title: 'Ficciones', author: 'Borges', coverUrl: null },
        },
      ],
    });
  });

  it('answers zeros when there is nothing', async () => {
    answers.push([
      /AS books_month/,
      () => [
        { books_month: null, books_total: null, pages_month: null, pages_total: null, days_month: null, days_total: null },
      ],
    ]);
    const res = await call('GET', { month: '2026-11' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      month: '2026-11',
      books: { month: 0, total: 0 },
      pages: { month: 0, total: 0 },
      days: { month: 0, total: 0 },
      reviews: [],
    });
  });

  it("reads only the signed-in user's data", async () => {
    await call('GET', { month: '2026-11' });
    const queries = calls.filter((c) => /FROM user_books|FROM reviews/.test(c.text));
    expect(queries.length).toBe(2);
    for (const q of queries) expect(q.values).toContain('u1');
  });

  it("counts up to the app's day when it sends one", async () => {
    await call('GET', { month: '2026-12', today: '2026-12-16' });
    expect(calls.some((c) => /FROM user_books/.test(c.text) && c.values.includes('2026-12-16'))).toBe(true);
  });

  it('rejects an invalid day', async () => {
    const res = await call('GET', { month: '2026-12', today: '16/12/2026' });
    expect(res.statusCode).toBe(400);
  });

  it('passes the month bounds to SQL', async () => {
    await call('GET', { month: '2026-11' });
    expect(calls.some((c) => c.values.includes('2026-11-01'))).toBe(true);
  });
});
