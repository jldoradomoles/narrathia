import { Alert } from 'react-native';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { useGlossaryStore } from '@/store/glossary';
import type { GlossaryEntry } from '@/lib/glossary';

jest.setTimeout(15000);

const files = (jest.requireMock('expo-file-system') as { __files: Map<string, string> }).__files;
const FILE = 'file:///documents/glosario-test-user-id.json';
const saved = (): GlossaryEntry[] => JSON.parse(files.get(FILE) ?? '[]');

const entry = (word: string, extra: Partial<GlossaryEntry> = {}): GlossaryEntry => ({
  id: word,
  word,
  meaning: `Significado de ${word}`,
  category: '',
  example: '',
  synonyms: [],
  favorite: false,
  createdAt: '2026-12-21T10:00:00.000Z',
  ...extra,
});

const efimero = entry('Efímero', {
  meaning: 'Que dura poco tiempo.',
  category: 'adjetivo',
  example: 'La felicidad fue efímera.',
  synonyms: ['breve', 'pasajero'],
});

const realFetch = global.fetch;
let rae: { status: number; body: unknown };
beforeEach(() => {
  useGlossaryStore.setState({ userId: null, status: 'loading', entries: [] });
  rae = { status: 404, body: { suggestions: null } };
  global.fetch = jest.fn((url: string) =>
    String(url).startsWith('https://rae-api.com')
      ? Promise.resolve({ ok: rae.status === 200, status: rae.status, json: async () => rae.body })
      : new Promise(() => {}),
  ) as unknown as typeof fetch;
});
afterEach(() => {
  global.fetch = realFetch;
  jest.restoreAllMocks();
});

const open = async (entries: GlossaryEntry[] = [], path = '/inicio/glosario') => {
  files.set(FILE, JSON.stringify(entries));
  await renderRouter('./app', { initialUrl: path });
};

describe('Glosario', () => {
  it('presents itself and invites to add the first word', async () => {
    await open();
    expect(screen.getByRole('header', { name: 'Glosario de Narrathia' })).toBeTruthy();
    expect(screen.getByText('«Aquí viven tus palabras. Guárdalas, explícalas y hazlas tuyas.»')).toBeTruthy();
    expect(await screen.findByText('Aún no has guardado ninguna palabra.')).toBeTruthy();
  });

  it('has no Narrathia logo above its own title', async () => {
    await open();
    expect(screen.getByRole('button', { name: 'Volver' })).toBeTruthy();
    expect(screen.queryByLabelText('Narrathia')).toBeNull();
  });

  it('shows the saved words in alphabetical order with their details', async () => {
    await open([entry('Utopía'), efimero, entry('Árbol')]);
    await screen.findByText('Efímero');
    expect(screen.getAllByTestId('glossary-word').map((n) => n.props.children)).toEqual(['Árbol', 'Efímero', 'Utopía']);
    expect(screen.getByText('adjetivo')).toBeTruthy();
    expect(screen.getByText(/Que dura poco tiempo\./)).toBeTruthy();
    expect(screen.getByText(/La felicidad fue efímera\./)).toBeTruthy();
    expect(screen.getByText(/breve, pasajero/)).toBeTruthy();
  });

  it('searches by word, meaning or synonym, whatever the accents and capitals', async () => {
    await open([efimero, entry('Utopía')]);
    await screen.findByText('Efímero');
    const box = screen.getByLabelText('Buscar una palabra');
    for (const q of ['EFIME', 'poco tiempo', 'pasajero']) {
      await fireEvent.changeText(box, q);
      expect(screen.getByText('Efímero')).toBeTruthy();
      expect(screen.queryByText('Utopía')).toBeNull();
    }
    await fireEvent.changeText(box, 'xyz');
    expect(screen.getByText('No hay ninguna palabra que coincida.')).toBeTruthy();
  });

  it('marks favourites, keeps them and filters by them', async () => {
    await open([efimero, entry('Utopía')]);
    await fireEvent.press(await screen.findByLabelText('Marcar Efímero como favorita'));
    expect(screen.getByLabelText('Quitar Efímero de favoritas')).toBeTruthy();
    await waitFor(() => expect(saved().find((e) => e.word === 'Efímero')?.favorite).toBe(true));
    await fireEvent.press(screen.getByRole('button', { name: 'Favoritas' }));
    expect(screen.getByText('Efímero')).toBeTruthy();
    expect(screen.queryByText('Utopía')).toBeNull();
  });

  it('deletes a word from its three dots, only once confirmed', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await open([efimero, entry('Utopía')]);
    await fireEvent.press(await screen.findByLabelText('Borrar Efímero'));
    expect(alert.mock.calls[0][0]).toBe('¿Borrar «Efímero» de tu glosario?');
    expect(screen.getByText('Efímero')).toBeTruthy();
    await act(async () => alert.mock.calls[0][2]?.find((b) => b.text === 'Borrar')?.onPress?.());
    await waitFor(() => expect(screen.queryByText('Efímero')).toBeNull());
    await waitFor(() => expect(saved().map((e) => e.word)).toEqual(['Utopía']));
  });

  it('does not overwrite a file it cannot read', async () => {
    files.set(FILE, '{broken');
    await renderRouter('./app', { initialUrl: '/inicio/glosario' });
    expect(await screen.findByText('No se pudo cargar tu glosario')).toBeTruthy();
    expect(await useGlossaryStore.getState().add({ ...efimero })).toBe('failed');
    expect(files.get(FILE)).toBe('{broken');
  });

  it('keeps the words of each account apart', async () => {
    files.set('file:///documents/glosario-other.json', JSON.stringify([entry('Ajena')]));
    await open([efimero]);
    await screen.findByText('Efímero');
    expect(screen.queryByText('Ajena')).toBeNull();
  });
});

