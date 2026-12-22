import { Alert, StyleSheet, type AlertButton } from 'react-native';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Colors } from '@/theme';

jest.setTimeout(20000);

const json = (status: number, body?: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

const user = (id: string, displayName: string) => ({ id, username: id, displayName, avatarUrl: null });
const ME = user('u1', 'Ana');

function club(id: string, name: string, extra: Record<string, unknown> = {}) {
  return {
    id, name, description: 'Lecturas mensuales del género', coverUrl: null, isPublic: true,
    memberCount: 3, isMember: false, currentBook: null, createdAt: '2026-12-01T10:00:00Z',
    creatorId: 'u2', myRole: null, ...extra,
  };
}

const CIEN_ANOS = { id: 'b1', title: 'Cien años de soledad', author: 'Gabriel García Márquez', coverUrl: null };
const MINE = [club('cl1', 'Club de Realismo Mágico', { isMember: true, myRole: 'member', currentBook: CIEN_ANOS })];
const OTHERS = [club('cl2', 'Lectores de ciencia ficción', { memberCount: 1 })];

function post(id: string, content: string, extra: Record<string, unknown> = {}) {
  return {
    id, title: null, content, category: 'varios', clubId: null, bookId: null,
    likeCount: 0, commentCount: 0, likedByMe: false, createdAt: '2026-12-10T10:00:00Z', user: ME, ...extra,
  };
}

type Sent = { url: string; method: string; body: unknown };
type ApiSetup = {
  mine?: unknown[];
  others?: unknown[];
  /** The club page answer, or a status code for an error. */
  detail?: Record<string, unknown> | number;
  /** Answer to joining. */
  joinStatus?: number;
  /** Answer to creating a club. */
  createStatus?: number;
  /** Answer to editing a club. */
  patchStatus?: number;
  /** The club's books (GET /api/clubs/:id/books). */
  history?: unknown[];
};

const DUNE = { id: 'b3', title: 'Dune', author: 'Frank Herbert', type: 'book', coverUrl: null, avgRating: null, ratingCount: 0, genres: [] };
const TUNEL = { id: 'b4', title: 'El túnel', author: 'Ernesto Sabato', coverUrl: null };

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

function mockApi({
  mine = MINE,
  others = OTHERS,
  detail = MINE[0],
  joinStatus = 201,
  createStatus = 201,
  patchStatus = 200,
  history = [],
}: ApiSetup = {}) {
  const sent: Sent[] = [];
  let current = detail;
  global.fetch = jest.fn((url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const body = init.body ? JSON.parse(init.body as string) : undefined;
    sent.push({ url, method, body });
    if (url.endsWith('/api/users/me')) return json(200, { id: 'u1', username: 'u1', displayName: 'Ana', stats: {} });
    if (method === 'GET' && url.includes('/api/clubs?mine=true')) return json(200, { items: mine, total: mine.length });
    if (method === 'GET' && url.includes('/api/clubs?mine=false')) return json(200, { items: others, total: others.length });
    if (method === 'POST' && url.endsWith('/api/clubs')) {
      if (createStatus >= 400) return json(createStatus, {});
      return json(201, club('cl9', body.name, { isMember: true, myRole: 'admin', memberCount: 1 }));
    }
    if (method === 'POST' && /\/api\/clubs\/\w+\/members$/.test(url)) {
      if (typeof current === 'object') current = { ...current, isMember: true, myRole: 'member' };
      return json(joinStatus, {});
    }
    if (method === 'PATCH' && /\/api\/clubs\/\w+$/.test(url)) {
      if (patchStatus >= 400) return json(patchStatus, {});
      if (typeof current === 'object') current = { ...current, ...body };
      return json(200, current);
    }
    if (method === 'GET' && /\/api\/clubs\/\w+\/books\?/.test(url)) return json(200, { items: history, total: history.length });
    if (method === 'PUT' && /\/api\/clubs\/\w+\/current-book$/.test(url)) {
      if (typeof current === 'object') current = { ...current, currentBook: body.bookId ? DUNE : null };
      return json(200, current);
    }
    if (method === 'GET' && url.includes('/api/books?')) {
      const items = url.includes('q=zzz') ? [] : [DUNE];
      return json(200, { items, total: items.length, limit: 20, offset: 0 });
    }
    if (method === 'GET' && /\/api\/clubs\/\w+$/.test(url)) {
      return typeof current === 'number' ? json(current, {}) : json(200, current);
    }
    if (method === 'GET' && url.includes('/api/posts?')) {
      const items = url.includes('clubId=') ? [post('p1', '¿Quién ha empezado ya el libro?', { clubId: 'cl1' })] : [post('p2', 'Hola, foro')];
      return json(200, { items, total: items.length, limit: 20, offset: 0 });
    }
    if (method === 'POST' && url.endsWith('/api/posts')) {
      return json(201, post('p9', body.content, { clubId: body.clubId ?? null, createdAt: new Date().toISOString() }));
    }
    return new Promise(() => {});
  }) as unknown as typeof fetch;
  return sent;
}

describe('Comunidad', () => {
  it('shows the forum by default and the clubs when switching', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/comunidad' });
    expect(screen.getByText('El Foro de Narrathia')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Clubes' }));

    expect(screen.getByText('Mis clubes')).toBeTruthy();
    expect(screen.getByText('Descubrir clubes')).toBeTruthy();
    expect(await screen.findByText('Club de Realismo Mágico')).toBeTruthy();
    expect(screen.getByText('3 miembros')).toBeTruthy();
    expect(screen.getByText('Leyendo: Cien años de soledad')).toBeTruthy();
    expect(await screen.findByText('Lectores de ciencia ficción')).toBeTruthy();
    expect(screen.getByText('1 miembro')).toBeTruthy();
    expect(screen.getByText('Crear club')).toBeTruthy();
    expect(screen.queryByText('El Foro de Narrathia')).toBeNull();
  });

  it('fills only the button of the section showing and outlines the other in its colour', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/comunidad' });
    const look = (name: string) => {
      const { backgroundColor, borderColor } = StyleSheet.flatten(screen.getByRole('button', { name }).props.style);
      const { color } = StyleSheet.flatten(screen.getByText(name).props.style);
      return { backgroundColor, borderColor, color };
    };
    const filled = (shade: string) => ({ backgroundColor: shade, borderColor: shade, color: Colors.white });
    const outlined = (shade: string) => ({ backgroundColor: Colors.card, borderColor: shade, color: shade });
    await screen.findByText('El Foro de Narrathia');
    expect([look('Foro'), look('Clubes')]).toEqual([filled(Colors.blueDark), outlined(Colors.primary)]);

    await fireEvent.press(screen.getByRole('button', { name: 'Clubes' }));
    await screen.findByText('Mis clubes');
    expect([look('Foro'), look('Clubes')]).toEqual([outlined(Colors.blue), filled(Colors.primaryDark)]);
  });

  it('opens on the clubs from Inicio’s Clubes de lectura', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/inicio' });
    await fireEvent.press(screen.getByRole('tab', { name: 'Comunidad' }));
    expect(screen.getByText('El Foro de Narrathia')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Inicio' }));

    await fireEvent.press(screen.getByText('Clubes de lectura'));

    expect(await screen.findByText('Mis clubes')).toBeTruthy();
  });

  it('heads the clubs with the same icon as Inicio’s Clubes de lectura', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/inicio' });
    const homeIcon = screen.getByTestId('home-icon-club', { includeHiddenElements: true }).props.source;
    expect(homeIcon).toBeTruthy();

    await fireEvent.press(screen.getByText('Clubes de lectura'));

    expect((await screen.findByTestId('clubs-icon', { includeHiddenElements: true })).props.source).toEqual(homeIcon);
  });

  it('heads the forum with the same icon as Inicio’s Comunidad lectora', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/inicio' });
    const homeIcon = screen.getByTestId('home-icon-comunidad', { includeHiddenElements: true }).props.source;
    expect(homeIcon).toBeTruthy();

    await fireEvent.press(screen.getByText('Comunidad lectora'));

    expect((await screen.findByTestId('forum-icon', { includeHiddenElements: true })).props.source).toEqual(homeIcon);
  });

  it('says so when the user is in no club', async () => {
    mockApi({ mine: [] });
    await renderRouter('./app', { initialUrl: '/comunidad?seccion=clubs' });
    expect(await screen.findByText('Aún no estás en ningún club')).toBeTruthy();
  });

  it('opens a club page from its card', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/comunidad?seccion=clubs' });
    await fireEvent.press(await screen.findByText('Club de Realismo Mágico'));
    await waitFor(() => expect(screen).toHavePathname('/comunidad/club/cl1'));
  });
});

