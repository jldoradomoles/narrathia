import { act, renderHook, waitFor } from '@testing-library/react-native';
import { ApiError, apiPatch } from '@/api/client';
import { useGenres } from '@/api/genres';
import { useUpdateMe } from '@/api/me';

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});

const respond = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);

describe('apiPatch', () => {
  it('sends a JSON PATCH with the token and returns the body', async () => {
    const fetchMock = jest.fn(() => respond(200, { ok: 1 }));
    global.fetch = fetchMock as unknown as typeof fetch;
    await expect(apiPatch('/api/users/me', { bio: 'Hola' }, 'tok')).resolves.toEqual({ ok: 1 });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/users/me'),
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ bio: 'Hola' }),
        headers: expect.objectContaining({ Authorization: 'Bearer tok', 'Content-Type': 'application/json' }),
      }),
    );
  });

  it('throws an ApiError carrying the HTTP status', async () => {
    global.fetch = jest.fn(() => respond(409, { error: 'Username already taken' })) as unknown as typeof fetch;
    const err = (await apiPatch('/api/users/me', {}, 'tok').catch((e: unknown) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(409);
  });
});

describe('useUpdateMe', () => {
  it('PATCHes /api/users/me as the signed-in user and reports saving', async () => {
    let resolve!: (r: Response) => void;
    const fetchMock = jest.fn(() => new Promise<Response>((r) => (resolve = r)));
    global.fetch = fetchMock as unknown as typeof fetch;

    const { result } = await renderHook(() => useUpdateMe());
    expect(result.current.saving).toBe(false);

    let saved!: Promise<unknown>;
    await act(async () => {
      saved = result.current.save({ username: 'nueva_ana' });
    });
    expect(result.current.saving).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/users/me'),
      expect.objectContaining({ method: 'PATCH', headers: expect.objectContaining({ Authorization: 'Bearer test-token' }) }),
    );

    await act(async () => {
      resolve({ ok: true, status: 200, json: () => Promise.resolve({ username: 'nueva_ana' }) } as Response);
      await saved;
    });
    await expect(saved).resolves.toEqual({ username: 'nueva_ana' });
    expect(result.current.saving).toBe(false);
  });
});

describe('useGenres', () => {
  it('loads the genre list', async () => {
    const genres = [{ id: 1, slug: 'fantasia', name: 'Fantasía' }];
    const fetchMock = jest.fn(() => respond(200, genres));
    global.fetch = fetchMock as unknown as typeof fetch;
    const { result } = await renderHook(() => useGenres());
    await waitFor(() => expect(result.current.state).toBe('ready'));
    expect(result.current).toMatchObject({ data: genres });
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/api/genres'), expect.anything());
  });
});
