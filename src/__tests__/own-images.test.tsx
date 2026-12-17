// Choosing an image from the device for clubs, forum messages and community challenges,
// the same way «Editar perfil» does for the user's photo.
import { Alert, type AlertButton } from 'react-native';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { pickImage } from '@/lib/imagePicker';

jest.setTimeout(20000);

jest.mock('@/lib/imagePicker', () => ({ pickImage: jest.fn() }));
const mockPick = pickImage as jest.Mock;

const BLOB = 'https://abc123.public.blob.vercel-storage.com';
const PICKED = { uri: 'file:///cache/foto.jpg', base64: '/9j/AAAA' };

const json = (status: number, body?: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

type Sent = { url: string; method: string; body: unknown };
type Route = (url: string, method: string, body: any) => Promise<unknown> | undefined;

const ME = { id: 'u1', username: 'u1', displayName: 'Ana', avatarUrl: null };

/** Answers uploads (or fails them with `uploadStatus`), /api/users/me and whatever `route` knows; the rest never answers. */
function mockApi(route: Route, { uploadStatus = 200 } = {}) {
  const sent: Sent[] = [];
  global.fetch = jest.fn((url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const body = init.body ? JSON.parse(init.body as string) : undefined;
    sent.push({ url, method, body });
    if (url.endsWith('/api/uploads')) {
      return uploadStatus === 200 ? json(200, { url: `${BLOB}/${body.kind}/nueva-x1.jpg` }) : json(uploadStatus, {});
    }
    if (url.endsWith('/api/users/me')) return json(200, { ...ME, stats: {} });
    return route(url, method, body) ?? new Promise(() => {});
  }) as unknown as typeof fetch;
  return sent;
}

const uploads = (sent: Sent[]) => sent.filter((s) => s.url.endsWith('/api/uploads')).map((s) => s.body);

const realFetch = global.fetch;
let alertSpy: jest.SpyInstance;
beforeEach(() => {
  mockPick.mockReset();
  mockPick.mockResolvedValue({ status: 'picked', image: PICKED });
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => {
  global.fetch = realFetch;
  alertSpy.mockRestore();
});

/** Presses the picker button `label` and chooses the gallery. */
async function pickFromGallery(label: string) {
  await fireEvent.press(screen.getByRole('button', { name: label }));
  const buttons = alertSpy.mock.calls.at(-1)![2] as AlertButton[];
  buttons.find((b) => b.text === 'Elegir de la galería')!.onPress?.();
}

function club(extra: Record<string, unknown> = {}) {
  return {
    id: 'cl9', name: 'Lectores de Borges', description: null, coverUrl: null, isPublic: true, memberCount: 1,
    isMember: true, currentBook: null, createdAt: '2026-12-01T10:00:00Z', creatorId: 'u1', myRole: 'admin', ...extra,
  };
}

describe('Club photo', () => {
  const clubRoutes = (detail = club()): Route => (url, method, body) => {
    if (method === 'POST' && url.endsWith('/api/clubs')) return json(201, club({ name: body.name, coverUrl: body.coverUrl }));
    if (method === 'PATCH' && url.endsWith('/api/clubs/cl9')) return json(200, { ...detail, ...body });
    if (method === 'GET' && url.endsWith('/api/clubs/cl9')) return json(200, detail);
    return undefined;
  };

  it('uploads the chosen photo when the club is created and saves its URL as the cover', async () => {
    const sent = mockApi(clubRoutes());
    await renderRouter('./app', { initialUrl: '/comunidad/nuevo-club' });
    await fireEvent.changeText(screen.getByLabelText('Nombre del club'), 'Lectores de Borges');
    await pickFromGallery('Usar una foto');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Foto del club' })).toBeSelected());
    expect(mockPick).toHaveBeenCalledWith('library', 'club');
    // The photo just picked (a local file, not uploaded yet) is what the option shows.
    expect(screen.getByTestId('club-photo', { includeHiddenElements: true }).props.source).toEqual([{ uri: PICKED.uri }]);
    expect(uploads(sent)).toEqual([]);

    await fireEvent.press(screen.getByRole('button', { name: 'Crear club' }));
    await waitFor(() => expect(screen).toHavePathname('/comunidad/club/cl9'));
    expect(uploads(sent)).toEqual([{ kind: 'club', data: '/9j/AAAA' }]);
    expect(sent.find((s) => s.method === 'POST' && s.url.endsWith('/api/clubs'))?.body).toMatchObject({
      coverUrl: `${BLOB}/club/nueva-x1.jpg`,
    });
  });

  it('uploads nothing when an emblem is chosen after the photo', async () => {
    const sent = mockApi(clubRoutes());
    await renderRouter('./app', { initialUrl: '/comunidad/nuevo-club' });
    await fireEvent.changeText(screen.getByLabelText('Nombre del club'), 'Lectores de Borges');
    await pickFromGallery('Usar una foto');
    await screen.findByRole('button', { name: 'Foto del club' });
    await fireEvent.press(screen.getByRole('button', { name: 'Emblema Fantasía' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Crear club' }));
    await waitFor(() => expect(screen).toHavePathname('/comunidad/club/cl9'));
    expect(uploads(sent)).toEqual([]);
    expect(sent.find((s) => s.method === 'POST' && s.url.endsWith('/api/clubs'))?.body).toMatchObject({ coverUrl: 'preset:fantasia' });
  });

  it('shows an error and creates nothing when the upload fails', async () => {
    const sent = mockApi(clubRoutes(), { uploadStatus: 500 });
    await renderRouter('./app', { initialUrl: '/comunidad/nuevo-club' });
    await fireEvent.changeText(screen.getByLabelText('Nombre del club'), 'Lectores de Borges');
    await pickFromGallery('Usar una foto');
    await screen.findByRole('button', { name: 'Foto del club' });
    await fireEvent.press(screen.getByRole('button', { name: 'Crear club' }));
    expect(await screen.findByText('No se pudo subir la foto. Inténtalo de nuevo.')).toBeTruthy();
    expect(sent.some((s) => s.method === 'POST' && s.url.endsWith('/api/clubs'))).toBe(false);
  });

  it('shows a saved photo selected when editing, and saves nothing until something changes', async () => {
    mockApi(clubRoutes(club({ coverUrl: `${BLOB}/club/vieja.jpg` })));
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl9/editar' });
    await screen.findByDisplayValue('Lectores de Borges');
    expect(screen.getByRole('button', { name: 'Foto del club' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  });

  it('replaces the photo when editing', async () => {
    const sent = mockApi(clubRoutes(club({ coverUrl: `${BLOB}/club/vieja.jpg` })));
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl9/editar' });
    await screen.findByDisplayValue('Lectores de Borges');
    await pickFromGallery('Usar una foto');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled());
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(sent.some((s) => s.method === 'PATCH')).toBe(true));
    expect(sent.find((s) => s.method === 'PATCH')?.body).toEqual({ coverUrl: `${BLOB}/club/nueva-x1.jpg` });
  });
});

describe('Forum message image', () => {
  const created: Record<string, unknown>[] = [];
  const forumRoutes: Route = (url, method, body) => {
    if (method === 'GET' && url.includes('/api/posts?')) return json(200, { items: [], total: 0, limit: 20, offset: 0 });
    if (method === 'POST' && url.endsWith('/api/posts')) {
      const post = {
        id: 'p9', title: body.title ?? null, content: body.content, category: body.category, clubId: null, bookId: null,
        imageUrl: body.imageUrl ?? null, likeCount: 0, commentCount: 0, likedByMe: false,
        createdAt: new Date().toISOString(), user: ME,
      };
      created.push(post);
      return json(201, post);
    }
    return undefined;
  };
  beforeEach(() => {
    created.length = 0;
  });

  it('attaches an image to a message, uploads it when publishing and shows it in the post', async () => {
    const sent = mockApi(forumRoutes);
    await renderRouter('./app', { initialUrl: '/comunidad' });
    await screen.findByText('Aún no hay mensajes');
    await pickFromGallery('Añadir imagen');
    expect(await screen.findByLabelText('Imagen elegida')).toBeTruthy();
    expect(mockPick).toHaveBeenCalledWith('library', 'post');

    await fireEvent.changeText(screen.getByPlaceholderText('Escribe un mensaje...'), 'Mirad mi estantería');
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar mensaje' }));
    expect(await screen.findByText('Mirad mi estantería')).toBeTruthy();
    expect(uploads(sent)).toEqual([{ kind: 'post', data: '/9j/AAAA' }]);
    expect(sent.find((s) => s.method === 'POST' && s.url.endsWith('/api/posts'))?.body).toEqual({
      content: 'Mirad mi estantería', category: 'varios', imageUrl: `${BLOB}/post/nueva-x1.jpg`,
    });
    expect(screen.getByLabelText('Imagen del mensaje')).toBeTruthy();
    expect(screen.queryByLabelText('Imagen elegida')).toBeNull();
  });

  it('lets the image be removed before publishing', async () => {
    const sent = mockApi(forumRoutes);
    await renderRouter('./app', { initialUrl: '/comunidad' });
    await screen.findByText('Aún no hay mensajes');
    await pickFromGallery('Añadir imagen');
    await fireEvent.press(await screen.findByRole('button', { name: 'Quitar imagen' }));
    expect(screen.queryByLabelText('Imagen elegida')).toBeNull();
    await fireEvent.changeText(screen.getByPlaceholderText('Escribe un mensaje...'), 'Sin foto');
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar mensaje' }));
    expect(await screen.findByText('Sin foto')).toBeTruthy();
    expect(uploads(sent)).toEqual([]);
  });

  it('keeps the message and the image when the upload fails', async () => {
    const sent = mockApi(forumRoutes, { uploadStatus: 500 });
    await renderRouter('./app', { initialUrl: '/comunidad' });
    await screen.findByText('Aún no hay mensajes');
    await pickFromGallery('Añadir imagen');
    await screen.findByLabelText('Imagen elegida');
    await fireEvent.changeText(screen.getByPlaceholderText('Escribe un mensaje...'), 'Mirad');
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar mensaje' }));
    expect(await screen.findByText('No se pudo subir la imagen. Inténtalo de nuevo.')).toBeTruthy();
    expect(sent.some((s) => s.method === 'POST' && s.url.endsWith('/api/posts'))).toBe(false);
    expect(screen.getByLabelText('Imagen elegida')).toBeTruthy();
    expect(screen.getByPlaceholderText('Escribe un mensaje...').props.value).toBe('Mirad');
  });
});

describe('Community challenge image', () => {
  const ITEM = {
    id: 'c9', title: 'Fantasía a tope', description: 'Lee 5 géneros distintos.', type: 'genre_variety', audience: 'comunidad',
    isMonthly: false, art: 'compass', imageUrl: `${BLOB}/challenge/foto.jpg`, reward: 1, tier: 'bronce', target: 5, progress: 0,
    manual: false, status: 'active', endsOn: '2027-01-15', genreNames: null,
    createdBy: { username: 'ana', displayName: 'Ana' }, isMine: true,
  };
  const challengeRoutes: Route = (url, method) => {
    if (url.endsWith('/api/genres')) return json(200, [{ id: 4, slug: 'fantasia', name: 'Fantasía' }]);
    if (method === 'POST' && /\/api\/challenge-board\?/.test(url)) return json(201, { id: 'c9' });
    if (url.includes('/api/challenge-board/c9')) return json(200, { item: ITEM, books: [] });
    if (url.includes('/api/challenge-board')) return json(200, { items: [ITEM] });
    return undefined;
  };

  it('uploads the chosen image when the challenge is created and sends its URL', async () => {
    const sent = mockApi(challengeRoutes);
    await renderRouter('./app', { initialUrl: '/retos/nuevo' });
    await fireEvent.changeText(screen.getByLabelText('Título del reto'), 'Fantasía a tope');
    await fireEvent.press(screen.getByText('Géneros distintos'));
    await pickFromGallery('Añadir imagen');
    expect(await screen.findByLabelText('Imagen elegida')).toBeTruthy();
    expect(mockPick).toHaveBeenCalledWith('library', 'challenge');

    await fireEvent.press(screen.getByRole('button', { name: 'Crear reto' }));
    await waitFor(() => expect(screen).toHavePathname('/retos/c9'));
    expect(uploads(sent)).toEqual([{ kind: 'challenge', data: '/9j/AAAA' }]);
    expect(sent.find((s) => s.method === 'POST' && s.url.includes('/api/challenge-board?'))?.body).toMatchObject({
      imageUrl: `${BLOB}/challenge/nueva-x1.jpg`,
    });
  });

  it('creates nothing when the upload fails', async () => {
    const sent = mockApi(challengeRoutes, { uploadStatus: 500 });
    await renderRouter('./app', { initialUrl: '/retos/nuevo' });
    await fireEvent.changeText(screen.getByLabelText('Título del reto'), 'Fantasía a tope');
    await fireEvent.press(screen.getByText('Géneros distintos'));
    await pickFromGallery('Añadir imagen');
    await screen.findByLabelText('Imagen elegida');
    await fireEvent.press(screen.getByRole('button', { name: 'Crear reto' }));
    expect(await screen.findByText('No se pudo subir la imagen. Inténtalo de nuevo.')).toBeTruthy();
    expect(sent.some((s) => s.method === 'POST' && s.url.includes('/api/challenge-board?'))).toBe(false);
  });

  it('shows the uploaded image instead of the illustration on the board and in the challenge', async () => {
    mockApi(challengeRoutes);
    await renderRouter('./app', { initialUrl: '/retos' });
    await fireEvent.press(await screen.findByText('De la comunidad'));
    await screen.findByText('Fantasía a tope');
    expect(screen.getByTestId('challenge-photo')).toBeTruthy();
    expect(screen.queryByTestId('challenge-art-image')).toBeNull();
  });
});

describe('Book cover', () => {
  const BOOK_ID = '6f1c0f7e-0000-4000-8000-0000000000bb';
  const bookRoutes: Route = (url, method) => {
    if (url.endsWith('/api/genres')) return json(200, []);
    if (url.includes('/api/books/similar?')) return json(200, { items: [] });
    if (method === 'POST' && url.endsWith('/api/books')) return json(201, { id: BOOK_ID });
    return undefined;
  };
  const created = (sent: Sent[]) =>
    sent.filter((s) => s.method === 'POST' && s.url.endsWith('/api/books')).map((s) => s.body as { coverUrl: string | null });

  async function fillBook() {
    await renderRouter('./app', { initialUrl: '/inicio/nuevo-libro' });
    await fireEvent.press(screen.getByRole('tab', { name: 'Introducir a mano' }));
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Mi libro');
    await fireEvent.changeText(screen.getByLabelText('Autor o autora'), 'Ana Pérez');
  }

  it('uploads the chosen cover when the book is added and saves its URL', async () => {
    const sent = mockApi(bookRoutes);
    await fillBook();
    await pickFromGallery('Añadir portada');
    expect(await screen.findByLabelText('Portada elegida')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));
    await waitFor(() => expect(created(sent)).toHaveLength(1));
    expect(mockPick).toHaveBeenCalledWith('library', 'book-cover');
    expect(uploads(sent)).toEqual([{ kind: 'book-cover', data: PICKED.base64 }]);
    expect(created(sent)[0].coverUrl).toBe(`${BLOB}/book-cover/nueva-x1.jpg`);
  });

  it('lets the cover be removed before saving', async () => {
    const sent = mockApi(bookRoutes);
    await fillBook();
    await pickFromGallery('Añadir portada');
    await fireEvent.press(await screen.findByRole('button', { name: 'Quitar portada' }));
    expect(screen.queryByLabelText('Portada elegida')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));
    await waitFor(() => expect(created(sent)).toHaveLength(1));
    expect(uploads(sent)).toEqual([]);
    expect(created(sent)[0].coverUrl).toBeNull();
  });

  it('shows an error and adds nothing when the upload fails', async () => {
    const sent = mockApi(bookRoutes, { uploadStatus: 500 });
    await fillBook();
    await pickFromGallery('Añadir portada');
    await screen.findByLabelText('Portada elegida');
    await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));
    expect(await screen.findByText('No se pudo subir la portada. Inténtalo de nuevo.')).toBeTruthy();
    expect(created(sent)).toEqual([]);
  });
});
