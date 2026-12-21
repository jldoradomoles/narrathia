import { lookupWord, RaeError } from '@/api/rae';

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});

const answer = (status: number, body: unknown) => {
  global.fetch = jest.fn(async () => ({ ok: status === 200, status, json: async () => body })) as unknown as typeof fetch;
};

describe('lookupWord', () => {
  it('turns every sense into a meaning with its category, example and synonyms', async () => {
    answer(200, {
      ok: true,
      data: {
        word: 'efímero',
        meanings: [
          {
            lemma: 'efímero, efímera',
            senses: [
              {
                category_labels: ['adjetivo'],
                description: 'Pasajero, de corta duración',
                examples: ['Está cansado de relaciones efímeras.', 'Otro.'],
                synonyms: ['pasajero, pasajera', 'fugaz', 'breve', 'temporal', 'corto, corta', 'caduco, caduca'],
              },
              { category_labels: ['sustantivo femenino'], description: 'Insecto' },
              { category_labels: ['adjetivo'], description: '' },
            ],
          },
        ],
      },
    });
    expect(await lookupWord('  Efímero ')).toEqual({
      senses: [
        {
          word: 'efímero',
          meaning: 'Pasajero, de corta duración',
          category: 'adjetivo',
          example: 'Está cansado de relaciones efímeras.',
          synonyms: ['pasajero', 'fugaz', 'breve', 'temporal', 'corto'],
        },
        { word: 'efímero', meaning: 'Insecto', category: 'sustantivo', example: '', synonyms: [] },
      ],
      suggestions: [],
      corrected: null,
    });
    expect((global.fetch as jest.Mock).mock.calls[0][0]).toBe('https://rae-api.com/api/words/ef%C3%ADmero');
  });

  // Answers each word with what the RAE API would say; words that are not listed are not found.
  const dictionary = (words: Record<string, { status: number; body: unknown }>) => {
    global.fetch = jest.fn(async (url: string) => {
      const { status, body } = words[decodeURIComponent(url.split('/').pop()!)] ?? { status: 404, body: { suggestions: null } };
      return { ok: status === 200, status, json: async () => body };
    }) as unknown as typeof fetch;
  };
  const notFound = (suggestions: string[]) => ({ status: 404, body: { ok: false, error: 'NOT_FOUND', suggestions } });
  const found = (lemma: string) => ({
    status: 200,
    body: { data: { meanings: [{ lemma, senses: [{ description: `Significado de ${lemma}` }] }] } },
  });

  it('gives the suggestions of a misspelt word when there are several', async () => {
    dictionary({ vurro: notFound(['curro', 'burro']) });
    expect(await lookupWord('vurro')).toEqual({ senses: [], suggestions: ['curro', 'burro'], corrected: null });
    expect(await lookupWord('zzz')).toEqual({ senses: [], suggestions: [], corrected: null });
  });

  it('corrects the word by itself with a single suggestion, or one that only differs in accents', async () => {
    dictionary({
      zanaoria: notFound(['zanahoria']),
      zanahoria: found('zanahoria'),
      arbol: notFound(['arcón', 'árbol']),
      árbol: found('árbol'),
    });
    expect(await lookupWord('zanaoria')).toMatchObject({ corrected: 'zanahoria', senses: [{ word: 'zanahoria' }] });
    expect(await lookupWord('arbol')).toMatchObject({ corrected: 'árbol', senses: [{ word: 'árbol' }] });
  });

  it('keeps the suggestion when the corrected word cannot be looked up', async () => {
    dictionary({ zanaoria: notFound(['zanahoria']), zanahoria: { status: 429, body: {} } });
    expect(await lookupWord('zanaoria')).toEqual({ senses: [], suggestions: ['zanahoria'], corrected: null });
  });

  it('tells the usage limit from other failures', async () => {
    answer(429, {});
    await expect(lookupWord('sol')).rejects.toMatchObject({ limited: true });
    answer(500, {});
    await expect(lookupWord('sol')).rejects.toMatchObject({ limited: false });
    global.fetch = jest.fn(() => Promise.reject(new TypeError('offline'))) as unknown as typeof fetch;
    await expect(lookupWord('sol')).rejects.toBeInstanceOf(RaeError);
  });
});
