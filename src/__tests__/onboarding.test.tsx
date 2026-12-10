import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

jest.setTimeout(15000);

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});

function mockApi() {
  const fetchMock = jest.fn((url: string, init?: RequestInit) => {
    if (url.includes('/api/users') && init?.method === 'POST')
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ id: 'u-1' }) });
    return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) });
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

const posts = (fetchMock: jest.Mock) =>
  fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === 'POST');

describe('Onboarding', () => {
  it('lowercases the username and rejects a bad format without calling the API', async () => {
    const fetchMock = mockApi();
    await renderRouter('./app', { initialUrl: '/onboarding' });

    await fireEvent.changeText(screen.getByPlaceholderText('Ej. María García'), 'Marta Ruiz');
    await fireEvent.changeText(screen.getByPlaceholderText('Ej. mariagarcia'), 'Mi Usuario');
    expect(screen.getByDisplayValue('mi usuario')).toBeTruthy();

    await fireEvent.press(screen.getByText('Empezar a leer'));
    expect(screen.getByText('Usa entre 3 y 20 letras minúsculas, números o _')).toBeTruthy();
    expect(posts(fetchMock)).toHaveLength(0);
  });

  it('creates the profile with a valid username', async () => {
    const fetchMock = mockApi();
    await renderRouter('./app', { initialUrl: '/onboarding' });

    await fireEvent.changeText(screen.getByPlaceholderText('Ej. María García'), 'Marta Ruiz');
    await fireEvent.changeText(screen.getByPlaceholderText('Ej. mariagarcia'), 'marta_ruiz');
    await fireEvent.press(screen.getByText('Empezar a leer'));

    await waitFor(() => expect(posts(fetchMock)).toHaveLength(1));
    expect(JSON.parse(posts(fetchMock)[0][1].body as string)).toEqual({ username: 'marta_ruiz', displayName: 'Marta Ruiz' });
  });

  it('no longer says the username cannot be changed later', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/onboarding' });
    expect(screen.queryByText(/No se puede cambiar después/)).toBeNull();
  });
});