describe('Añadir palabra', () => {
  const add = async (entries: GlossaryEntry[] = []) => {
    await open(entries);
    await fireEvent.press(screen.getByRole('button', { name: 'Añadir palabra' }));
    expect(screen).toHavePathname('/inicio/nueva-palabra');
  };
  const save = () => fireEvent.press(screen.getByRole('button', { name: 'Guardar palabra' }));

  it('fills the word in from the RAE and saves it', async () => {
    rae = {
      status: 200,
      body: {
        data: {
          meanings: [
            {
              lemma: 'utopía',
              senses: [
                { category_labels: ['sustantivo femenino'], description: 'Plan ideal', examples: ['Es una utopía.'], synonyms: ['quimera', 'sueño'] },
                { category_labels: ['sustantivo femenino'], description: 'Sociedad futura' },
              ],
            },
          ],
        },
      },
    };
    await add();
    await fireEvent.changeText(screen.getByLabelText('Palabra'), 'utopia');
    await fireEvent.press(screen.getByRole('button', { name: 'Buscar en la RAE' }));
    expect(await screen.findByText('Sociedad futura')).toBeTruthy();
    await fireEvent.press(screen.getByText('Plan ideal'));
    expect(screen.getByLabelText('Palabra').props.value).toBe('utopía');
    expect(screen.getByLabelText('Significado').props.value).toBe('Plan ideal');
    expect(screen.getByLabelText('Sinónimos').props.value).toBe('quimera, sueño');
    await save();
    await waitFor(() => expect(screen).toHavePathname('/inicio/glosario'));
    expect(screen.getByText('Utopía')).toBeTruthy();
    expect(saved()).toEqual([
      expect.objectContaining({
        word: 'Utopía',
        meaning: 'Plan ideal',
        category: 'sustantivo',
        example: 'Es una utopía.',
        synonyms: ['quimera', 'sueño'],
        favorite: false,
      }),
    ]);
  });

  const burro = { status: 200, body: { data: { meanings: [{ lemma: 'burro, burra', senses: [{ description: 'Asno' }] }] } } };

  it('offers the suggestions of the RAE for a misspelt word and saves the chosen one', async () => {
    rae = { status: 404, body: { suggestions: ['curro', 'burro'] } };
    await add();
    await fireEvent.changeText(screen.getByLabelText('Palabra'), 'vurro');
    await fireEvent.press(screen.getByRole('button', { name: 'Buscar en la RAE' }));
    expect(await screen.findByText('«vurro» no está en el diccionario. ¿Querías decir…?')).toBeTruthy();
    rae = burro;
    await fireEvent.press(screen.getByRole('button', { name: 'burro' }));
    await fireEvent.press(await screen.findByText('Asno'));
    expect(screen.getByLabelText('Palabra').props.value).toBe('burro');
    await save();
    await waitFor(() => expect(saved().map((e) => e.word)).toEqual(['Burro']));
  });

  it('says so when it corrects a misspelt word by itself', async () => {
    await add();
    global.fetch = jest.fn((url: string) => {
      if (String(url).endsWith('/burro')) return Promise.resolve({ ok: true, status: 200, json: async () => burro.body });
      if (String(url).endsWith('/vurro'))
        return Promise.resolve({ ok: false, status: 404, json: async () => ({ suggestions: ['burro'] }) });
      return new Promise(() => {});
    }) as unknown as typeof fetch;
    await fireEvent.changeText(screen.getByLabelText('Palabra'), 'vurro');
    await fireEvent.press(screen.getByRole('button', { name: 'Buscar en la RAE' }));
    expect(await screen.findByText('«vurro» no está en el diccionario. Te mostramos «burro».')).toBeTruthy();
    expect(screen.getByText('Asno')).toBeTruthy();
  });

  it('can be written by hand when the RAE does not answer', async () => {
    rae = { status: 500, body: {} };
    await add();
    expect(screen.getByRole('button', { name: 'Guardar palabra' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Palabra'), 'serendipia');
    await fireEvent.press(screen.getByRole('button', { name: 'Buscar en la RAE' }));
    expect(await screen.findByText(/No se pudo consultar el diccionario/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Significado'), 'Hallazgo afortunado');
    await save();
    await waitFor(() => expect(saved().map((e) => e.word)).toEqual(['Serendipia']));
  });

  it('does not save a word twice', async () => {
    await add([efimero]);
    await fireEvent.changeText(screen.getByLabelText('Palabra'), 'EFÍMERO');
    await fireEvent.changeText(screen.getByLabelText('Significado'), 'Otro');
    await save();
    expect(await screen.findByText('Ya tienes esta palabra en tu glosario.')).toBeTruthy();
    expect(saved()).toHaveLength(1);
  });
});
