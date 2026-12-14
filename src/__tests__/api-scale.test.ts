import type { VercelRequest, VercelResponse } from '@vercel/node';

type Call = { text: string; values: unknown[] };
const calls: Call[] = [];
/** Answers each SQL statement with the first handler whose pattern matches its text. */
let answers: [RegExp, (values: unknown[]) => unknown][] = [];

const mockSql = Object.assign(
  jest.fn((strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join('?');
    calls.push({ text, values });
    const hit = answers.find(([pattern]) => pattern.test(text));
    if (!hit) return Promise.resolve([]);
    try {
      return Promise.resolve(hit[1](values));
    } catch (e) {
      return Promise.reject(e);
    }
  }),
  {
    transaction: jest.fn((queries: Promise<unknown>[]) => Promise.all(queries)),
    unsafe: jest.fn((s: string) => ({ unsafe: s })),
  },
);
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

async function call(method: string, path: string, body?: unknown, query: Record<string, string> = {}) {
  const req = { method, headers: {}, query: { path, ...query }, body } as unknown as VercelRequest;
  const res = fakeRes();
  await handler(req, res as unknown as VercelResponse);
  return res;
}

const sent = (pattern: RegExp) => calls.filter((c) => pattern.test(c.text));
const json = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });
const GOOGLE_HIT = {
  items: [{ volumeInfo: { title: 'Rayuela', authors: ['Julio Cortázar'] } }],
};
const FOUND = {
  title: 'Rayuela', author: 'Julio Cortázar', synopsis: null, pageCount: null,
  publishedDate: null, publisher: null, language: null, coverUrl: null,
};

const originalFetch = global.fetch;
const originalKey = process.env.GOOGLE_BOOKS_API_KEY;
beforeEach(() => {
  calls.length = 0;
  answers = [];
  mockSql.transaction.mockClear();
  delete process.env.GOOGLE_BOOKS_API_KEY;
});
afterEach(() => {
  global.fetch = originalFetch;
  if (originalKey === undefined) delete process.env.GOOGLE_BOOKS_API_KEY;
  else process.env.GOOGLE_BOOKS_API_KEY = originalKey;
});

/** Not in the catalogue, nothing cached, under the rate limit. */
function freshIsbn(count = 1) {
  answers = [
    [/FROM books WHERE isbn/, () => [{ book: null, cached: null }]],
    [/INSERT INTO api_rate_limits/, () => [{ count }]],
  ];
}

describe('GET /api/books/isbn/:isbn — Google Books key', () => {
  it('sends the API key when GOOGLE_BOOKS_API_KEY is set', async () => {
    process.env.GOOGLE_BOOKS_API_KEY = 'k-123';
    freshIsbn();
    const urls: string[] = [];
    global.fetch = jest.fn((url: string) => (urls.push(url), json(GOOGLE_HIT))) as unknown as typeof fetch;
    await call('GET', 'books/isbn/9788437604947');
    expect(urls[0]).toMatch(/googleapis\.com.*&key=k-123$/);
  });

  it('asks without a key when there is none', async () => {
    freshIsbn();
    const urls: string[] = [];
    global.fetch = jest.fn((url: string) => (urls.push(url), json(GOOGLE_HIT))) as unknown as typeof fetch;
    await call('GET', 'books/isbn/9788437604947');
    expect(urls[0]).not.toContain('key=');
  });
});

