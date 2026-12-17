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

  it('orders by most reviews, and at random among equals, with sort=popular', async () => {
    await list({ sort: 'popular' });
    expect(orderOf()).toBe('b.rating_count DESC, random()');
  });

  it('keeps the same random order on every page when sort=popular has a seed', async () => {
    await list({ sort: 'popular', seed: '12345', offset: '10' });
    expect(orderOf()).toBe("b.rating_count DESC, md5(b.id::text || '12345'), b.id");
  });

  it.each(['abc', '0', '-1', '2147483648', "1' OR '1"])('rejects the seed %p', async (seed) => {
    const res = await list({ sort: 'popular', seed });
    expect(res.statusCode).toBe(400);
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

describe('GET /api/reviews mine', () => {
  async function reviews(query: Record<string, string>) {
    const req = { method: 'GET', headers: {}, query: { path: 'reviews', ...query } } as unknown as VercelRequest;
    const res = fakeRes();
    await handler(req, res as unknown as VercelResponse);
    return res;
  }

  it('keeps only the signed-in user review with mine=true', async () => {
    const res = await reviews({ bookId: 'b1', mine: 'true' });
    expect(res.statusCode).toBe(200);
    for (const call of mockSql.mock.calls) {
      const [strings, ...values] = call as [TemplateStringsArray, ...unknown[]];
      expect(strings.join('?')).toMatch(/u\.clerk_id = \?|clerk_id = \?/);
      expect(values).toContain('clerk_1');
    }
  });

  it('answers 401 to mine=true without a session', async () => {
    const { requireAuth } = jest.requireMock('../../api/_auth') as { requireAuth: jest.Mock };
    requireAuth.mockRejectedValueOnce({ status: 401, error: 'Unauthorized' });
    const res = await reviews({ bookId: 'b1', mine: 'true' });
    expect(res.statusCode).toBe(401);
  });
});

describe('GET /api/user-books review', () => {
  it("joins the user's own review of each book", async () => {
    mockSql.mockReset();
    mockSql.mockResolvedValueOnce([
      {
        id: 'ub1', status: 'finished', current_page: null, start_date: '2026-11-01', end_date: '2026-11-20',
        is_favorite: false, created_at: 'c', updated_at: 'u', book_id: 'b1', book_title: 'T', book_author: 'A',
        book_type: 'book', book_cover_url: null, review_id: 'r1', review_rating: 4, review_body: 'Bien',
      },
      {
        id: 'ub2', status: 'want', current_page: null, start_date: null, end_date: null,
        is_favorite: false, created_at: 'c', updated_at: 'u', book_id: 'b2', book_title: 'T2', book_author: 'A2',
        book_type: 'book', book_cover_url: null, review_id: null, review_rating: null, review_body: null,
      },
    ]);
    const req = { method: 'GET', headers: {}, query: { path: 'user-books' } } as unknown as VercelRequest;
    const res = fakeRes();
    await handler(req, res as unknown as VercelResponse);
    const [strings] = mockSql.mock.calls[0] as [TemplateStringsArray];
    expect(strings.join('?')).toMatch(/LEFT JOIN reviews r ON r\.user_id = ub\.user_id AND r\.book_id = ub\.book_id/);
    const body = res.body as { review: unknown }[];
    expect(body[0].review).toEqual({ id: 'r1', rating: 4, body: 'Bien' });
    expect(body[1].review).toBeNull();
  });

  it('lists the genre slugs of each book', async () => {
    mockSql.mockReset();
    mockSql.mockResolvedValueOnce([
      {
        id: 'ub1', status: 'finished', current_page: null, start_date: null, end_date: null,
        is_favorite: false, created_at: 'c', updated_at: 'u', book_id: 'b1', book_title: 'T', book_author: 'A',
        book_type: 'book', book_cover_url: null, review_id: null, review_rating: null, review_body: null,
        book_genres: ['aventuras', 'novela-historica'],
      },
      {
        id: 'ub2', status: 'want', current_page: null, start_date: null, end_date: null,
        is_favorite: false, created_at: 'c', updated_at: 'u', book_id: 'b2', book_title: 'T2', book_author: 'A2',
        book_type: 'book', book_cover_url: null, review_id: null, review_rating: null, review_body: null,
        book_genres: null,
      },
    ]);
    const req = { method: 'GET', headers: {}, query: { path: 'user-books' } } as unknown as VercelRequest;
    const res = fakeRes();
    await handler(req, res as unknown as VercelResponse);
    const [strings] = mockSql.mock.calls[0] as [TemplateStringsArray];
    expect(strings.join('?')).toMatch(/FROM book_genres bg JOIN genres g ON g\.id = bg\.genre_id/);
    const body = res.body as { book: { genres: string[] } }[];
    expect(body[0].book.genres).toEqual(['aventuras', 'novela-historica']);
    expect(body[1].book.genres).toEqual([]);
  });
});
