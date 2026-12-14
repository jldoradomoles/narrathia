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

async function list(query: Record<string, string>) {
  const req = { method: 'GET', headers: {}, query: { path: 'books', ...query } } as unknown as VercelRequest;
  const res = fakeRes();
  await handler(req, res as unknown as VercelResponse);
  return res;
}

beforeEach(() => {
  mockSql.mockReset();
  mockSql.mockResolvedValueOnce([]).mockResolvedValueOnce([{ total: 0 }]);
});

/** The ORDER BY fragment passed to the list query. */
function orderOf() {
  const values = mockSql.mock.calls[0].slice(1) as unknown[];
  const fragment = values.find((v): v is { unsafe: string } => typeof v === 'object' && v !== null && 'unsafe' in v);
  return fragment?.unsafe;
}

describe('GET /api/books sort', () => {
  it('orders by title by default', async () => {
    const res = await list({});
    expect(res.statusCode).toBe(200);
    expect(orderOf()).toBe('b.title');
  });

  it('orders by best rating with sort=rating', async () => {
    await list({ sort: 'rating' });
    expect(orderOf()).toBe('b.avg_rating DESC NULLS LAST, b.rating_count DESC, b.title');
  });

  it('orders by newest with sort=recent', async () => {
    await list({ sort: 'recent' });
    expect(orderOf()).toBe('b.created_at DESC, b.title');
  });

  it('rejects an unknown sort', async () => {
    const res = await list({ sort: 'title; DROP TABLE books' });
    expect(res.statusCode).toBe(400);
    expect(mockSql).not.toHaveBeenCalled();
  });
});

describe('GET /api/reviews withText', () => {
  async function reviews(query: Record<string, string>) {
    const req = { method: 'GET', headers: {}, query: { path: 'reviews', ...query } } as unknown as VercelRequest;
    const res = fakeRes();
    await handler(req, res as unknown as VercelResponse);
    return res;
  }
  /** Query text, with fixed sql.unsafe fragments written in and other values as "?". */
  const textOf = ([strings, ...values]: unknown[]) =>
    (strings as TemplateStringsArray)
      .reduce((acc, part, i) => {
        if (i === 0) return part;
        const v = values[i - 1];
        const shown = typeof v === 'object' && v !== null && 'unsafe' in v ? (v as { unsafe: string }).unsafe : '?';
        return acc + shown + part;
      }, '')
      .replace(/\s+/g, ' ');

  it('counts and lists only reviews with text when withText=true', async () => {
    const res = await reviews({ bookId: 'b1', withText: 'true' });
    expect(res.statusCode).toBe(200);
    expect(mockSql).toHaveBeenCalledTimes(2);
    for (const call of mockSql.mock.calls) {
      expect(textOf(call)).toMatch(/btrim\(r\.body\) <> ''|btrim\(body\) <> ''/);
    }
  });

  it('keeps every review without the filter', async () => {
    await reviews({ bookId: 'b1' });
    for (const call of mockSql.mock.calls) {
      expect(textOf(call)).not.toMatch(/btrim/);
    }
  });
});

describe('GET /api/user-books bookId', () => {
  async function userBooks(query: Record<string, string>) {
    const req = { method: 'GET', headers: {}, query: { path: 'user-books', ...query } } as unknown as VercelRequest;
    const res = fakeRes();
    await handler(req, res as unknown as VercelResponse);
    return res;
  }

  it('filters the signed-in user list by book', async () => {
    mockSql.mockReset();
    mockSql.mockResolvedValueOnce([]);
    const res = await userBooks({ bookId: 'b1' });
    expect(res.statusCode).toBe(200);
    const [strings, ...values] = mockSql.mock.calls[0] as [TemplateStringsArray, ...unknown[]];
    expect(strings.join('?')).toMatch(/ub\.book_id = \?/);
    expect(values).toContain('b1');
  });

  it('keeps the whole list without a book', async () => {
    mockSql.mockReset();
    mockSql.mockResolvedValueOnce([]);
    await userBooks({});
    const [, ...values] = mockSql.mock.calls[0] as [TemplateStringsArray, ...unknown[]];
    expect(values).not.toContain('b1');
  });
});