describe('GET /api/books/isbn/:isbn — cache of outside lookups', () => {
  it('answers from the cache without asking outside', async () => {
    answers = [[/FROM books WHERE isbn/, () => [{ book: null, cached: { result: FOUND } }]]];
    global.fetch = jest.fn() as unknown as typeof fetch;
    const res = await call('GET', 'books/isbn/9788437604947');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ isbn: '9788437604947', book: null, found: FOUND });
    expect(global.fetch).not.toHaveBeenCalled();
    expect(sent(/api_rate_limits/)).toHaveLength(0);
  });

  it('a cached "nobody knows it" is an answer too', async () => {
    answers = [[/FROM books WHERE isbn/, () => [{ book: null, cached: { result: null } }]]];
    global.fetch = jest.fn() as unknown as typeof fetch;
    const res = await call('GET', 'books/isbn/9788437604947');
    expect(res.body).toEqual({ isbn: '9788437604947', book: null, found: null });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('only reads cache entries that are still fresh', async () => {
    answers = [[/FROM books WHERE isbn/, () => [{ book: null, cached: { result: FOUND } }]]];
    await call('GET', 'books/isbn/9788437604947');
    expect(sent(/FROM books WHERE isbn/)[0].text).toMatch(/fetched_at > now\(\) - CASE WHEN result IS NULL/);
  });

  it('stores what the outside catalogues answered', async () => {
    freshIsbn();
    global.fetch = jest.fn(() => json(GOOGLE_HIT)) as unknown as typeof fetch;
    await call('GET', 'books/isbn/9788437604947');
    const [store] = sent(/INSERT INTO isbn_lookups/);
    expect(store.text).toMatch(/ON CONFLICT \(isbn\) DO UPDATE/);
    expect(store.values).toContain('9788437604947');
    expect(store.values).toContainEqual(JSON.stringify(FOUND));
  });

  it('does not store anything when the catalogues could not be reached', async () => {
    freshIsbn();
    global.fetch = jest.fn(() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
    const res = await call('GET', 'books/isbn/9788437604947');
    expect(res.body).toEqual({ isbn: '9788437604947', book: null, found: null });
    expect(sent(/INSERT INTO isbn_lookups/)).toHaveLength(0);
  });
});

describe('rate limits', () => {
  it('stops outside ISBN lookups past 100 an hour', async () => {
    freshIsbn(101);
    global.fetch = jest.fn() as unknown as typeof fetch;
    const res = await call('GET', 'books/isbn/9788437604947');
    expect(res.statusCode).toBe(429);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(sent(/INSERT INTO api_rate_limits/)[0].values).toEqual(expect.arrayContaining(['clerk_1', 'isbn-lookup', 3600]));
  });

  it('stops adding books past 30 a day', async () => {
    answers = [[/INSERT INTO api_rate_limits/, () => [{ count: 31 }]]];
    const res = await call('POST', 'books', { title: 'Rayuela', author: 'Julio Cortázar' });
    expect(res.statusCode).toBe(429);
    expect(sent(/INSERT INTO books/)).toHaveLength(0);
    expect(sent(/INSERT INTO api_rate_limits/)[0].values).toEqual(expect.arrayContaining(['clerk_1', 'book-create', 86400]));
  });

  it('lets the request through under the limit and forgets old windows', async () => {
    answers = [
      [/INSERT INTO api_rate_limits/, () => [{ count: 30 }]],
      [/INSERT INTO books/, () => [{ id: 'b-new' }]],
    ];
    const res = await call('POST', 'books', { title: 'Rayuela', author: 'Julio Cortázar' });
    expect(res.statusCode).toBe(201);
    expect(sent(/INSERT INTO api_rate_limits/)[0].text).toMatch(/DELETE FROM api_rate_limits/);
  });
});

describe('PUT /api/reading/:bookId', () => {
  const BOOK = '6f1c0f7e-0000-4000-8000-000000000001';
  function signedIn() {
    answers = [
      [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/INSERT INTO user_books/, () => [{ id: 'ub1' }]],
      [/INSERT INTO reviews/, () => [{ id: 'r1' }]],
    ];
  }

  it('saves the library entry and the review in one transaction', async () => {
    signedIn();
    const res = await call('PUT', `reading/${BOOK}`, {
      startDate: '2026-11-01', endDate: '2026-11-20', rating: 4, body: '  Me encantó  ',
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ entryId: 'ub1', reviewId: 'r1' });
    expect(mockSql.transaction).toHaveBeenCalledTimes(1);
    const [entry] = sent(/INSERT INTO user_books/);
    expect(entry.text).toMatch(/ON CONFLICT \(user_id, book_id\) DO UPDATE/);
    expect(entry.values).toEqual(expect.arrayContaining(['u1', BOOK, 'finished', '2026-11-01', '2026-11-20']));
    const [review] = sent(/INSERT INTO reviews/);
    expect(review.text).toMatch(/ON CONFLICT \(user_id, book_id\) DO UPDATE/);
    expect(review.values).toEqual(expect.arrayContaining([4, 'Me encantó']));
  });

  it('without an end date the book is being read, and without a rating the review is left alone', async () => {
    signedIn();
    const res = await call('PUT', `reading/${BOOK}`, { startDate: '2026-12-01', endDate: null, rating: null, body: '' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ entryId: 'ub1', reviewId: null });
    expect(sent(/INSERT INTO user_books/)[0].values).toContain('reading');
    expect(sent(/INSERT INTO reviews/)).toHaveLength(0);
  });

  it('rejects bad dates, ratings or text', async () => {
    signedIn();
    for (const bad of [
      { startDate: '2026-13-01' },
      { endDate: 'ayer' },
      { rating: 6 },
      { rating: 2.5 },
      { body: 42 },
      { startDate: '2026-12-02', endDate: '2026-12-01' },
    ]) {
      const res = await call('PUT', `reading/${BOOK}`, { startDate: null, endDate: null, rating: null, body: '', ...bad });
      expect([res.statusCode, bad]).toEqual([400, bad]);
    }
    expect(mockSql.transaction).not.toHaveBeenCalled();
  });

  it('answers 404 when the book does not exist', async () => {
    signedIn();
    mockSql.transaction.mockImplementationOnce(() => Promise.reject(Object.assign(new Error('fk'), { code: '23503' })));
    const res = await call('PUT', `reading/${BOOK}`, { startDate: null, endDate: null, rating: null, body: '' });
    expect(res.statusCode).toBe(404);
  });
});

describe('GET /api/books counts in the same query', () => {
  it('takes the total from COUNT(*) OVER () instead of a second query', async () => {
    answers = [[/FROM books b/, () => [{ id: 'b1', title: 'T', author: 'A', type: 'book', genres: [], total: 7 }]]];
    const res = await call('GET', 'books', undefined, { q: 'cien' });
    expect(res.body).toMatchObject({ total: 7 });
    expect(calls).toHaveLength(1);
    expect(calls[0].text).toMatch(/COUNT\(\*\) OVER \(\)/);
  });

  it('still counts when the page is past the end', async () => {
    answers = [
      [/COUNT\(\*\)::int AS total/, () => [{ total: 3 }]],
      [/FROM books b/, () => []],
    ];
    const res = await call('GET', 'books', undefined, { offset: '40' });
    expect(res.body).toMatchObject({ items: [], total: 3 });
  });
});
