// Own images (uploaded to Vercel Blob) on clubs, forum posts and community challenges.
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
jest.mock('../../api/_auth', () => ({ requireAuth: async () => ({ clerkId: 'clerk_1' }) }));
const mockDel = jest.fn();
jest.mock('@vercel/blob', () => ({ put: jest.fn(), del: (...args: unknown[]) => mockDel(...args) }));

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

async function call(method: string, path: string, { body, query = {} }: { body?: unknown; query?: Record<string, string> } = {}) {
  const req = { method, headers: { authorization: 'Bearer t' }, query: { path, ...query }, body } as unknown as VercelRequest;
  const res = fakeRes();
  await handler(req, res as unknown as VercelResponse);
  return res;
}

const sent = (pattern: RegExp) => calls.filter((c) => pattern.test(c.text));

const BLOB = 'https://abc123.public.blob.vercel-storage.com';
const photo = (folder: string, name = 'a1b2') => `${BLOB}/${folder}/${name}.jpg`;

beforeEach(() => {
  calls.length = 0;
  answers = [];
  mockDel.mockReset();
});

describe('POST /api/uploads', () => {
  it('accepts images for forum posts', async () => {
    const { put } = jest.requireMock('@vercel/blob') as { put: jest.Mock };
    put.mockResolvedValueOnce({ url: photo('post') });
    answers = [[/INSERT INTO api_rate_limits/, () => [{ count: 1 }]]];
    const data = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(96)]).toString('base64');
    const res = await call('POST', 'uploads', { body: { kind: 'post', data } });
    expect(res.statusCode).toBe(200);
    expect(put.mock.calls[0][0]).toMatch(/^post\/[\w-]+\.jpg$/);
  });
});

describe('club photos', () => {
  const createAnswers = () => {
    answers = [
      [/INSERT INTO api_rate_limits/, () => [{ count: 1 }]],
      [/FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/INSERT INTO clubs/, (v) => [{ id: 'cl9', name: v[0], description: v[1], cover_url: v[2], is_public: true, creator_id: 'u1', created_at: 'x', updated_at: 'x' }]],
    ];
  };

  it('accepts a photo uploaded for clubs as the cover, and no other URL', async () => {
    createAnswers();
    for (const coverUrl of [photo('avatar'), 'https://example.com/club/a.jpg', `http://abc.public.blob.vercel-storage.com/club/a.jpg`]) {
      expect((await call('POST', 'clubs', { body: { name: 'A', coverUrl } })).statusCode).toBe(400);
    }
    const res = await call('POST', 'clubs', { body: { name: 'A', coverUrl: photo('club') } });
    expect(res.statusCode).toBe(201);
    expect((res.body as { coverUrl: string }).coverUrl).toBe(photo('club'));
  });

  const DETAIL_ROW = {
    id: 'cl1', name: 'Club', description: null, cover_url: photo('club', 'new'), is_public: true, created_at: 'x',
    member_count: 1, is_member: true, creator_id: 'u1', updated_at: 'x', my_role: 'admin',
  };
  const adminAnswers = (previous: string | null) => {
    answers = [
      [/SELECT \* FROM clubs WHERE id/, () => [{ id: 'cl1', creator_id: 'u1', cover_url: previous }]],
      [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/SELECT p.image_url FROM posts/, () => [{ image_url: photo('post', 'p1') }, { image_url: null }]],
      [/my_role/, () => [DETAIL_ROW]],
    ];
  };

  it('deletes the replaced photo from Blob once the club is saved', async () => {
    adminAnswers(photo('club', 'old'));
    const res = await call('PATCH', 'clubs/cl1', { body: { coverUrl: photo('club', 'new') } });
    expect(res.statusCode).toBe(200);
    expect(mockDel).toHaveBeenCalledWith(photo('club', 'old'));
  });

  it('keeps the photo when it does not change, and never deletes emblems', async () => {
    adminAnswers(photo('club', 'old'));
    await call('PATCH', 'clubs/cl1', { body: { coverUrl: photo('club', 'old') } });
    await call('PATCH', 'clubs/cl1', { body: { name: 'Otro' } });
    adminAnswers('preset:fantasia');
    await call('PATCH', 'clubs/cl1', { body: { coverUrl: photo('club', 'new') } });
    expect(mockDel).not.toHaveBeenCalled();
  });

  it('still answers when Blob cannot delete the old photo', async () => {
    adminAnswers(photo('club', 'old'));
    mockDel.mockRejectedValueOnce(new Error('down'));
    jest.spyOn(console, 'error').mockImplementationOnce(() => {});
    expect((await call('PATCH', 'clubs/cl1', { body: { coverUrl: null } })).statusCode).toBe(200);
  });

  it('deletes the club photo and the images of its posts with the club', async () => {
    adminAnswers(photo('club', 'old'));
    expect((await call('DELETE', 'clubs/cl1')).statusCode).toBe(204);
    expect(mockDel).toHaveBeenCalledWith([photo('club', 'old'), photo('post', 'p1')]);
  });
});

