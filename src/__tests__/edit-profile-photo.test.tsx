import { Alert, type AlertButton } from 'react-native';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { pickImage } from '@/lib/imagePicker';

jest.setTimeout(15000);

jest.mock('@/lib/imagePicker', () => ({ pickImage: jest.fn() }));
const mockPick = pickImage as jest.Mock;

const PHOTO_URL = 'https://abc123.public.blob.vercel-storage.com/avatar/foto-a1.jpg';

const ME = {
  id: 'u-1',
  username: 'martalee',
  displayName: 'Marta Ruiz',
  bio: null,
  avatarUrl: 'preset:avatar-7' as string | null,
  level: { id: 3, slug: 'mente-curiosa', name: 'Mente curiosa', minBooks: 15, nextMinBooks: 30 },
  stats: { booksRead: 25, toRead: 7 },
  favoriteGenres: [],
};

const respond = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) });

const realFetch = global.fetch;
let alertSpy: jest.SpyInstance;
beforeEach(() => {
  mockPick.mockReset();
  mockPick.mockResolvedValue({ status: 'picked', image: { uri: 'file:///cache/foto.jpg', base64: '/9j/AAAA' } });
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => {
  global.fetch = realFetch;
  alertSpy.mockRestore();
});

function mockApi({ me = ME, upload = () => respond(200, { url: PHOTO_URL }) } = {}) {
  const fetchMock = jest.fn((url: string, init?: RequestInit) => {
    if (url.includes('/api/uploads')) return upload();
    if (url.includes('/api/users/me')) return init?.method === 'PATCH' ? respond(200, { ...me, avatarUrl: PHOTO_URL }) : respond(200, me);
    if (url.includes('/api/genres')) return respond(200, [{ id: 1, name: 'Fantasía', slug: 'fantasia' }]);
    if (url.includes('/api/user-challenges')) return respond(200, { items: [], total: 0 });
    if (url.includes('/api/badges')) return respond(200, { items: [] });
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

const bodiesOf = (fetchMock: jest.Mock, path: string) =>
  fetchMock.mock.calls
    .filter(([url, init]) => (url as string).includes(path) && (init as RequestInit | undefined)?.body)
    .map(([, init]) => JSON.parse((init as RequestInit).body as string));

async function openEditor() {
  await renderRouter('./app', { initialUrl: '/perfil/editar' });
  await screen.findByDisplayValue('Marta Ruiz');
}

const pressAlertButton = async (text: string) => {
  const buttons = alertSpy.mock.calls.at(-1)![2] as AlertButton[];
  buttons.find((b) => b.text === text)!.onPress?.();
};

const saveButton = () => screen.getByRole('button', { name: 'Guardar' });

describe('Editar perfil: foto propia', () => {
  it('offers the gallery and the camera', async () => {
    mockApi();
    await openEditor();
    await fireEvent.press(screen.getByRole('button', { name: 'Usar una foto mía' }));
    const buttons = (alertSpy.mock.calls.at(-1)![2] as AlertButton[]).map((b) => b.text);
    expect(buttons).toEqual(['Elegir de la galería', 'Hacer una foto', 'Cancelar']);
  });

  it('shows the chosen photo selected, uploads it on save and sends its URL', async () => {
    const fetchMock = mockApi();
    await openEditor();

    await fireEvent.press(screen.getByRole('button', { name: 'Usar una foto mía' }));
    await pressAlertButton('Hacer una foto');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Mi foto' })).toBeSelected());
    expect(mockPick).toHaveBeenCalledWith('camera', 'avatar');
    expect(screen.getByRole('button', { name: 'Avatar 7' })).not.toBeSelected();
    expect(bodiesOf(fetchMock, '/api/uploads')).toEqual([]);

    await fireEvent.press(saveButton());
    await waitFor(() => expect(screen).toHavePathname('/perfil'));
    expect(bodiesOf(fetchMock, '/api/uploads')).toEqual([{ kind: 'avatar', data: '/9j/AAAA' }]);
    expect(bodiesOf(fetchMock, '/api/users/me')).toEqual([{ avatarUrl: PHOTO_URL }]);
  });

  it('uploads nothing when the user goes back to a gallery avatar', async () => {
    const fetchMock = mockApi();
    await openEditor();

    await fireEvent.press(screen.getByRole('button', { name: 'Usar una foto mía' }));
    await pressAlertButton('Elegir de la galería');
    await screen.findByRole('button', { name: 'Mi foto' });
    await fireEvent.press(screen.getByRole('button', { name: 'Avatar 2' }));
    await fireEvent.press(saveButton());

    await waitFor(() => expect(screen).toHavePathname('/perfil'));
    expect(bodiesOf(fetchMock, '/api/uploads')).toEqual([]);
    expect(bodiesOf(fetchMock, '/api/users/me')).toEqual([{ avatarUrl: 'preset:avatar-2' }]);
  });

  it('shows an error and saves nothing when the upload fails', async () => {
    const fetchMock = mockApi({ upload: () => respond(500, {}) });
    await openEditor();

    await fireEvent.press(screen.getByRole('button', { name: 'Usar una foto mía' }));
    await pressAlertButton('Elegir de la galería');
    await screen.findByRole('button', { name: 'Mi foto' });
    await fireEvent.press(saveButton());

    expect(await screen.findByText('No se pudo subir la foto')).toBeTruthy();
    expect(bodiesOf(fetchMock, '/api/users/me')).toEqual([]);
    expect(screen).toHavePathname('/perfil/editar');
  });

  it('changes nothing when the picker is cancelled', async () => {
    mockPick.mockResolvedValue({ status: 'canceled' });
    mockApi();
    await openEditor();

    await fireEvent.press(screen.getByRole('button', { name: 'Usar una foto mía' }));
    await pressAlertButton('Elegir de la galería');
    await waitFor(() => expect(mockPick).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Mi foto' })).toBeNull();
    expect(saveButton()).toBeDisabled();
  });

  it('explains how to give access when the permission is denied', async () => {
    mockPick.mockResolvedValue({ status: 'denied' });
    mockApi();
    await openEditor();

    await fireEvent.press(screen.getByRole('button', { name: 'Usar una foto mía' }));
    await pressAlertButton('Elegir de la galería');
    await waitFor(() => expect(alertSpy).toHaveBeenLastCalledWith(
      'Sin acceso a tus fotos', expect.any(String), expect.arrayContaining([expect.objectContaining({ text: 'Abrir ajustes' })]),
    ));
  });

  it('shows a saved photo selected when the editor opens', async () => {
    mockApi({ me: { ...ME, avatarUrl: PHOTO_URL } });
    await openEditor();
    expect(screen.getByRole('button', { name: 'Mi foto' })).toBeSelected();
    expect(saveButton()).toBeDisabled();
  });
});
