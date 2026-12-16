import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth } from '../../api/_auth';

const mockSql = Object.assign(jest.fn(), {
  transaction: jest.fn(),
  unsafe: jest.fn((s: string) => ({ unsafe: s })),
});
jest.mock('@neondatabase/serverless', () => ({ neon: () => mockSql }));
jest.mock('../../api/_auth', () => ({ requireAuth: jest.fn(async () => ({ clerkId: 'clerk_1' })) }));
const mockPut = jest.fn();
const mockDel = jest.fn();
jest.mock('@vercel/blob', () => ({
  put: (...args: unknown[]) => mockPut(...args),
  del: (...args: unknown[]) => mockDel(...args),
}));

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

async function call(method: string, path: string, body?: unknown) {
  const req = { method, headers: {}, query: { path }, body } as unknown as VercelRequest;
  const res = fakeRes();
  await handler(req, res as unknown as VercelResponse);
  return res;
}

const textOf = (strings: TemplateStringsArray) => strings.join('?').replace(/\s+/g, ' ');

/** Base64 of a (fake) JPEG of `size` bytes: it starts with the JPEG signature. */
const jpeg = (size = 100) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(size - 4)]).toString('base64');

const BLOB_HOST = 'https://abc123.public.blob.vercel-storage.com';

beforeEach(() => {
  mockSql.mockReset();
  mockSql.transaction.mockReset();
  mockPut.mockReset();
  mockDel.mockReset();
  // Rate limit counter: first use of the day.
  mockSql.mockImplementation(async () => [{ count: 1 }]);
  mockPut.mockImplementation(async (pathname: string) => ({ url: `${BLOB_HOST}/${pathname.replace('.jpg', '-x1y2.jpg')}` }));
});

describe('POST /api/uploads', () => {
  it('stores a JPEG in Blob under its kind and returns the URL', async () => {
    const res = await call('POST', 'uploads', { kind: 'avatar', data: jpeg() });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ url: expect.stringMatching(/^https:\/\/abc123\.public\.blob\.vercel-storage\.com\/avatar\/.+\.jpg$/) });
    expect(mockPut).toHaveBeenCalledTimes(1);
    const [pathname, body, options] = mockPut.mock.calls[0];
    expect(pathname).toMatch(/^avatar\/[\w-]+\.jpg$/);
    expect(Buffer.isBuffer(body)).toBe(true);
    expect((body as Buffer).length).toBe(100);
    expect(options).toMatchObject({ access: 'public', contentType: 'image/jpeg' });
  });

  it('accepts the other kinds', async () => {
    for (const kind of ['book-cover', 'club', 'challenge']) {
      const res = await call('POST', 'uploads', { kind, data: jpeg() });
      expect(res.statusCode).toBe(200);
    }
  });

  it('answers 401 without a session', async () => {
    (requireAuth as jest.Mock).mockRejectedValueOnce({ status: 401, error: 'Unauthorized' });
    const res = await call('POST', 'uploads', { kind: 'avatar', data: jpeg() });
    expect(res.statusCode).toBe(401);
    expect(mockPut).not.toHaveBeenCalled();
  });

  it('answers 405 to other methods', async () => {
    const res = await call('GET', 'uploads');
    expect(res.statusCode).toBe(405);
  });

  it('rejects an unknown kind', async () => {
    const res = await call('POST', 'uploads', { kind: 'wallpaper', data: jpeg() });
    expect(res.statusCode).toBe(400);
    expect(mockPut).not.toHaveBeenCalled();
  });

  it('rejects data that is not a JPEG', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]).toString('base64');
    for (const data of [png, '', 42, undefined]) {
      const res = await call('POST', 'uploads', { kind: 'avatar', data });
      expect(res.statusCode).toBe(400);
    }
    expect(mockPut).not.toHaveBeenCalled();
  });

  it('rejects images over 300 KB with 413', async () => {
    const res = await call('POST', 'uploads', { kind: 'avatar', data: jpeg(300 * 1024 + 1) });
    expect(res.statusCode).toBe(413);
    expect(mockPut).not.toHaveBeenCalled();
  });

  it('accepts an image of exactly 300 KB', async () => {
    const res = await call('POST', 'uploads', { kind: 'avatar', data: jpeg(300 * 1024) });
    expect(res.statusCode).toBe(200);
  });

  it('answers 429 past the daily limit', async () => {
    mockSql.mockImplementation(async (strings: TemplateStringsArray) =>
      textOf(strings).includes('api_rate_limits') ? [{ count: 21 }] : [],
    );
    const res = await call('POST', 'uploads', { kind: 'avatar', data: jpeg() });
    expect(res.statusCode).toBe(429);
    expect(mockPut).not.toHaveBeenCalled();
  });
});

describe('PATCH /api/users/me and the previous photo', () => {
  const ME_ROW = {
    id: 'u1', clerk_id: 'clerk_1', username: 'ana_lee', display_name: 'Ana', bio: null, avatar_url: null,
    role: 'user', created_at: '2026-12-01T00:00:00Z',
    level_id: 1, level_slug: 'aprendiz', level_name: 'Aprendiz', level_min_books: 0, level_next_min_books: 5,
    books_read: 2, to_read: 3, favorite_genres: [],
  };

  /** Mocks the database with `previous` as the stored avatar_url. */
  function mockDb(previous: string | null) {
    mockSql.mockImplementation(async (strings: TemplateStringsArray) => {
      const text = textOf(strings);
      if (text.includes('SELECT avatar_url FROM users')) return [{ avatar_url: previous }];
      return [ME_ROW];
    });
    mockSql.transaction.mockResolvedValue([[{ id: 'u1' }]]);
  }

  it('deletes the previous uploaded photo from Blob', async () => {
    mockDb(`${BLOB_HOST}/avatar/old-a1b2.jpg`);
    const res = await call('PATCH', 'users/me', { avatarUrl: 'preset:avatar-2' });
    expect(res.statusCode).toBe(200);
    expect(mockDel).toHaveBeenCalledWith(`${BLOB_HOST}/avatar/old-a1b2.jpg`);
  });

  it('keeps the photo when the avatar does not change', async () => {
    mockDb(`${BLOB_HOST}/avatar/old-a1b2.jpg`);
    await call('PATCH', 'users/me', { avatarUrl: `${BLOB_HOST}/avatar/old-a1b2.jpg` });
    await call('PATCH', 'users/me', { displayName: 'Ana B' });
    expect(mockDel).not.toHaveBeenCalled();
  });

  it('does not delete gallery avatars or URLs outside the Blob store', async () => {
    for (const previous of ['preset:avatar-3', 'https://example.com/me.jpg', null]) {
      mockDb(previous);
      await call('PATCH', 'users/me', { avatarUrl: 'preset:avatar-2' });
    }
    expect(mockDel).not.toHaveBeenCalled();
  });

  it('still answers 200 when deleting the old photo fails', async () => {
    mockDb(`${BLOB_HOST}/avatar/old-a1b2.jpg`);
    mockDel.mockRejectedValueOnce(new Error('Blob down'));
    const res = await call('PATCH', 'users/me', { avatarUrl: 'preset:avatar-2' });
    expect(res.statusCode).toBe(200);
  });
});
