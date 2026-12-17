import { mainTitle, normalizeText, preferredIsbn, sameAuthor, sameBook, sameTitle } from '../../api/_bookMatch';
import { googleCategories, openLibraryCover, searchByTitle } from '../../api/_bookLookup';

describe('normalizeText', () => {
  it('drops case, accents and punctuation', () => {
    expect(normalizeText('  Cien Años de Soledad! ')).toBe('cien anos de soledad');
    expect(normalizeText('¿Quién es? — Él')).toBe('quien es el');
  });
});

describe('mainTitle', () => {
  it('drops the subtitle', () => {
    expect(mainTitle('El nombre del viento: Crónica del asesino de reyes')).toBe('el nombre del viento');
    expect(mainTitle('El nombre del viento (Crónica del asesino de reyes 1)')).toBe('el nombre del viento');
    expect(mainTitle('Dune - Edición ilustrada')).toBe('dune');
    expect(mainTitle('Rayuela')).toBe('rayuela');
  });
});

describe('sameTitle', () => {
  it('matches the same title, with or without subtitle', () => {
    expect(sameTitle('Cien años de soledad', 'CIEN AÑOS DE SOLEDAD')).toBe(true);
    expect(sameTitle('El nombre del viento', 'El nombre del viento: Crónica del asesino de reyes')).toBe(true);
  });

  it('does not match different titles', () => {
    expect(sameTitle('El nombre del viento', 'El temor de un hombre sabio')).toBe(false);
    expect(sameTitle('Dune', 'Dune Messiah')).toBe(false);
  });
});

describe('sameAuthor', () => {
  it('matches the same person written in another order or with initials', () => {
    expect(sameAuthor('García Márquez, Gabriel', 'Gabriel García Márquez')).toBe(true);
    expect(sameAuthor('J. K. Rowling', 'Rowling, J.K.')).toBe(true);
    expect(sameAuthor('Gabriel García Márquez', 'Gabriel García Márquez, Otro Traductor')).toBe(true);
  });

  it('does not match other people', () => {
    expect(sameAuthor('Stephen King', 'Patrick Rothfuss')).toBe(false);
    expect(sameAuthor('Ana de la Torre', 'Luis del Río')).toBe(false);
  });
});

describe('sameBook', () => {
  it('needs the same title and the same author', () => {
    const book = { title: 'Cien años de soledad', author: 'Gabriel García Márquez' };
    expect(sameBook(book, { title: 'Cien Años De Soledad', author: 'García Márquez, Gabriel' })).toBe(true);
    expect(sameBook(book, { title: 'Cien años de soledad', author: 'Otra Persona' })).toBe(false);
    expect(sameBook(book, { title: 'El amor en los tiempos del cólera', author: 'Gabriel García Márquez' })).toBe(false);
  });
});

describe('preferredIsbn', () => {
  it('prefers an ISBN of a Spanish-language publisher', () => {
    expect(preferredIsbn(['0060883286', '9788497592208', 'nonsense'])).toBe('9788497592208');
  });

  it('takes the first valid one otherwise, and null when there is none', () => {
    expect(preferredIsbn(['nonsense', '0060883286'])).toBe('9780060883287');
    expect(preferredIsbn(['nonsense'])).toBeNull();
    expect(preferredIsbn(undefined)).toBeNull();
  });
});

