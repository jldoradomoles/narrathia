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
    headers: {} as Record<string, string>,
    setHeader(name: string, value: string) {
      res.headers[name] = value;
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

async function call(method: string, path: string, query: Record<string, string> = {}, body?: unknown) {
  const req = { method, headers: {}, query: { path, ...query }, body } as unknown as VercelRequest;
  const res = fakeRes();
  await handler(req, res as unknown as VercelResponse);
  return res;
}

const sqlText = (i: number) => (mockSql.mock.calls[i][0] as TemplateStringsArray).join('?');

beforeEach(() => mockSql.mockReset());

describe('GET /api/books/similar', () => {
  it('needs a title and an author', async () => {
    expect((await call('GET', 'books/similar', { title: 'Rayuela' })).statusCode).toBe(400);
    expect((await call('GET', 'books/similar', { title: ' ', author: 'A' })).statusCode).toBe(400);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it('answers the catalogue books with the same title and author, searched by trigrams', async () => {
    mockSql.mockResolvedValueOnce([
      { id: 'b1', title: 'Cien años de soledad', author: 'García Márquez, Gabriel', isbn: null },
      { id: 'b2', title: 'Cien años de soledad', author: 'Otra Persona', isbn: null },
      { id: 'b3', title: 'Cien años de soledad: edición conmemorativa', author: 'Gabriel García Márquez', isbn: '9788420471839' },
    ]);
    const res = await call('GET', 'books/similar', { title: 'Cien Años de Soledad', author: 'Gabriel García Márquez' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      items: [
        { id: 'b1', title: 'Cien años de soledad', author: 'García Márquez, Gabriel', isbn: null },
        { id: 'b3', title: 'Cien años de soledad: edición conmemorativa', author: 'Gabriel García Márquez', isbn: '9788420471839' },
      ],
    });
    expect(sqlText(0)).toMatch(/title % \?/);
    expect(sqlText(0)).toMatch(/\? <% title/);
    expect(res.headers['Cache-Control']).toBeUndefined();
  });

  it('does not take books/similar for a book id', async () => {
    mockSql.mockResolvedValueOnce([]);
    const res = await call('GET', 'books/similar', { title: 'Rayuela', author: 'Julio Cortázar' });
    expect(res.body).toEqual({ items: [] });
  });
});

describe('POST /api/books/:id/isbn', () => {
  const ID = '6f1c0f7e-0000-4000-8000-0000000000aa';
  const book = {
    title: 'Cien años de soledad',
    author: 'Gabriel García Márquez',
    isbn: '978-84-9759-220-8',
    pageCount: 471,
    publishedDate: '2007',
    publisher: 'Debolsillo',
    synopsis: 'Macondo.',
    coverUrl: 'https://covers.example/c.jpg',
  };

  it('needs a valid ISBN and an existing id', async () => {
    expect((await call('POST', `books/${ID}/isbn`, {}, { ...book, isbn: null })).statusCode).toBe(400);
    expect((await call('POST', `books/${ID}/isbn`, {}, { ...book, isbn: '9788497592209' })).statusCode).toBe(400);
    expect((await call('POST', 'books/not-a-uuid/isbn', {}, book)).statusCode).toBe(404);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it('gives the ISBN to a book that had none and fills only its missing data', async () => {
    mockSql.mockResolvedValueOnce([{ banned: false }]).mockResolvedValueOnce([{ count: 1 }]).mockResolvedValueOnce([{ id: ID }]);
    const res = await call('POST', `books/${ID}/isbn`, {}, book);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ id: ID });
    const text = sqlText(2);
    expect(text).toMatch(/UPDATE books SET isbn = \?/);
    expect(text).toMatch(/cover_url\s*= COALESCE\(cover_url, \?/);
    expect(text).toMatch(/WHERE id = \? AND isbn IS NULL/);
    expect(mockSql.mock.calls[2].slice(1)).toEqual(
      expect.arrayContaining(['9788497592208', 471, '2007-01-01', 'Debolsillo', 'Macondo.', ID]),
    );
  });

  it('answers 409 when the book already has an ISBN', async () => {
    mockSql.mockResolvedValueOnce([{ banned: false }]).mockResolvedValueOnce([{ count: 1 }]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ isbn: '9780000000002' }]);
    const res = await call('POST', `books/${ID}/isbn`, {}, book);
    expect(res.statusCode).toBe(409);
  });

  it('answers 404 when the book does not exist', async () => {
    mockSql.mockResolvedValueOnce([{ banned: false }]).mockResolvedValueOnce([{ count: 1 }]).mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    expect((await call('POST', `books/${ID}/isbn`, {}, book)).statusCode).toBe(404);
  });

  it('answers 409 with the other book when the ISBN is already taken', async () => {
    mockSql
      .mockResolvedValueOnce([{ banned: false }])
      .mockResolvedValueOnce([{ count: 1 }])
      .mockRejectedValueOnce(Object.assign(new Error('duplicate'), { code: '23505' }))
      .mockResolvedValueOnce([{ id: 'b-other' }]);
    const res = await call('POST', `books/${ID}/isbn`, {}, book);
    expect(res.statusCode).toBe(409);
    expect(res.body).toMatchObject({ id: 'b-other' });
  });

  it('counts as adding a book for the daily limit', async () => {
    mockSql.mockResolvedValueOnce([{ banned: false }]).mockResolvedValueOnce([{ count: 31 }]);
    expect((await call('POST', `books/${ID}/isbn`, {}, book)).statusCode).toBe(429);
  });
});