describe('Nuevo club', () => {
  it('keeps Crear club disabled until there is a name', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/comunidad/nuevo-club' });
    expect(screen.getByText('Nuevo club')).toBeTruthy();
    const button = screen.getByRole('button', { name: 'Crear club' });
    expect(button).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Nombre del club'), '   ');
    expect(button).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Nombre del club'), 'Lectores de Borges');
    expect(screen.getByRole('button', { name: 'Crear club' })).toBeEnabled();
  });

  it('creates a club and opens it', async () => {
    const sent = mockApi({ detail: club('cl9', 'Lectores de Borges', { isMember: true, myRole: 'admin', memberCount: 1 }) });
    await renderRouter('./app', { initialUrl: '/comunidad/nuevo-club' });
    await fireEvent.changeText(screen.getByLabelText('Nombre del club'), ' Lectores de Borges ');
    await fireEvent.press(screen.getByRole('button', { name: 'Crear club' }));
    await waitFor(() => expect(screen).toHavePathname('/comunidad/club/cl9'));
    expect(sent.find((s) => s.method === 'POST' && s.url.endsWith('/api/clubs'))?.body).toEqual({
      name: 'Lectores de Borges',
      description: null,
      coverUrl: null,
    });
  });

  it('explains the daily limit', async () => {
    mockApi({ createStatus: 429 });
    await renderRouter('./app', { initialUrl: '/comunidad/nuevo-club' });
    await fireEvent.changeText(screen.getByLabelText('Nombre del club'), 'Otro club');
    await fireEvent.press(screen.getByRole('button', { name: 'Crear club' }));
    expect(await screen.findByText('Has creado demasiados clubes hoy. Vuelve a intentarlo mañana.')).toBeTruthy();
  });
});