describe('forum post images', () => {
  const CALLER = { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: null };
  const postAnswers = () => {
    answers = [
      [/INSERT INTO api_rate_limits/, () => [{ count: 1 }]],
      [/FROM users WHERE clerk_id/, () => [CALLER]],
      [/INSERT INTO posts/, (v) => [{
        id: 'p9', title: v[1], content: v[2], category: v[3], club_id: null, book_id: null, image_url: v[6],
        created_at: '2026-12-15T15:00:00Z',
      }]],
    ];
  };

  it('saves the image of a message and answers with it', async () => {
    postAnswers();
    const res = await call('POST', 'posts', { body: { content: 'Mirad', imageUrl: photo('post') } });
    expect(res.statusCode).toBe(201);
    expect(sent(/INSERT INTO posts/)[0].text).toMatch(/image_url/);
    expect((res.body as { imageUrl: string }).imageUrl).toBe(photo('post'));
  });

  it('saves no image when none is sent', async () => {
    postAnswers();
    const res = await call('POST', 'posts', { body: { content: 'Hola' } });
    expect((res.body as { imageUrl: string | null }).imageUrl).toBeNull();
  });

  it('rejects images that were not uploaded for posts', async () => {
    postAnswers();
    for (const imageUrl of [photo('avatar'), 'https://example.com/post/a.jpg', 3]) {
      expect((await call('POST', 'posts', { body: { content: 'Hola', imageUrl } })).statusCode).toBe(400);
    }
    expect(sent(/INSERT INTO posts/)).toHaveLength(0);
  });

  it('lists posts with their image', async () => {
    answers = [
      [/AS total FROM posts/, () => [{ total: 1 }]],
      [/FROM posts p JOIN users u/, () => [{
        id: 'p1', title: null, content: 'x', category: 'varios', club_id: null, book_id: null, image_url: photo('post'),
        created_at: 'x', user_id: 'u2', username: 'b', display_name: 'B', avatar_url: null,
        like_count: 0, comment_count: 0, liked_by_me: false,
      }]],
    ];
    const res = await call('GET', 'posts');
    expect((res.body as { items: { imageUrl: string }[] }).items[0].imageUrl).toBe(photo('post'));
  });

  it('deletes the image from Blob with the post', async () => {
    answers = [
      [/FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id/, () => [{
        id: 'p1', user_id: 'u1', title: null, content: 'x', category: 'varios', club_id: null, book_id: null,
        image_url: photo('post'), created_at: 'x', updated_at: 'x',
      }]],
      [/SELECT id, role FROM users/, () => [{ id: 'u1', role: 'user' }]],
    ];
    expect((await call('DELETE', 'posts/p1')).statusCode).toBe(204);
    expect(sent(/DELETE FROM posts/)).toHaveLength(1);
    expect(mockDel).toHaveBeenCalledWith(photo('post'));
  });
});

