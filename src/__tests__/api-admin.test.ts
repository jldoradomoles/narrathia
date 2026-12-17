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
const mockDel = jest.fn();
jest.mock('@vercel/blob', () => ({ put: jest.fn(async () => ({ url: 'x' })), del: (...args: unknown[]) => mockDel(...args) }));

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
    send(body?: unknown) {
      res.body = body;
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
const UUID1 = '11111111-1111-4111-8111-111111111111';
const BLOB = 'https://abc.public.blob.vercel-storage.com';

beforeEach(() => {
  calls.length = 0;
  answers = [];
  mockRequireAuth.mockClear();
  mockDel.mockClear();
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_abc_xyz';
});

describe('read-only ban', () => {
  const banned = (): [RegExp, () => unknown][] => [
    [/banned_at IS NOT NULL AS banned/, () => [{ banned: true }]],
    [/FROM posts WHERE id/, () => [{ id: 'p1', club_id: null, user_id: 'u1' }]],
    [/FROM posts p JOIN users u/, () => [{ id: 'p1', club_id: null, user_id: 'u1' }]],
    [/SELECT \* FROM clubs WHERE id/, () => [{ id: 'c1', creator_id: 'u1' }]],
    [/SELECT id FROM users WHERE clerk_id/, () => [{ id: 'u1' }]],
  ];
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0xff, 0xd9]).toString('base64');
  const cases: [string, string, unknown][] = [
    ['POST', 'posts', { content: 'Hola' }],
    ['PATCH', 'posts/p1', { content: 'Hola' }],
    ['POST', 'posts/p1/comments', { content: 'Hola' }],
    ['POST', 'clubs', { name: 'Club' }],
    ['PATCH', 'clubs/c1', { name: 'Club' }],
    ['POST', 'challenge-board', { title: 'Reto', type: 'genre_variety', targetValue: 3, months: 1 }],
    ['POST', 'books', { title: 'Libro', author: 'Autora' }],
    ['POST', `books/${UUID1}/isbn`, { title: 'Libro', author: 'Autora', isbn: '9788420412146' }],
    ['POST', 'uploads', { kind: 'post', data: jpeg }],
  ];

  it.each(cases)('%s /api/%s answers 403 banned and writes nothing', async (method, path, body) => {
    answers = banned();
    const res = await call(method, path, { body, query: { today: '2026-12-17' } });
    expect(res.statusCode).toBe(403);
    expect(res.body).toEqual({ error: 'banned' });
    expect(sent(/^\s*(INSERT|UPDATE|WITH)/)).toHaveLength(0);
  });

  it('GET /api/users/me says whether the user is banned and why', async () => {
    answers = [[/FROM users u/, () => [{ id: 'u1', role: 'user', banned_at: '2026-12-17T10:00:00Z', ban_reason: 'spam' }]]];
    const res = await call('GET', 'users/me');
    expect(res.body).toMatchObject({ role: 'user', bannedAt: '2026-12-17T10:00:00Z', banReason: 'spam' });
  });
});
