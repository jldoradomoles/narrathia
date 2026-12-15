import { act, renderHook, waitFor } from '@testing-library/react-native';
import { CLUB_EMBLEM_KEYS } from '../../api/_clubEmblems';
import { useClub, useClubHistory, useCreateClub, useEditClub, useSetClubBook } from '@/api/clubs';
import { formatClubMonth } from '@/lib/clubDate';
import { CLUB_EMBLEMS, clubEmblemOf } from '@/lib/clubEmblems';
import { useForum } from '@/api/forum';

type Sent = { url: string; method: string; body: unknown };

const json = (status: number, body?: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

const CLUB = {
  id: 'cl1', name: 'Realismo mágico', description: null, coverUrl: null, isPublic: true,
  memberCount: 3, isMember: false, currentBook: null, createdAt: '2026-12-01T10:00:00Z',
  creatorId: 'u2', myRole: null,
};

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

function mockFetch(answer: (url: string, method: string, body: unknown) => Promise<unknown>) {
  const sent: Sent[] = [];
  global.fetch = jest.fn((url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const body = init.body ? JSON.parse(init.body as string) : undefined;
    sent.push({ url, method, body });
    return answer(url, method, body);
  }) as unknown as typeof fetch;
  return sent;
}

describe('useClub', () => {
  it('join treats an existing membership as joined', async () => {
    let joined = false;
    const sent = mockFetch((url, method) => {
      if (method === 'POST' && url.endsWith('/api/clubs/cl1/members')) {
        joined = true;
        return json(409, { error: 'Already a member of this club' });
      }
      if (url.endsWith('/api/clubs/cl1')) return json(200, { ...CLUB, isMember: joined, myRole: joined ? 'member' : null });
      return new Promise(() => {});
    });
    const { result } = await renderHook(() => useClub('cl1'));
    await waitFor(() => expect(result.current.state).toBe('ready'));

    await act(() => result.current.join());

    await waitFor(() => expect(result.current.state === 'ready' && result.current.data.isMember).toBe(true));
    expect(sent.filter((s) => s.method === 'GET' && s.url.endsWith('/api/clubs/cl1'))).toHaveLength(2);
  });

  it('leave removes the user from the club', async () => {
    const sent = mockFetch((url, method) => {
      if (method === 'DELETE') return json(204);
      if (url.endsWith('/api/clubs/cl1')) return json(200, { ...CLUB, isMember: true, myRole: 'member' });
      return new Promise(() => {});
    });
    const { result } = await renderHook(() => useClub('cl1'));
    await waitFor(() => expect(result.current.state).toBe('ready'));

    await act(() => result.current.leave('u1'));

    expect(sent.some((s) => s.method === 'DELETE' && s.url.endsWith('/api/clubs/cl1/members/u1'))).toBe(true);
  });
});

describe('useCreateClub', () => {
  it('sends a trimmed name and a null description when it is empty', async () => {
    const sent = mockFetch((url, method, body) =>
      method === 'POST' ? json(201, { ...CLUB, id: 'cl9', name: (body as { name: string }).name }) : new Promise(() => {}),
    );
    const { result } = await renderHook(() => useCreateClub());

    let created: { id: string } | undefined;
    await act(async () => {
      created = await result.current.create('  Lectores de Borges ', '   ');
    });

    expect(created?.id).toBe('cl9');
    expect(sent[0]).toMatchObject({ method: 'POST', body: { name: 'Lectores de Borges', description: null } });
    expect(sent[0].url).toMatch(/\/api\/clubs$/);
  });
});

describe('useForum for a club', () => {
  it('asks for the club’s posts and publishes into it', async () => {
    const sent = mockFetch((url, method, body) => {
      if (method === 'GET') return json(200, { items: [], total: 0, limit: 20, offset: 0 });
      return json(201, {
        id: 'p9', title: null, content: (body as { content: string }).content, category: 'varios', clubId: 'cl1',
        bookId: null, likeCount: 0, commentCount: 0, likedByMe: false, createdAt: '2026-12-15T10:00:00Z',
        user: { id: 'u1', username: 'ana', displayName: 'Ana', avatarUrl: null },
      });
    });
    const { result } = await renderHook(() => useForum({ clubId: 'cl1' }));
    await waitFor(() => expect(result.current.state).toBe('ready'));
    expect(sent[0].url).toContain('/api/posts?clubId=cl1');
    expect(sent[0].url).not.toContain('scope=');

    await act(async () => {
      await result.current.publish('hola', 'varios');
    });

    expect(sent[1].body).toEqual({ content: 'hola', category: 'varios', clubId: 'cl1' });
    expect(result.current.state === 'ready' && result.current.items.map((p) => p.id)).toEqual(['p9']);
  });

  it('asks for the global forum without a club', async () => {
    const sent = mockFetch(() => json(200, { items: [], total: 0, limit: 20, offset: 0 }));
    const { result } = await renderHook(() => useForum({ category: 'preguntas' }));
    await waitFor(() => expect(result.current.state).toBe('ready'));
    expect(sent[0].url).toMatch(/\/api\/posts\?category=preguntas&limit=20&offset=0$/);
  });
});

describe('club emblems', () => {
  it('has the same emblem keys as the API, in the same order', () => {
    expect(CLUB_EMBLEMS.map((e) => e.key)).toEqual([...CLUB_EMBLEM_KEYS]);
  });

  it('knows only its own emblems', () => {
    expect(clubEmblemOf('preset:fantasia')?.label).toBe('Fantasía');
    for (const value of [null, 'preset:nope', 'https://x.test/a.png']) expect(clubEmblemOf(value)).toBeNull();
  });
});

describe('useEditClub', () => {
  it('trims the fields and sends an empty description as null', async () => {
    const sent = mockFetch((url, method, body) => json(200, { ...CLUB, ...(body as object), description: null }));
    const { result } = await renderHook(() => useEditClub('cl1'));
    await act(async () => {
      await result.current.save({ name: ' Nuevo nombre ', description: '  ', coverUrl: 'preset:viajes' });
    });
    expect(sent[0]).toMatchObject({ method: 'PATCH', body: { name: 'Nuevo nombre', description: null, coverUrl: 'preset:viajes' } });
    expect(sent[0].url).toMatch(/\/api\/clubs\/cl1$/);
  });

  it('sends only the fields given', async () => {
    const sent = mockFetch(() => json(200, CLUB));
    const { result } = await renderHook(() => useEditClub('cl1'));
    await act(async () => {
      await result.current.save({ coverUrl: null });
    });
    expect(sent[0].body).toEqual({ coverUrl: null });
  });
});

describe('club book', () => {
  const entry = (id: string, isCurrent: boolean, startDate: string) => ({
    id, isCurrent, startDate, endDate: null, createdAt: startDate,
    book: { id: `b-${id}`, title: `Libro ${id}`, author: 'Autora', coverUrl: null },
  });

  it('useSetClubBook sets and clears the current book', async () => {
    const sent = mockFetch(() => json(200, CLUB));
    const { result } = await renderHook(() => useSetClubBook('cl1'));
    await act(async () => {
      await result.current.setBook('b2');
    });
    await act(async () => {
      await result.current.setBook(null);
    });
    expect(sent.map((s) => [s.method, s.url.replace(/^.*\/api/, '/api'), s.body])).toEqual([
      ['PUT', '/api/clubs/cl1/current-book', { bookId: 'b2' }],
      ['PUT', '/api/clubs/cl1/current-book', { bookId: null }],
    ]);
  });

  it('useClubHistory keeps only the past books, newest first as the API sends them', async () => {
    mockFetch(() => json(200, { items: [entry('3', true, '2026-12-01'), entry('2', false, '2026-11-01'), entry('1', false, '2026-10-01')], total: 3 }));
    const { result } = await renderHook(() => useClubHistory('cl1'));
    await waitFor(() => expect(result.current.state).toBe('ready'));
    expect(result.current.past.map((e) => e.id)).toEqual(['2', '1']);
  });

  it('formats the month a club read a book', () => {
    expect(formatClubMonth('2026-11-01')).toBe('noviembre 2026');
    expect(formatClubMonth('2026-01-15T10:00:00Z')).toBe('enero 2026');
    expect(formatClubMonth(null)).toBe('');
    expect(formatClubMonth('no es fecha')).toBe('');
  });
});