describe('Club page', () => {
  it('shows the club, its current book and its messages', async () => {
    const sent = mockApi();
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl1' });
    expect(await screen.findByText('Club de Realismo Mágico')).toBeTruthy();
    expect(screen.getByText('3 miembros')).toBeTruthy();
    expect(screen.getByText('Leyendo ahora')).toBeTruthy();
    expect(screen.getByText('Cien años de soledad')).toBeTruthy();
    expect(screen.getByText('Gabriel García Márquez')).toBeTruthy();
    expect(await screen.findByText('¿Quién ha empezado ya el libro?')).toBeTruthy();
    // Comunidad's forum sits under the club page in the stack, so it loads the global forum too.
    expect(sent.some((s) => s.url.includes('/api/posts?clubId=cl1'))).toBe(true);
    expect(screen.queryByText('Recomendaciones')).toBeNull();
  });

  it('lets a non-member join, then write', async () => {
    mockApi({ detail: OTHERS[0] });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl2' });
    expect(await screen.findByText('Lectores de ciencia ficción')).toBeTruthy();
    expect(screen.queryByPlaceholderText('Escribe un mensaje...')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Unirme' }));

    expect(await screen.findByPlaceholderText('Escribe un mensaje...')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Unirme' })).toBeNull();
  });

  it('treats an existing membership as joined', async () => {
    mockApi({ detail: OTHERS[0], joinStatus: 409 });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl2' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Unirme' }));
    expect(await screen.findByPlaceholderText('Escribe un mensaje...')).toBeTruthy();
    expect(screen.queryByText('No se pudo unir al club. Inténtalo de nuevo.')).toBeNull();
  });

  it('publishes into the club', async () => {
    const sent = mockApi();
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl1' });
    await fireEvent.changeText(await screen.findByPlaceholderText('Escribe un mensaje...'), 'Voy por el capítulo 3');
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar mensaje' }));
    expect(await screen.findByText('Voy por el capítulo 3')).toBeTruthy();
    expect(sent.find((s) => s.method === 'POST' && s.url.endsWith('/api/posts'))?.body).toMatchObject({
      content: 'Voy por el capítulo 3',
      clubId: 'cl1',
    });
  });

  it('says so when the club does not exist or is private', async () => {
    mockApi({ detail: 404 });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl404' });
    expect(await screen.findByText('Este club no existe o es privado')).toBeTruthy();
  });
});

describe('Comunidad from Inicio', () => {
  it('goes back to the forum with Comunidad lectora while the clubs are showing', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/comunidad?seccion=clubs' });
    expect(await screen.findByText('Mis clubes')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Inicio' }));
    await fireEvent.press(screen.getByText('Comunidad lectora'));
    expect(await screen.findByText('El Foro de Narrathia')).toBeTruthy();
  });
});

