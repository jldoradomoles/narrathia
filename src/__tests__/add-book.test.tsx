import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Colors } from '@/theme';

jest.setTimeout(20000);

// No camera in Jest: a View that keeps the scanner callbacks as props, and a permission the test sets.
const mockRequestPermission = jest.fn();
let mockPermission: { granted: boolean; canAskAgain: boolean } | null = { granted: true, canAskAgain: true };
jest.mock('expo-camera', () => {
  const { View } = jest.requireActual('react-native');
  return {
    CameraView: (props: Record<string, unknown>) => <View testID="camera" {...props} />,
    useCameraPermissions: () => [mockPermission, mockRequestPermission],
  };
});

const ISBN = '9788437604947';
const NEW_ID = '6f1c0f7e-0000-4000-8000-0000000000bb';

const FOUND = {
  title: 'Cien años de soledad',
  author: 'Gabriel García Márquez',
  synopsis: 'Macondo.',
  pageCount: 471,
  publishedDate: '2007-03-01',
  publisher: 'Cátedra',
  language: 'es',
  coverUrl: 'https://covers.example/c.jpg',
};

type Call = { method: string; url: string; body?: any };

const json = (status: number, body?: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

const originalFetch = global.fetch;
beforeEach(() => {
  mockPermission = { granted: true, canAskAgain: true };
  mockRequestPermission.mockReset();
});
afterEach(() => {
  global.fetch = originalFetch;
});

function mockApi({
  lookup = { isbn: ISBN, book: null, found: FOUND } as unknown,
  createStatus = 201,
  lookupStatus = 200,
  similar = [] as unknown[],
  addIsbnStatus = 200,
} = {}) {
  const calls: Call[] = [];
  global.fetch = jest.fn((url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(init.body) : undefined;
    calls.push({ method, url, body });
    if (url.includes('/api/books/similar?')) return json(200, { items: similar });
    if (method === 'POST' && /\/api\/books\/[^/]+\/isbn$/.test(url)) {
      return addIsbnStatus === 200 ? json(200, { id: 'x' }) : json(addIsbnStatus, { error: 'x' });
    }
    if (url.includes('/api/books/isbn/')) return lookupStatus === 200 ? json(200, lookup) : json(lookupStatus, { error: 'x' });
    if (method === 'POST' && url.endsWith('/api/books')) {
      return createStatus === 201 ? json(201, { id: NEW_ID }) : json(createStatus, { error: 'x' });
    }
    if (url.endsWith('/api/genres')) {
      return json(200, [
        { id: 1, slug: 'clasicos', name: 'Clásicos' },
        { id: 2, slug: 'realismo-magico', name: 'Realismo mágico' },
      ]);
    }
    // Descubrir's sections and the book page: never answer, they are not under test.
    return new Promise(() => {});
  }) as unknown as typeof fetch;
  return calls;
}

async function openAddBook() {
  await renderRouter('./app', { initialUrl: '/inicio/nuevo-libro' });
}

async function openManual() {
  await openAddBook();
  await fireEvent.press(screen.getByRole('tab', { name: 'Introducir a mano' }));
}

async function scan(data: string) {
  const camera = await screen.findByTestId('camera');
  await act(async () => {
    (camera.props.onBarcodeScanned as (r: { type: string; data: string }) => void)({ type: 'ean13', data });
  });
}

const valueOf = (label: string) => screen.getByLabelText(label).props.value;

describe('Dar de alta un libro', () => {
  it('opens from Descubrir', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/inicio/descubrir' });
    await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta un libro' }));
    expect(screen).toHavePathname('/inicio/nuevo-libro');
  });

  it('colours «Escanear código» blue and «Introducir a mano» wine, filling the open one, as in Comunidad', async () => {
    mockApi();
    await openAddBook();
    const scanTab = () => screen.getByRole('tab', { name: 'Escanear código' });
    const manualTab = () => screen.getByRole('tab', { name: 'Introducir a mano' });

    expect(scanTab()).toHaveStyle({ backgroundColor: Colors.blueDark, borderColor: Colors.blueDark });
    expect(manualTab()).toHaveStyle({ backgroundColor: Colors.card, borderColor: Colors.primary });

    await fireEvent.press(manualTab());
    expect(scanTab()).toHaveStyle({ backgroundColor: Colors.card, borderColor: Colors.blue });
    expect(manualTab()).toHaveStyle({ backgroundColor: Colors.primaryDark, borderColor: Colors.primaryDark });
  });

  it('creates a book typed by hand and opens its page', async () => {
    const calls = mockApi();
    await openManual();
    await fireEvent.changeText(screen.getByLabelText('Título'), '  Rayuela ');
    await fireEvent.changeText(screen.getByLabelText('Autor o autora'), 'Julio Cortázar');
    await fireEvent.press(screen.getByRole('radio', { name: 'Novela gráfica' }));
    await fireEvent.changeText(screen.getByLabelText('Páginas'), '600');
    await fireEvent.changeText(screen.getByLabelText('Año de publicación'), '1963');
    await fireEvent.changeText(screen.getByLabelText('Editorial'), 'Sudamericana');
    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Clásicos' }));
    await fireEvent.changeText(screen.getByLabelText('Sinopsis'), 'Una rayuela.');
    await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));

    const post = calls.find((c) => c.method === 'POST');
    expect(post?.body).toEqual({
      title: 'Rayuela',
      author: 'Julio Cortázar',
      type: 'graphic_novel',
      isbn: null,
      pageCount: 600,
      publishedDate: '1963',
      publisher: 'Sudamericana',
      synopsis: 'Una rayuela.',
      coverUrl: null,
      genres: ['clasicos'],
    });
    expect(screen).toHavePathname(`/biblioteca/${NEW_ID}`);
  });

  it('asks for a title and an author before saving', async () => {
    const calls = mockApi();
    await openManual();
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Rayuela');
    await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));
    expect(screen.getByText('Escribe el título y el autor o autora.')).toBeTruthy();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('checks the ISBN, pages and year before saving', async () => {
    const calls = mockApi();
    await openManual();
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Rayuela');
    await fireEvent.changeText(screen.getByLabelText('Autor o autora'), 'Julio Cortázar');

    await fireEvent.changeText(screen.getByLabelText('ISBN'), '9788437604948');
    await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));
    expect(screen.getByText('El ISBN no es válido.')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('ISBN'), '');
    await fireEvent.changeText(screen.getByLabelText('Páginas'), '0');
    await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));
    expect(screen.getByText('Las páginas deben ser un número mayor que 0.')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Páginas'), '');
    await fireEvent.changeText(screen.getByLabelText('Año de publicación'), '63');
    await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));
    expect(screen.getByText('Escribe el año con cuatro cifras.')).toBeTruthy();

    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('fills the form from a scanned barcode and saves what was found', async () => {
    const calls = mockApi();
    await openAddBook();
    await scan(ISBN);

    expect(calls.some((c) => c.url.endsWith(`/api/books/isbn/${ISBN}`))).toBe(true);
    expect(await screen.findByText('Hemos rellenado los datos que encontramos. Revísalos antes de guardar.')).toBeTruthy();
    expect(valueOf('Título')).toBe('Cien años de soledad');
    expect(valueOf('Autor o autora')).toBe('Gabriel García Márquez');
    expect(valueOf('ISBN')).toBe(ISBN);
    expect(valueOf('Páginas')).toBe('471');
    expect(valueOf('Año de publicación')).toBe('2007');

    await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));
    const post = calls.find((c) => c.method === 'POST');
    expect(post?.body).toMatchObject({
      isbn: ISBN,
      publishedDate: '2007-03-01',
      coverUrl: FOUND.coverUrl,
      synopsis: 'Macondo.',
      publisher: 'Cátedra',
    });
  });

  it('points to the book when the scanned one is already in Narrathia', async () => {
    mockApi({ lookup: { isbn: ISBN, book: { id: 'b1', title: 'Cien años de soledad', author: 'GGM' }, found: null } });
    await openAddBook();
    await scan(ISBN);
    expect(await screen.findByText('Este libro ya está en Narrathia')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver ficha' }));
    expect(screen).toHavePathname('/biblioteca/b1');
  });

  it('keeps the ISBN and asks for the rest when nobody knows the book', async () => {
    mockApi({ lookup: { isbn: ISBN, book: null, found: null } });
    await openAddBook();
    await scan(ISBN);
    expect(await screen.findByText('No hemos encontrado este ISBN. Rellena los datos a mano.')).toBeTruthy();
    expect(valueOf('ISBN')).toBe(ISBN);
    expect(valueOf('Título')).toBe('');
  });

  it('ignores barcodes that are not a book ISBN', async () => {
    const calls = mockApi();
    await openAddBook();
    await scan('5901234123457');
    expect(screen.getByText('Ese código no es el ISBN de un libro.')).toBeTruthy();
    expect(calls.some((c) => c.url.includes('/api/books/isbn/'))).toBe(false);
  });

  it('asks for the camera permission', async () => {
    mockApi();
    mockPermission = { granted: false, canAskAgain: true };
    await openAddBook();
    expect(screen.queryByTestId('camera')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Permitir cámara' }));
    expect(mockRequestPermission).toHaveBeenCalled();
  });

  it('looks up an ISBN typed by hand', async () => {
    const calls = mockApi();
    await openManual();
    await fireEvent.changeText(screen.getByLabelText('ISBN'), '978-84-376-0494-7');
    await fireEvent.press(screen.getByRole('button', { name: 'Buscar ISBN' }));
    expect(calls.some((c) => c.url.endsWith(`/api/books/isbn/${ISBN}`))).toBe(true);
    expect(await screen.findByDisplayValue('Cien años de soledad')).toBeTruthy();
  });

  it('says when the book was added by someone else meanwhile', async () => {
    mockApi({ createStatus: 409, lookup: { isbn: ISBN, book: { id: 'b1', title: 'T', author: 'A' }, found: null } });
    await openManual();
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Cien años de soledad');
    await fireEvent.changeText(screen.getByLabelText('Autor o autora'), 'GGM');
    await fireEvent.changeText(screen.getByLabelText('ISBN'), ISBN);
    await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));
    expect(await screen.findByText('Este libro ya está en Narrathia')).toBeTruthy();
  });

  it('says when saving fails', async () => {
    mockApi({ createStatus: 500 });
    await openManual();
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Rayuela');
    await fireEvent.changeText(screen.getByLabelText('Autor o autora'), 'Julio Cortázar');
    await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));
    expect(await screen.findByText('No se pudo dar de alta el libro. Inténtalo de nuevo.')).toBeTruthy();
  });

  it('says when the person has added too many books today', async () => {
    mockApi({ createStatus: 429 });
    await openManual();
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Rayuela');
    await fireEvent.changeText(screen.getByLabelText('Autor o autora'), 'Julio Cortázar');
    await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));
    expect(await screen.findByText('Has dado de alta muchos libros hoy. Podrás añadir más mañana.')).toBeTruthy();
  });

  it('says when the person has searched too many ISBN in a short time', async () => {
    mockApi({ lookupStatus: 429 });
    await openManual();
    await fireEvent.changeText(screen.getByLabelText('ISBN'), ISBN);
    await fireEvent.press(screen.getByRole('button', { name: 'Buscar ISBN' }));
    expect(
      await screen.findByText('Has buscado muchos libros en poco tiempo. Espera un rato o rellena los datos a mano.'),
    ).toBeTruthy();
  });

  describe('when a similar book is already in Narrathia', () => {
    const OLD = { id: 'b-old', title: 'Cien años de soledad', author: 'García Márquez, Gabriel', isbn: null };

    it('asks first, and gives the scanned ISBN to the chosen book instead of adding another', async () => {
      const calls = mockApi({ similar: [OLD] });
      await openAddBook();
      await scan(ISBN);
      await screen.findByText('Hemos rellenado los datos que encontramos. Revísalos antes de guardar.');
      await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));

      expect(await screen.findByText('¿Es alguno de estos libros?')).toBeTruthy();
      const asked = calls.find((c) => c.url.includes('/api/books/similar?'));
      expect(asked?.url).toContain(`title=${encodeURIComponent('Cien años de soledad')}`);
      expect(asked?.url).toContain(`author=${encodeURIComponent('Gabriel García Márquez')}`);
      expect(screen.getByText('García Márquez, Gabriel')).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: 'Es este: Cien años de soledad' }));
      const added = calls.find((c) => c.method === 'POST' && c.url.endsWith('/api/books/b-old/isbn'));
      expect(added?.body).toMatchObject({ isbn: ISBN, title: 'Cien años de soledad', coverUrl: FOUND.coverUrl });
      expect(calls.some((c) => c.method === 'POST' && c.url.endsWith('/api/books'))).toBe(false);
      expect(screen).toHavePathname('/biblioteca/b-old');
    });

    it('adds the book anyway when the person says it is another one', async () => {
      const calls = mockApi({ similar: [OLD] });
      await openManual();
      await fireEvent.changeText(screen.getByLabelText('Título'), 'Cien años de soledad');
      await fireEvent.changeText(screen.getByLabelText('Autor o autora'), 'Gabriel García Márquez');
      await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));
      await fireEvent.press(await screen.findByRole('button', { name: 'No, es otro libro' }));
      expect(calls.some((c) => c.method === 'POST' && c.url.endsWith('/api/books'))).toBe(true);
      expect(screen).toHavePathname(`/biblioteca/${NEW_ID}`);
    });

    it('only opens the chosen book when there is no ISBN to give it', async () => {
      const calls = mockApi({ similar: [{ ...OLD, isbn: '9788420471839' }] });
      await openManual();
      await fireEvent.changeText(screen.getByLabelText('Título'), 'Cien años de soledad');
      await fireEvent.changeText(screen.getByLabelText('Autor o autora'), 'Gabriel García Márquez');
      await fireEvent.changeText(screen.getByLabelText('ISBN'), ISBN);
      await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));
      await fireEvent.press(await screen.findByRole('button', { name: 'Es este: Cien años de soledad' }));
      expect(calls.some((c) => c.method === 'POST')).toBe(false);
      expect(screen).toHavePathname('/biblioteca/b-old');
    });

    it('still opens the chosen book when someone gave it an ISBN meanwhile', async () => {
      mockApi({ similar: [OLD], addIsbnStatus: 409 });
      await openAddBook();
      await scan(ISBN);
      await screen.findByText('Hemos rellenado los datos que encontramos. Revísalos antes de guardar.');
      await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));
      await fireEvent.press(await screen.findByRole('button', { name: 'Es este: Cien años de soledad' }));
      expect(screen).toHavePathname('/biblioteca/b-old');
    });

    it('goes back to the form', async () => {
      mockApi({ similar: [OLD] });
      await openManual();
      await fireEvent.changeText(screen.getByLabelText('Título'), 'Cien años de soledad');
      await fireEvent.changeText(screen.getByLabelText('Autor o autora'), 'Gabriel García Márquez');
      await fireEvent.press(screen.getByRole('button', { name: 'Dar de alta' }));
      await fireEvent.press(await screen.findByRole('button', { name: 'Volver al formulario' }));
      expect(valueOf('Título')).toBe('Cien años de soledad');
    });
  });
});
