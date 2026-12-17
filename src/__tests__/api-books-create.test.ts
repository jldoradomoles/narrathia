import type { VercelRequest, VercelResponse } from '@vercel/node';

const mockSql = Object.assign(jest.fn(), {
  transaction: jest.fn(),
  unsafe: jest.fn((s: string) => ({ unsafe: s })),
});
jest.mock('@neondatabase/serverless', () => ({ neon: () => mockSql }));
jest.mock('../../api/_auth', () => ({ requireAuth: jest.fn(async () => ({ clerkId: 'clerk_1' })) }));

// eslint-disable-next-line import/first
import handler from '../../api/router';
// eslint-disable-next-line import/first
import { normalizeIsbn } from '../../api/_isbn';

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

const originalFetch = global.fetch;
beforeEach(() => mockSql.mockReset());
afterEach(() => {
  global.fetch = originalFetch;
});

describe('normalizeIsbn', () => {
  it('accepts a valid ISBN-13 with dashes or spaces', () => {
    expect(normalizeIsbn('978-84-376-0494-7')).toBe('9788437604947');
    expect(normalizeIsbn('978 84 376 0494 7')).toBe('9788437604947');
  });

  it('turns a valid ISBN-10 into its ISBN-13', () => {
    expect(normalizeIsbn('84-376-0494-X')).toBe('9788437604947');
    expect(normalizeIsbn('080442957X')).toBe('9780804429573');
  });

  it('rejects a wrong check digit or length', () => {
    expect(normalizeIsbn('9788437604948')).toBeNull();
    expect(normalizeIsbn('12345')).toBeNull();
    expect(normalizeIsbn('5901234123457')).toBeNull(); // an EAN-13 that is not a book
  });
});

describe('POST /api/books', () => {
  const valid = { title: 'Cien años de soledad', author: 'Gabriel García Márquez' };

  it('needs a title and an author', async () => {
    expect((await call('POST', 'books', { author: 'A' })).statusCode).toBe(400);
    expect((await call('POST', 'books', { title: '  ', author: 'A' })).statusCode).toBe(400);
    expect((await call('POST', 'books', { title: 'T' })).statusCode).toBe(400);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it('rejects an invalid ISBN, type, page count, date or cover', async () => {
    for (const extra of [
      { isbn: '9788437604948' },
      { type: 'magazine' },
      { pageCount: 0 },
      { pageCount: 'many' },
      { publishedDate: '1967-13-40' },
      { coverUrl: 'http://example.com/c.jpg' },
      { genres: 'novela' },
    ]) {
      const res = await call('POST', 'books', { ...valid, ...extra });
      expect([res.statusCode, extra]).toEqual([400, extra]);
    }
    expect(mockSql).not.toHaveBeenCalled();
  });

  it('answers 409 with the existing book when the ISBN is already in the catalogue', async () => {
    mockSql.mockResolvedValueOnce([{ banned: false }]).mockResolvedValueOnce([{ count: 1 }]).mockResolvedValueOnce([{ id: 'b-old' }]);
    const res = await call('POST', 'books', { ...valid, isbn: '978-84-376-0494-7' });
    expect(res.statusCode).toBe(409);
    expect(res.body).toMatchObject({ id: 'b-old' });
  });

  it('creates the book with its genres in one statement', async () => {
    mockSql.mockResolvedValueOnce([{ banned: false }]).mockResolvedValueOnce([{ count: 1 }]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 'b-new' }]);
    const res = await call('POST', 'books', {
      ...valid,
      isbn: '84-376-0494-X',
      type: 'book',
      pageCount: 471,
      publishedDate: '1967',
      synopsis: 'Macondo.',
      coverUrl: 'https://covers.example/c.jpg',
      publisher: 'Cátedra',
      genres: ['realismo-magico', 'clasicos'],
    });
    expect(res.statusCode).toBe(201);
    expect(res.body).toEqual({ id: 'b-new' });
    const [strings, ...values] = mockSql.mock.calls[3] as [TemplateStringsArray, ...unknown[]];
    const text = strings.join('?');
    expect(text).toMatch(/INSERT INTO books/);
    expect(text).toMatch(/INSERT INTO book_genres/);
    expect(values).toEqual(
      expect.arrayContaining([
        'Cien años de soledad',
        'Gabriel García Márquez',
        '9788437604947',
        471,
        '1967-01-01',
        ['realismo-magico', 'clasicos'],
      ]),
    );
  });
});