describe('Club emblems', () => {
  it('shows a club’s emblem on its card, and the default badge for unknown values', async () => {
    mockApi({
      mine: [club('cl1', 'Club de Realismo Mágico', { isMember: true, coverUrl: 'preset:fantasia' })],
      others: [club('cl2', 'Lectores de ciencia ficción', { coverUrl: 'https://x.test/a.png' })],
    });
    await renderRouter('./app', { initialUrl: '/comunidad?seccion=clubs' });
    expect(await screen.findByLabelText('Emblema Fantasía')).toBeTruthy();
    await screen.findByText('Lectores de ciencia ficción');
    expect(screen.getAllByLabelText(/^Emblema /)).toHaveLength(1);
  });
});

describe('Editar club', () => {
  const ADMIN_CLUB = club('cl1', 'Club de Realismo Mágico', { isMember: true, myRole: 'admin' });

  it('shows Editar club only to the club’s admins', async () => {
    mockApi({ detail: MINE[0] });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl1' });
    expect(await screen.findByText('Club de Realismo Mágico')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Editar club' })).toBeNull();
  });

  it('edits the club and shows the new data', async () => {
    const sent = mockApi({ detail: ADMIN_CLUB });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl1' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Editar club' }));
    await waitFor(() => expect(screen).toHavePathname('/comunidad/club/cl1/editar'));
    expect(await screen.findByDisplayValue('Club de Realismo Mágico')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Nombre del club'), 'Realismo mágico y más');
    await fireEvent.changeText(screen.getByLabelText('Descripción'), '');
    await fireEvent.press(screen.getByRole('button', { name: 'Emblema Misterio' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(screen).toHavePathname('/comunidad/club/cl1'));
    expect(sent.find((x) => x.method === 'PATCH')?.body).toEqual({
      name: 'Realismo mágico y más',
      description: null,
      coverUrl: 'preset:misterio',
    });
    expect(await screen.findByText('Realismo mágico y más')).toBeTruthy();
    expect(screen.queryByText('Lecturas mensuales del género')).toBeNull();
  });

  it('keeps Guardar cambios disabled while nothing changed', async () => {
    mockApi({ detail: ADMIN_CLUB });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl1/editar' });
    await screen.findByDisplayValue('Club de Realismo Mágico');
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Emblema Viajes' }));
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Sin emblema' }));
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  });

  it('says so when the changes cannot be saved', async () => {
    mockApi({ detail: ADMIN_CLUB, patchStatus: 403 });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl1/editar' });
    await fireEvent.changeText(await screen.findByLabelText('Nombre del club'), 'Otro nombre');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByText('No se pudieron guardar los cambios. Inténtalo de nuevo.')).toBeTruthy();
    expect(screen).toHavePathname('/comunidad/club/cl1/editar');
  });

  it('sends only what changed, so an old cover does not block editing', async () => {
    const sent = mockApi({ detail: { ...ADMIN_CLUB, coverUrl: 'https://x.test/a.png' } });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl1/editar' });
    await fireEvent.changeText(await screen.findByLabelText('Nombre del club'), 'Solo el nombre');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(sent.some((x) => x.method === 'PATCH')).toBe(true));
    expect(sent.find((x) => x.method === 'PATCH')?.body).toEqual({ name: 'Solo el nombre' });
  });

  it('creates a club with an emblem', async () => {
    const sent = mockApi({ detail: club('cl9', 'Fantasía épica', { isMember: true, myRole: 'admin' }) });
    await renderRouter('./app', { initialUrl: '/comunidad/nuevo-club' });
    await fireEvent.changeText(screen.getByLabelText('Nombre del club'), 'Fantasía épica');
    await fireEvent.press(screen.getByRole('button', { name: 'Emblema Fantasía' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Crear club' }));
    await waitFor(() => expect(screen).toHavePathname('/comunidad/club/cl9'));
    expect(sent.find((x) => x.method === 'POST' && x.url.endsWith('/api/clubs'))?.body).toMatchObject({ coverUrl: 'preset:fantasia' });
  });
});

describe('Libro del club', () => {
  const ADMIN = club('cl1', 'Club de Realismo Mágico', { isMember: true, myRole: 'admin', currentBook: CIEN_ANOS });
  let alertSpy: jest.SpyInstance;
  beforeEach(() => {
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });
  afterEach(() => alertSpy.mockRestore());

  /** Presses a button of the last Alert shown. */
  const pressAlertButton = async (text: string) => {
    const buttons = alertSpy.mock.calls.at(-1)![2] as AlertButton[];
    await waitFor(() => buttons.find((b) => b.text === text)!.onPress!());
  };

  it('shows Elegir libro or Cambiar libro only to admins', async () => {
    mockApi({ detail: MINE[0] });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl1' });
    await screen.findByText('Club de Realismo Mágico');
    expect(screen.queryByRole('button', { name: 'Cambiar libro' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Elegir libro' })).toBeNull();
  });

  it('offers Elegir libro to admins when the club has no book', async () => {
    mockApi({ detail: { ...ADMIN, currentBook: null } });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl1' });
    expect(await screen.findByRole('button', { name: 'Elegir libro' })).toBeTruthy();
  });

  it('chooses a book from the catalogue', async () => {
    const sent = mockApi({ detail: ADMIN });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl1' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Cambiar libro' }));
    await waitFor(() => expect(screen).toHavePathname('/comunidad/club/cl1/libro'));
    expect(await screen.findByText('Mejor valorados')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Buscar libro'), 'dune');
    await fireEvent(screen.getByLabelText('Buscar libro'), 'submitEditing');
    await waitFor(() => expect(sent.some((x) => x.url.includes('/api/books?q=dune'))).toBe(true));
    await fireEvent.press(await screen.findByRole('button', { name: 'Dune' }));

    expect(alertSpy).toHaveBeenCalledWith('¿Leer "Dune" en el club?', undefined, expect.any(Array), expect.anything());
    await pressAlertButton('Leer');
    await waitFor(() => expect(screen).toHavePathname('/comunidad/club/cl1'));
    expect(sent.find((x) => x.method === 'PUT')?.body).toEqual({ bookId: 'b3' });
    expect(await screen.findByText('Frank Herbert')).toBeTruthy();
  });

  it('does nothing when the choice is cancelled', async () => {
    const sent = mockApi({ detail: ADMIN });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl1/libro' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Dune' }));
    await pressAlertButton('Cancelar');
    expect(sent.some((x) => x.method === 'PUT')).toBe(false);
    expect(screen).toHavePathname('/comunidad/club/cl1/libro');
  });

  it('leaves the club without book', async () => {
    const sent = mockApi({ detail: ADMIN });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl1/libro' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Dejar sin libro' }));
    expect(alertSpy.mock.calls.at(-1)![0]).toBe('¿Dejar el club sin libro?');
    await pressAlertButton('Dejar');
    await waitFor(() => expect(sent.find((x) => x.method === 'PUT')?.body).toEqual({ bookId: null }));
  });

  it('says so when no book matches', async () => {
    mockApi({ detail: ADMIN });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl1/libro' });
    await fireEvent.changeText(await screen.findByLabelText('Buscar libro'), 'zzz');
    await fireEvent(screen.getByLabelText('Buscar libro'), 'submitEditing');
    expect(await screen.findByText('No hay libros con esa búsqueda')).toBeTruthy();
    expect(screen.getByText('¿No lo encuentras? Añádelo al catálogo')).toBeTruthy();
  });

  it('shows the books the club has read', async () => {
    mockApi({
      detail: ADMIN,
      history: [
        { id: 'e2', isCurrent: true, startDate: '2026-12-01', endDate: null, createdAt: 'x', book: CIEN_ANOS },
        { id: 'e1', isCurrent: false, startDate: '2026-10-01', endDate: '2026-11-30', createdAt: 'x', book: TUNEL },
      ],
    });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl1' });
    expect(await screen.findByText('Libros leídos en el club')).toBeTruthy();
    expect(screen.getByText('El túnel')).toBeTruthy();
    expect(screen.getByText('Ernesto Sabato · octubre 2026')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'El túnel' }));
    await waitFor(() => expect(screen).toHavePathname('/biblioteca/b4'));

    // «Volver» returns to the club, in the Comunidad tab.
    await fireEvent.press(await screen.findByRole('button', { name: 'Volver' }));
    expect(screen).toHavePathname('/comunidad/club/cl1');
  });

  it('hides the history when the club has read nothing else', async () => {
    mockApi({ detail: ADMIN, history: [] });
    await renderRouter('./app', { initialUrl: '/comunidad/club/cl1' });
    await screen.findByText('Club de Realismo Mágico');
    expect(screen.queryByText('Libros leídos en el club')).toBeNull();
  });
});