describe('searchByTitle', () => {
  const json = (body: unknown, ok = true) => Promise.resolve({ ok, status: ok ? 200 : 500, json: () => Promise.resolve(body) });
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  const volume = (title: string, language: string, isbn: string | null) => ({
    volumeInfo: {
      title,
      authors: ['Gabriel García Márquez'],
      language,
      pageCount: 471,
      publishedDate: '2007',
      industryIdentifiers: isbn ? [{ type: 'ISBN_13', identifier: isbn }] : [{ type: 'OTHER', identifier: 'X' }],
      categories: ['Fiction'],
    },
    id: `vol-${isbn}`,
  });

  it('asks Google Books by title and author, Spanish editions first, only those with ISBN', async () => {
    const urls: string[] = [];
    global.fetch = jest.fn((url: string) => {
      urls.push(url);
      if (url.includes('googleapis')) {
        return json({
          items: [
            volume('One Hundred Years of Solitude', 'en', '9780060883287'),
            volume('Cien años de soledad', 'es', null),
            volume('Cien años de soledad', 'es', '9788497592208'),
          ],
        });
      }
      return json({ docs: [] });
    }) as unknown as typeof fetch;

    const { candidates, certain } = await searchByTitle('Cien años de soledad', 'García Márquez, Gabriel');
    expect(certain).toBe(true);
    expect(decodeURIComponent(urls[0])).toContain('intitle:"Cien años de soledad"');
    expect(decodeURIComponent(urls[0])).toContain('inauthor:Márquez');
    expect(candidates.map((c) => [c.isbn, c.language])).toEqual([
      ['9788497592208', 'es'],
      ['9780060883287', 'en'],
    ]);
    expect(candidates[0]).toMatchObject({
      title: 'Cien años de soledad', pageCount: 471, publishedDate: '2007-01-01', source: 'google',
      categories: ['Fiction'], volumeId: 'vol-9788497592208',
    });
  });

  it('adds what Open Library knows', async () => {
    const urls: string[] = [];
    global.fetch = jest.fn((url: string) =>
      (urls.push(url), url).includes('googleapis')
        ? json({ totalItems: 0 })
        : json({
            docs: [
              {
                title: 'Cien años de soledad',
                author_name: ['Gabriel García Márquez'],
                isbn: ['0060883286', '9788497592208'],
                language: ['spa', 'eng'],
                number_of_pages_median: 432,
                first_publish_year: 1967,
                publisher: ['Sudamericana'],
                cover_i: 123,
                subject: ['Fiction', 'Magic realism', 7],
              },
            ],
          }),
    ) as unknown as typeof fetch;

    const { candidates, certain } = await searchByTitle('Cien años de soledad', 'Gabriel García Márquez');
    expect(certain).toBe(true);
    const asked = new URL(urls.find((u) => u.includes('openlibrary'))!).searchParams.get('q');
    expect(asked).toBe('title:"Cien años de soledad" author:Márquez');
    expect(candidates).toEqual([
      {
        title: 'Cien años de soledad',
        author: 'Gabriel García Márquez',
        isbn: '9788497592208',
        synopsis: null,
        pageCount: 432,
        publishedDate: '1967-01-01',
        publisher: null, // a publisher of the work, not necessarily of this edition
        language: 'es',
        coverUrl: 'https://covers.openlibrary.org/b/id/123-L.jpg',
        categories: ['Fiction', 'Magic realism'],
        source: 'openlibrary',
      },
    ]);
  });

  it('searches without quotes or fields when asked to be loose', async () => {
    const urls: string[] = [];
    global.fetch = jest.fn((url: string) => {
      urls.push(url);
      return json(url.includes('googleapis') ? { totalItems: 0 } : { docs: [] });
    }) as unknown as typeof fetch;
    await searchByTitle('Conquistar el cielo', 'Paolo Giordiano', { loose: true });
    const google = new URL(urls.find((u) => u.includes('googleapis'))!).searchParams.get('q');
    const openLibrary = new URL(urls.find((u) => u.includes('openlibrary'))!).searchParams.get('q');
    expect(google).toBe('Conquistar el cielo Giordiano');
    expect(openLibrary).toBe('Conquistar el cielo Giordiano');
  });

  it('is not certain when a catalogue could not be asked', async () => {
    global.fetch = jest.fn(() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
    expect(await searchByTitle('Rayuela', 'Julio Cortázar')).toEqual({ candidates: [], certain: false });
  });
});

describe('googleCategories', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('reads the full categories of a Google Books volume', async () => {
    const urls: string[] = [];
    global.fetch = jest.fn((url: string) => {
      urls.push(url);
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ volumeInfo: { categories: ['Fiction / Fantasy / Epic', 'Fiction / General'] } }),
      });
    }) as unknown as typeof fetch;
    expect(await googleCategories('abc 1')).toEqual(['Fiction / Fantasy / Epic', 'Fiction / General']);
    expect(urls[0]).toContain('googleapis.com/books/v1/volumes/abc%201');
  });

  it('answers an empty list when it cannot ask', async () => {
    global.fetch = jest.fn(() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
    expect(await googleCategories('abc')).toEqual([]);
  });
});

describe('openLibraryCover', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });
  const answer = (status: number) => {
    const urls: string[] = [];
    global.fetch = jest.fn((url: string) => {
      urls.push(url);
      return Promise.resolve({ ok: status < 400, status });
    }) as unknown as typeof fetch;
    return urls;
  };

  it('gives the cover of an ISBN when Open Library has it', async () => {
    const urls = answer(200);
    expect(await openLibraryCover('9788408057932')).toBe('https://covers.openlibrary.org/b/isbn/9788408057932-L.jpg');
    expect(urls[0]).toBe('https://covers.openlibrary.org/b/isbn/9788408057932-L.jpg?default=false');
  });

  it('answers null when it has none, and undefined when it could not be asked', async () => {
    answer(404);
    expect(await openLibraryCover('9788408057932')).toBeNull();
    answer(503);
    expect(await openLibraryCover('9788408057932')).toBeUndefined();
    global.fetch = jest.fn(() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
    expect(await openLibraryCover('9788408057932')).toBeUndefined();
  });
});