describe('GET /api/books/isbn/:isbn', () => {
  const json = (body: unknown, ok = true) => Promise.resolve({ ok, status: ok ? 200 : 500, json: () => Promise.resolve(body) });

  it('rejects an invalid ISBN', async () => {
    const res = await call('GET', 'books/isbn/123');
    expect(res.statusCode).toBe(400);
  });

  it('returns the catalogue book when it is already there, without asking outside', async () => {
    global.fetch = jest.fn() as unknown as typeof fetch;
    mockSql.mockResolvedValueOnce([{ book: { id: 'b1', title: 'T', author: 'A' }, cached: null }]);
    const res = await call('GET', 'books/isbn/9788437604947');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ isbn: '9788437604947', book: { id: 'b1', title: 'T', author: 'A' }, found: null });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('finds the data in Google Books', async () => {
    mockSql.mockResolvedValueOnce([{ book: null, cached: null }]).mockResolvedValueOnce([{ count: 1 }]);
    const urls: string[] = [];
    global.fetch = jest.fn((url: string) => {
      urls.push(url);
      return json({
        totalItems: 1,
        items: [
          {
            volumeInfo: {
              title: 'Cien años de soledad',
              authors: ['Gabriel García Márquez'],
              description: 'Macondo.',
              pageCount: 471,
              publishedDate: '2007-03',
              publisher: 'Cátedra',
              language: 'es',
              imageLinks: { thumbnail: 'http://books.google.com/c.jpg' },
            },
          },
        ],
      });
    }) as unknown as typeof fetch;
    const res = await call('GET', 'books/isbn/978-84-376-0494-7');
    expect(urls[0]).toContain('googleapis.com/books/v1/volumes?q=isbn:9788437604947');
    expect(res.body).toEqual({
      isbn: '9788437604947',
      book: null,
      found: {
        title: 'Cien años de soledad',
        author: 'Gabriel García Márquez',
        synopsis: 'Macondo.',
        pageCount: 471,
        publishedDate: '2007-03-01',
        publisher: 'Cátedra',
        language: 'es',
        coverUrl: 'https://books.google.com/c.jpg',
      },
    });
  });

  it('falls back to Open Library when Google Books has nothing', async () => {
    mockSql.mockResolvedValueOnce([{ book: null, cached: null }]).mockResolvedValueOnce([{ count: 1 }]);
    global.fetch = jest.fn((url: string) =>
      url.includes('googleapis')
        ? json({ totalItems: 0 })
        : json({
            'ISBN:9788437604947': {
              title: 'Cien años de soledad',
              authors: [{ name: 'Gabriel García Márquez' }],
              number_of_pages: 471,
              publish_date: 'March 2007',
              publishers: [{ name: 'Cátedra' }],
              cover: { medium: 'https://covers.openlibrary.org/b/id/1-M.jpg' },
            },
          }),
    ) as unknown as typeof fetch;
    const res = await call('GET', 'books/isbn/9788437604947');
    expect(res.body).toMatchObject({
      book: null,
      found: {
        title: 'Cien años de soledad',
        author: 'Gabriel García Márquez',
        pageCount: 471,
        publishedDate: '2007-01-01',
        publisher: 'Cátedra',
        coverUrl: 'https://covers.openlibrary.org/b/id/1-M.jpg',
      },
    });
  });

  it('answers found: null when nobody knows the ISBN or the services fail', async () => {
    mockSql.mockResolvedValueOnce([{ book: null, cached: null }]).mockResolvedValueOnce([{ count: 1 }]);
    global.fetch = jest.fn(() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
    const res = await call('GET', 'books/isbn/9788437604947');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ isbn: '9788437604947', book: null, found: null });
  });
});
