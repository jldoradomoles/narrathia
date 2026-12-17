import type { VercelRequest, VercelResponse } from '@vercel/node';
import { readFileSync } from 'fs';
import { resolve } from 'path';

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
    headers: {} as Record<string, string>,
    setHeader(name: string, value: string) {
      res.headers[name.toLowerCase()] = value;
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

async function call(method: string, query: Record<string, string>, body?: unknown) {
  const req = { method, headers: {}, query, body } as unknown as VercelRequest;
  const res = fakeRes();
  await handler(req, res as unknown as VercelResponse);
  return res;
}

beforeEach(() => mockSql.mockReset());

describe('CDN cache of the public catalogue', () => {
  it('caches the genres for a day', async () => {
    mockSql.mockResolvedValueOnce([{ id: 1, slug: 'aventuras', name: 'Aventuras' }]);
    const res = await call('GET', { path: 'genres' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['cache-control']).toBe('public, s-maxage=86400, stale-while-revalidate=604800');
  });

  it('caches the book list for a minute', async () => {
    mockSql.mockResolvedValueOnce([]).mockResolvedValueOnce([{ total: 0 }]);
    const res = await call('GET', { path: 'books', sort: 'recent' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['cache-control']).toBe('public, s-maxage=60, stale-while-revalidate=300');
  });

  it('does not cache an error', async () => {
    const res = await call('GET', { path: 'books', sort: 'nope' });
    expect(res.statusCode).toBe(400);
    expect(res.headers['cache-control']).toBeUndefined();
  });

  it("does not cache what depends on the user, like their library", async () => {
    mockSql.mockResolvedValueOnce([]);
    const res = await call('GET', { path: 'user-books' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['cache-control']).toBeUndefined();
  });
});

describe('POST /api/books with an ISBN created at the same time by someone else', () => {
  it('answers 409 with that book when the unique ISBN index rejects the insert', async () => {
    mockSql
      .mockResolvedValueOnce([{ banned: false }])
      .mockResolvedValueOnce([{ count: 1 }]) // under the rate limit
      .mockResolvedValueOnce([]) // the check before inserting finds nothing…
      .mockRejectedValueOnce(Object.assign(new Error('duplicate key'), { code: '23505' })) // …but the insert loses the race
      .mockResolvedValueOnce([{ id: 'b-first' }]);
    const res = await call('POST', { path: 'books' }, { title: 'Rayuela', author: 'Julio Cortázar', isbn: '9788437604947' });
    expect(res.statusCode).toBe(409);
    expect(res.body).toEqual({ error: 'Book already in catalogue', id: 'b-first' });
  });
});

describe('database schema', () => {
  const schema = readFileSync(resolve(__dirname, '../../db/schema.sql'), 'utf-8');
  const migration = readFileSync(resolve(__dirname, '../../db/migrations/001-catalogue-indexes.sql'), 'utf-8');

  it.each([
    ['the unique ISBN', /CREATE UNIQUE INDEX (IF NOT EXISTS )?books_isbn_key\s+ON books \(isbn\)/],
    ['pg_trgm', /CREATE EXTENSION IF NOT EXISTS pg_trgm/],
    ['the trigram index on title', /CREATE INDEX (IF NOT EXISTS )?books_title_trgm_idx\s+ON books USING gin \(title gin_trgm_ops\)/],
    ['the trigram index on author', /CREATE INDEX (IF NOT EXISTS )?books_author_trgm_idx\s+ON books USING gin \(author gin_trgm_ops\)/],
  ])('the schema and its migration declare %s', (_, pattern) => {
    expect(schema).toMatch(pattern);
    expect(migration).toMatch(pattern);
  });
});