describe('community challenge images', () => {
  const BODY = { title: 'Fantasía a tope', description: '', type: 'genre_variety', targetValue: 5, genreSlugs: null, months: 1 };
  const createAnswers = () => {
    answers = [
      [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/AS created_this_month/, () => [{ created_this_month: 0 }]],
      [/INSERT INTO challenges/, () => [{ id: 'c9' }]],
    ];
  };

  it('saves the image of a new challenge', async () => {
    createAnswers();
    const res = await call('POST', 'challenge-board', { body: { ...BODY, imageUrl: photo('challenge') }, query: { today: '2026-12-15' } });
    expect(res.statusCode).toBe(201);
    const insert = sent(/INSERT INTO challenges/)[0];
    expect(insert.text).toMatch(/image_url/);
    expect(insert.values).toContain(photo('challenge'));
  });

  it('rejects images that were not uploaded for challenges', async () => {
    createAnswers();
    const res = await call('POST', 'challenge-board', { body: { ...BODY, imageUrl: photo('club') }, query: { today: '2026-12-15' } });
    expect(res.statusCode).toBe(400);
    expect(sent(/INSERT INTO challenges/)).toHaveLength(0);
  });

  it('shows the image on the board', async () => {
    answers = [
      [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/FROM challenges c LEFT JOIN users u/, () => [{
        id: 'c1', slug: null, title: 'T', description: 'D', type: 'genre_variety', target_value: 5, genre_slugs: null,
        audience: 'comunidad', is_monthly: false, art: 'compass', image_url: photo('challenge'), narra_quantity: 1,
        narra_tier: 'bronce', starts_on: '2026-12-01', ends_on: '2027-01-01', created_by: 'u1',
        creator_username: 'ana', creator_name: 'Ana', genre_names: null,
      }]],
      [/AS reviews_total/, () => [{ reviews_total: 0, reviews_month: 0, club_posts_total: 0, club_posts_month: 0 }]],
    ];
    const res = await call('GET', 'challenge-board', { query: { today: '2026-12-15' } });
    expect((res.body as { items: { imageUrl: string }[] }).items[0].imageUrl).toBe(photo('challenge'));
  });

  it('deletes the image from Blob with the challenge', async () => {
    answers = [
      [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
      [/SELECT created_by, audience, image_url FROM challenges/, () => [{ created_by: 'u1', audience: 'comunidad', image_url: photo('challenge') }]],
      [/SELECT role FROM users/, () => [{ role: 'user' }]],
      [/AS taken/, () => [{ taken: false }]],
    ];
    expect((await call('DELETE', 'challenge-board/c1')).statusCode).toBe(204);
    expect(mockDel).toHaveBeenCalledWith(photo('challenge'));
  });
});

describe('book covers', () => {
  const createAnswers = (existing: { id: string }[] = []) => {
    answers = [
      [/INSERT INTO api_rate_limits/, () => [{ count: 1 }]],
      [/SELECT id FROM books WHERE isbn/, () => existing],
      [/INSERT INTO books/, () => [{ id: 'b1' }]],
    ];
  };
  const book = (coverUrl: unknown, isbn: string | null = null) => ({ title: 'Mi libro', author: 'Ana Pérez', isbn, coverUrl });

  it('accepts a photo uploaded for book covers and covers from outside catalogues, but no other Blob image', async () => {
    createAnswers();
    expect((await call('POST', 'books', { body: book(photo('avatar')) })).statusCode).toBe(400);
    expect((await call('POST', 'books', { body: book(photo('club')) })).statusCode).toBe(400);
    expect((await call('POST', 'books', { body: book(photo('book-cover')) })).statusCode).toBe(201);
    expect((await call('POST', 'books', { body: book('https://covers.openlibrary.org/b/isbn/1-L.jpg') })).statusCode).toBe(201);
  });

  it('deletes the uploaded cover when the book was already in the catalogue', async () => {
    createAnswers([{ id: 'b0' }]);
    const res = await call('POST', 'books', { body: book(photo('book-cover'), '9788437604947') });
    expect(res.statusCode).toBe(409);
    expect(mockDel).toHaveBeenCalledWith(photo('book-cover'));
  });
});
