import { Alert, Platform, type AlertButton } from 'react-native';
import { useAuth } from '@clerk/expo';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

jest.setTimeout(15000);

const ME = {
  id: 'u-1',
  username: 'martalee',
  displayName: 'Marta Ruiz',
  bio: 'Leo de noche y en el tren',
  avatarUrl: 'preset:avatar-7',
  level: { id: 3, slug: 'mente-curiosa', name: 'Mente curiosa', minBooks: 15, nextMinBooks: 30 },
  stats: { booksRead: 25, toRead: 7 },
  favoriteGenres: [
    { slug: 'fantasia', name: 'Fantasía' },
    { slug: 'misterio', name: 'Misterio' },
    { slug: 'poesia', name: 'Poesía' },
    { slug: 'terror', name: 'Terror' },
  ],
};

const GENRES = [
  'Aventuras', 'Ciencia ficción', 'Clásicos', 'Drama', 'Fantasía', 'Humor', 'Misterio', 'Poesía', 'Terror', 'Viajes',
].map((name, i) => ({
  id: i + 1,
  name,
  slug: name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ /g, '-'),
}));

const respond = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) });

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});

/** Mocks the API; `patch` answers PATCH /api/users/me. */
function mockApi({ me = ME, patch = () => respond(200, ME) }: { me?: typeof ME; patch?: () => Promise<unknown> } = {}) {
  const fetchMock = jest.fn((url: string, init?: RequestInit) => {
    if (url.includes('/api/users/me')) return init?.method === 'PATCH' ? patch() : respond(200, me);
    if (url.includes('/api/genres')) return respond(200, GENRES);
    if (url.includes('/api/user-challenges')) return respond(200, { items: [], total: 0 });
    if (url.includes('/api/badges')) return respond(200, { items: [] });
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

const patchBodies = (fetchMock: jest.Mock) =>
  fetchMock.mock.calls
    .filter(([, init]) => (init as RequestInit | undefined)?.method === 'PATCH')
    .map(([, init]) => JSON.parse((init as RequestInit).body as string));

async function openEditor() {
  await renderRouter('./app', { initialUrl: '/perfil/editar' });
  await screen.findByDisplayValue('Marta Ruiz');
  await screen.findByRole('button', { name: 'Aventuras' });
}

const saveButton = () => screen.getByRole('button', { name: 'Guardar' });
const genre = (name: string) => screen.getByRole('button', { name });

describe('Editar perfil', () => {
  it('shows the current profile filled in', async () => {
    mockApi();
    await openEditor();

    expect(screen.getByDisplayValue('martalee')).toBeTruthy();
    expect(screen.getByDisplayValue('Leo de noche y en el tren')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Avatar 7' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Avatar 1' })).not.toBeSelected();
    for (const name of ['Fantasía', 'Misterio', 'Poesía', 'Terror']) expect(genre(name)).toBeSelected();
    expect(genre('Viajes')).not.toBeSelected();
    expect(screen.getByText('4 / 8')).toBeTruthy();
    expect(screen.getByText('25 / 160')).toBeTruthy();
  });

  it('marks the default avatar when the user has none', async () => {
    mockApi({ me: { ...ME, avatarUrl: null as unknown as string } });
    await openEditor();
    expect(screen.getByRole('button', { name: 'Avatar 3' })).toBeSelected();
  });

  it('does not break when the API sends no favourite genres field (older deployment)', async () => {
    const { favoriteGenres: _omitted, ...oldMe } = ME;
    mockApi({ me: oldMe as typeof ME });
    await openEditor();
    expect(screen.getByText('0 / 8')).toBeTruthy();
    expect(saveButton()).toBeDisabled();
  });

  it('keeps Guardar disabled while nothing has changed', async () => {
    mockApi();
    await openEditor();
    expect(saveButton()).toBeDisabled();
  });

  it('keeps Guardar disabled with one to three genres, but allows none', async () => {
    mockApi();
    await openEditor();

    await fireEvent.press(genre('Terror'));
    expect(screen.getByText('3 / 8')).toBeTruthy();
    expect(saveButton()).toBeDisabled();

    for (const name of ['Fantasía', 'Misterio', 'Poesía']) await fireEvent.press(genre(name));
    expect(screen.getByText('0 / 8')).toBeTruthy();
    expect(saveButton()).toBeEnabled();
  });

  it('does not let the user pick a ninth genre', async () => {
    mockApi();
    await openEditor();

    for (const name of ['Aventuras', 'Ciencia ficción', 'Clásicos', 'Drama']) await fireEvent.press(genre(name));
    expect(screen.getByText('8 / 8')).toBeTruthy();
    expect(genre('Humor')).toBeDisabled();
    await fireEvent.press(genre('Humor'));
    expect(genre('Humor')).not.toBeSelected();
    expect(screen.getByText('8 / 8')).toBeTruthy();
  });

  it('saves a new avatar, sending only what changed, and goes back to the profile', async () => {
    const fetchMock = mockApi({ patch: () => respond(200, { ...ME, avatarUrl: 'preset:avatar-2' }) });
    await openEditor();

    await fireEvent.press(screen.getByRole('button', { name: 'Avatar 2' }));
    expect(saveButton()).toBeEnabled();
    await fireEvent.press(saveButton());

    await waitFor(() => expect(screen).toHavePathname('/perfil'));
    expect(patchBodies(fetchMock)).toEqual([{ avatarUrl: 'preset:avatar-2' }]);
  });

  it('sends the changed genres, name and bio', async () => {
    const fetchMock = mockApi();
    await openEditor();

    await fireEvent.changeText(screen.getByDisplayValue('Marta Ruiz'), 'Marta R.');
    await fireEvent.changeText(screen.getByDisplayValue('Leo de noche y en el tren'), '');
    await fireEvent.press(genre('Terror'));
    await fireEvent.press(genre('Viajes'));
    await fireEvent.press(saveButton());

    await waitFor(() => expect(patchBodies(fetchMock)).toHaveLength(1));
    expect(patchBodies(fetchMock)[0]).toEqual({
      displayName: 'Marta R.',
      bio: null,
      genreSlugs: ['fantasia', 'misterio', 'poesia', 'viajes'],
    });
  });

  it('lowercases the username and explains the format rule', async () => {
    mockApi();
    await openEditor();

    await fireEvent.changeText(screen.getByDisplayValue('martalee'), 'Mi Usuario');
    expect(screen.getByDisplayValue('mi usuario')).toBeTruthy();
    expect(screen.getByText('Usa entre 3 y 20 letras minúsculas, números o _')).toBeTruthy();
    expect(saveButton()).toBeDisabled();
  });

  it('says the username is taken and stays on the screen', async () => {
    mockApi({ patch: () => respond(409, { error: 'Username already taken' }) });
    await openEditor();

    await fireEvent.changeText(screen.getByDisplayValue('martalee'), 'otra_marta');
    await fireEvent.press(saveButton());

    expect(await screen.findByText('Ese nombre de usuario ya está cogido')).toBeTruthy();
    expect(screen).toHavePathname('/perfil/editar');
    expect(screen.getByDisplayValue('otra_marta')).toBeTruthy();
  });

  it('keeps the form when saving fails for another reason', async () => {
    mockApi({ patch: () => respond(500, { error: 'boom' }) });
    await openEditor();

    await fireEvent.changeText(screen.getByDisplayValue('Marta Ruiz'), 'Marta R.');
    await fireEvent.press(saveButton());

    expect(await screen.findByText('No se pudieron guardar los cambios')).toBeTruthy();
    expect(screen).toHavePathname('/perfil/editar');
    expect(screen.getByDisplayValue('Marta R.')).toBeTruthy();
  });

  describe('leaving with unsaved changes', () => {
    let alertSpy: jest.SpyInstance;
    beforeEach(() => {
      alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    });
    afterEach(() => alertSpy.mockRestore());

    /** Presses a button of the last Alert shown. */
    const pressAlertButton = async (text: string) => {
      const buttons = alertSpy.mock.calls.at(-1)![2] as AlertButton[];
      await act(async () => buttons.find((b) => b.text === text)!.onPress?.());
    };

    async function openFromProfile() {
      await renderRouter('./app', { initialUrl: '/perfil' });
      await screen.findByText('Marta Ruiz');
      await act(() => router.push('/perfil/editar'));
      await screen.findByDisplayValue('Marta Ruiz');
    }

    it('goes back without asking when nothing changed', async () => {
      mockApi();
      await openFromProfile();
      await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
      expect(alertSpy).not.toHaveBeenCalled();
      expect(screen).toHavePathname('/perfil');
    });

    it('asks before discarding; "Seguir editando" stays on the screen', async () => {
      mockApi();
      await openFromProfile();
      await fireEvent.changeText(screen.getByDisplayValue('Marta Ruiz'), 'Marta R.');
      await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));

      expect(alertSpy).toHaveBeenCalledWith('¿Descartar los cambios?', undefined, expect.any(Array), expect.anything());
      await pressAlertButton('Seguir editando');
      expect(screen).toHavePathname('/perfil/editar');
      expect(screen.getByDisplayValue('Marta R.')).toBeTruthy();
    });

    it('"Descartar" goes back to the profile', async () => {
      mockApi();
      await openFromProfile();
      await fireEvent.changeText(screen.getByDisplayValue('Marta Ruiz'), 'Marta R.');
      await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));

      await pressAlertButton('Descartar');
      await waitFor(() => expect(screen).toHavePathname('/perfil'));
    });

    it('does not ask after saving', async () => {
      mockApi();
      await openFromProfile();
      await fireEvent.changeText(screen.getByDisplayValue('Marta Ruiz'), 'Marta R.');
      await fireEvent.press(saveButton());

      await waitFor(() => expect(screen).toHavePathname('/perfil'));
      expect(alertSpy).not.toHaveBeenCalled();
    });

    describe('Cerrar sesión', () => {
      const signOut = () => useAuth().signOut as jest.Mock;

      it('asks first; "Cancelar" does nothing', async () => {
        mockApi();
        await openEditor();
        await fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));

        expect(alertSpy).toHaveBeenCalledWith('¿Cerrar sesión?', undefined, expect.any(Array), expect.anything());
        await pressAlertButton('Cancelar');
        expect(signOut()).not.toHaveBeenCalled();
        expect(screen).toHavePathname('/perfil/editar');
      });

      it('signs out and goes to sign-in when confirmed, even with unsaved changes', async () => {
        mockApi();
        await openEditor();
        await fireEvent.changeText(screen.getByDisplayValue('Marta Ruiz'), 'Marta R.');
        await fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));

        await pressAlertButton('Cerrar sesión');
        expect(signOut()).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(screen).toHavePathname('/sign-in'));
        expect(alertSpy).toHaveBeenCalledTimes(1); // no "¿Descartar los cambios?" on the way out
      });

      it('works on the web too, where Alert does nothing, through the browser confirm', async () => {
        const realOS = Platform.OS;
        Platform.OS = 'web';
        const confirm = jest.fn(() => true);
        (globalThis as { confirm?: (msg: string) => boolean }).confirm = confirm;
        try {
          mockApi();
          await openEditor();
          await fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));

          expect(confirm).toHaveBeenCalledWith('¿Cerrar sesión?');
          await waitFor(() => expect(signOut()).toHaveBeenCalledTimes(1));
          await waitFor(() => expect(screen).toHavePathname('/sign-in'));
        } finally {
          Platform.OS = realOS;
        }
      });
    });
  });

  it('offers a retry when the profile cannot be loaded', async () => {
    let fail = true;
    global.fetch = jest.fn((url: string) => {
      if (url.includes('/api/users/me')) return fail ? Promise.reject(new Error('offline')) : respond(200, ME);
      if (url.includes('/api/genres')) return respond(200, GENRES);
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    }) as unknown as typeof fetch;
    await renderRouter('./app', { initialUrl: '/perfil/editar' });

    expect(await screen.findByText('No se pudo cargar tu perfil')).toBeTruthy();
    fail = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByDisplayValue('Marta Ruiz')).toBeTruthy();
  });
});
