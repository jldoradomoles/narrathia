import { readFileSync } from 'fs';
import type { Candidate } from '../../api/_bookLookup';
import { resolve } from 'path';
import {
  bookTypeOf, classify, coverOf, findColumns, GENRE_NAMES, genreSlugs, genresFromCategories, rowsToImport, STATUS,
} from '../../db/import-books-lib';

const candidate = (over: Partial<Candidate> = {}): Candidate => ({
  title: 'Cien años de soledad',
  author: 'Gabriel García Márquez',
  isbn: '9788497592208',
  synopsis: null,
  pageCount: 471,
  publishedDate: '2007-01-01',
  publisher: 'Debolsillo',
  language: 'es',
  coverUrl: null,
  categories: [] as string[],
  source: 'google' as const,
  ...over,
});

describe('findColumns', () => {
  it('finds the columns by their heading, in any order, case and accents', () => {
    expect(findColumns(['Género', 'TITULO', 'Autor o autora'])).toEqual({ title: 1, author: 2, genre: 0 });
  });

  it('also finds the columns added by the search', () => {
    const columns = findColumns(['Título', 'Autor', 'Géneros', 'ISBN', 'Estado', 'Editorial', 'Páginas', 'Año', 'Portada', 'Sinopsis', 'Idioma']);
    expect(columns).toMatchObject({ isbn: 3, status: 4, publisher: 5, pages: 6, year: 7, cover: 8, synopsis: 9, language: 10 });
  });

  it('says which required column is missing', () => {
    expect(() => findColumns(['Título', 'Género'])).toThrow('autor');
  });
});

describe('classify', () => {
  const row = { title: 'Cien años de soledad', author: 'García Márquez, Gabriel' };

  it('is sure when title and author match a candidate', () => {
    const other = candidate({ title: 'Otro libro', isbn: '9780060883287' });
    expect(classify(row, [other, candidate()])).toEqual({ status: STATUS.sure, match: candidate() });
  });

  it('is in doubt when only the title is close', () => {
    const close = candidate({ author: 'Otra Persona' });
    expect(classify(row, [close])).toEqual({ status: STATUS.doubtful, match: close });
    const longer = candidate({ title: 'Cien años de soledad y otros relatos', author: 'Otra Persona' });
    expect(classify(row, [longer])).toEqual({ status: STATUS.doubtful, match: longer });
  });

  it('is in doubt with an Open Library work by the same author: its title may be the original one', () => {
    const work = candidate({ title: 'One Hundred Years of Solitude', source: 'openlibrary' });
    expect(classify(row, [work])).toEqual({ status: STATUS.doubtful, match: work });
    expect(classify(row, [{ ...work, source: 'google' as const }])).toEqual({ status: STATUS.notFound });
  });

  it('finds nothing when no title is close', () => {
    expect(classify(row, [candidate({ title: 'Crónica de una muerte anunciada' })])).toEqual({ status: STATUS.notFound });
    expect(classify(row, [])).toEqual({ status: STATUS.notFound });
  });
});

describe('genreSlugs', () => {
  const genres = [
    { slug: 'ciencia-ficcion', name: 'Ciencia ficción' },
    { slug: 'novela-grafica', name: 'Novela gráfica' },
    { slug: 'fantasia', name: 'Fantasía' },
  ];

  it('accepts names or slugs, separated by commas, semicolons or slashes', () => {
    expect(genreSlugs('Ciencia Ficcion; fantasía / novela-grafica', genres)).toEqual({
      slugs: ['ciencia-ficcion', 'fantasia', 'novela-grafica'],
      unknown: [],
    });
  });

  it('reports the genres it does not know and ignores repeats and blanks', () => {
    expect(genreSlugs('Fantasía, fantasia, , Steampunk', genres)).toEqual({ slugs: ['fantasia'], unknown: ['Steampunk'] });
  });
});

describe('bookTypeOf', () => {
  it('follows the graphic genres', () => {
    expect(bookTypeOf(['fantasia'])).toBe('book');
    expect(bookTypeOf(['comic'])).toBe('comic');
    expect(bookTypeOf(['manhwa', 'fantasia'])).toBe('manga');
    expect(bookTypeOf(['novela-grafica'])).toBe('graphic_novel');
  });
});

describe('rowsToImport', () => {
  const genres = [{ slug: 'clasicos', name: 'Clásicos' }];
  const headings = ['Título', 'Autor', 'Género', 'ISBN', 'Editorial', 'Páginas', 'Año', 'Portada', 'Sinopsis', 'Idioma'];

  it('turns each row into a book, with the found data only when it has an ISBN', () => {
    const { books, problems } = rowsToImport(
      headings,
      [
        ['Cien años de soledad', 'Gabriel García Márquez', 'Clásicos', '978-84-9759-220-8', 'Debolsillo', '471', '2007', 'https://c/1.jpg', 'Macondo.', 'es'],
        ['Rayuela', 'Julio Cortázar', '', '', 'Una editorial dudosa', '600', '1963', '', '', ''],
      ],
      genres,
    );
    expect(problems).toEqual([]);
    expect(books).toEqual([
      {
        line: 2,
        title: 'Cien años de soledad',
        author: 'Gabriel García Márquez',
        type: 'book',
        isbn: '9788497592208',
        genres: ['clasicos'],
        publisher: 'Debolsillo',
        pageCount: 471,
        publishedDate: '2007-01-01',
        coverUrl: 'https://c/1.jpg',
        synopsis: 'Macondo.',
        language: 'es',
      },
      {
        line: 3,
        title: 'Rayuela',
        author: 'Julio Cortázar',
        type: 'book',
        isbn: null,
        genres: [],
        publisher: null,
        pageCount: null,
        publishedDate: null,
        coverUrl: null,
        synopsis: null,
        language: 'es',
      },
    ]);
  });

  it('reports rows without title or author, with a wrong ISBN or an unknown genre', () => {
    const { problems } = rowsToImport(
      headings,
      [
        ['', 'Alguien', '', '', '', '', '', '', '', ''],
        ['Libro', 'Alguien', '', '9788497592209', '', '', '', '', '', ''],
        ['Libro', 'Alguien', 'Steampunk', '', '', '', '', '', '', ''],
      ],
      genres,
    );
    expect(problems).toEqual([
      'Fila 2: falta el título o el autor.',
      'Fila 3: el ISBN «9788497592209» no es válido.',
      'Fila 4: género desconocido «Steampunk».',
    ]);
  });

  it('skips empty rows and repeated books', () => {
    const { books, repeated } = rowsToImport(
      headings,
      [
        ['Rayuela', 'Julio Cortázar', '', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', '', '', ''],
        ['RAYUELA', 'Cortázar, Julio', '', '', '', '', '', '', '', ''],
      ],
      genres,
    );
    expect(books.map((b) => b.line)).toEqual([2]);
    expect(repeated).toEqual(['Fila 4: repite la fila 2.']);
  });
});

describe('genresFromCategories', () => {
  it('turns Google Books categories into the app genres', () => {
    expect(genresFromCategories(['Fiction / Fantasy / Epic'])).toEqual(['fantasia']);
    expect(genresFromCategories(['Fiction / Science Fiction / Dystopian'])).toEqual(['ciencia-ficcion', 'distopia']);
    expect(genresFromCategories(['Fiction / Historical / General'])).toEqual(['novela-historica']);
    expect(genresFromCategories(['Self-Help / Personal Growth / Happiness'])).toEqual(['desarrollo-personal']);
    expect(genresFromCategories(['Biography & Autobiography / Personal Memoirs'])).toEqual(['autobiografia']);
    expect(genresFromCategories(['Biography & Autobiography / Historical'])).toEqual(['biografia']);
    expect(genresFromCategories(['Young Adult Fiction / Romance / General'])).toEqual(['romantica', 'juvenil']);
    expect(genresFromCategories(['History / Europe / Spain & Portugal'])).toEqual(['historia']);
    expect(genresFromCategories(['Science / Life Sciences / Microbiology'])).toEqual(['ciencia']);
  });

  it('reads Open Library subjects in English and Spanish, the most repeated first, at most three', () => {
    expect(
      genresFromCategories([
        'Fiction', 'Detective and mystery stories', 'Novela de misterio', 'Fiction, suspense', 'Rare books',
        'Barcelona (spain), fiction', 'Antiquarian booksellers in fiction',
      ]),
    ).toEqual(['misterio', 'thriller']);
    expect(genresFromCategories(['Poesía', 'Poetry', 'Ensayos', 'Humor', 'Viajes'])).toHaveLength(3);
  });

  it('uses Contemporánea only for fiction without anything more precise', () => {
    expect(genresFromCategories(['Fiction', 'Fiction / General'])).toEqual(['contemporanea']);
    expect(genresFromCategories(['Ficción'])).toEqual(['contemporanea']);
    expect(genresFromCategories(['Fiction', 'Fiction / Romance / Contemporary'])).toEqual(['romantica']);
  });

  it('does not take the history in historical fiction or the science in science fiction', () => {
    expect(genresFromCategories(['Fiction / Science Fiction / General'])).toEqual(['ciencia-ficcion']);
    expect(genresFromCategories(['Novela histórica'])).toEqual(['novela-historica']);
  });

  it('takes history in a work of fiction as historical fiction, and drops science there', () => {
    expect(genresFromCategories(['Fiction', 'Women', 'Social conditions', 'History'])).toEqual(['novela-historica']);
    expect(genresFromCategories(['Historia de España', 'Guerra civil española', 'History', 'Fiction'])).toEqual(['novela-historica']);
    expect(genresFromCategories(['Fiction', 'Science', 'Space'])).toEqual(['contemporanea']);
    expect(genresFromCategories(['Historia de España', 'History'])).toEqual(['historia']);
  });

  it('finds nothing in categories it does not know', () => {
    expect(genresFromCategories(['Rare books', 'Libros'])).toEqual([]);
    expect(genresFromCategories([])).toEqual([]);
  });

  it('only gives genres of the catalogue, with their names', () => {
    const schema = readFileSync(resolve(__dirname, '../../db/schema.sql'), 'utf-8');
    const inSchema = [...schema.matchAll(/\('([a-z-]+)',\s*'([^']+)'\)/g)].map(([, slug, name]) => [slug, name]);
    for (const entry of Object.entries(GENRE_NAMES)) expect(inSchema).toContainEqual(entry);
  });
});

describe('rowsToImport with what the search found', () => {
  const headings = ['Título', 'Autor', 'Género', 'ISBN', 'Título encontrado', 'Autor encontrado'];

  it('takes the found title and author when they are the same book, for rows with ISBN', () => {
    const { books } = rowsToImport(
      headings,
      [
        ['Bajo el sol de kenia', 'Bárbara Wood', '', '9788497592208', 'Bajo el sol de Kenia', 'Barbara Wood'],
        ['El nombre del viento', 'Patrick Rothfuss', '', '9788401352348', 'The Name of the Wind', 'Patrick Rothfuss'],
        ['Rayuela', 'Julio Cortázar', '', '', 'Rayuela', 'Julio Cortázar (ed.)'],
      ],
      [],
    );
    expect(books.map((b) => [b.title, b.author])).toEqual([
      ['Bajo el sol de Kenia', 'Barbara Wood'],
      ['El nombre del viento', 'Patrick Rothfuss'],
      ['Rayuela', 'Julio Cortázar'],
    ]);
  });

  it('drops what the found title adds (a prize, the series, the edition) when the Excel title did not have it', () => {
    const { books } = rowsToImport(
      headings,
      [
        ['Algún día hoy', 'Ángela Becerra', '', '9788408057932', 'Algún Día, Hoy: Premio Fernando Lara de Novela 2019', 'Angela Becerra'],
        ['Atlas. La historia de Pa Salt', 'Lucinda Riley', '', '9788401352348', 'Atlas. La historia de Pa Salt (Las Siete Hermanas 8)', 'Lucinda Riley, Harry Whittaker'],
        ['Mater dolorosa: la idea de España', 'José Álvarez Junco', '', '9788497592208', 'Mater dolorosa: La idea de España en el siglo XIX', 'José Álvarez Junco'],
      ],
      [],
    );
    expect(books.map((b) => b.title)).toEqual([
      'Algún Día, Hoy',
      'Atlas. La historia de Pa Salt',
      'Mater dolorosa: La idea de España en el siglo XIX',
    ]);
  });

  it('leaves out the rows without genre when asked, to import them later with it', () => {
    const { books, withoutGenre } = rowsToImport(
      ['Título', 'Autor', 'Género'],
      [
        ['Rayuela', 'Julio Cortázar', 'Clásicos'],
        ['Majareta', 'Juan Miguel Gil', ''],
      ],
      [{ slug: 'clasicos', name: 'Clásicos' }],
      { requireGenre: true },
    );
    expect(books.map((b) => b.title)).toEqual(['Rayuela']);
    expect(withoutGenre).toEqual(['Fila 3: Majareta · Juan Miguel Gil']);
  });
});

describe('coverOf', () => {
  const book = { title: 'Cien años de soledad', author: 'Gabriel García Márquez' };

  it('takes the cover of another edition of the same book, Google first', () => {
    const found = [
      candidate({ title: 'Otro libro', coverUrl: 'https://other/1.jpg' }),
      candidate({ source: 'openlibrary', coverUrl: 'https://covers.openlibrary.org/b/id/1-L.jpg' }),
      candidate({ coverUrl: 'https://books.google.com/2.jpg' }),
    ];
    expect(coverOf(book, found)).toBe('https://books.google.com/2.jpg');
  });

  it('gives null when no edition of the same book has one', () => {
    expect(coverOf(book, [candidate({ coverUrl: null }), candidate({ author: 'Otra Persona', coverUrl: 'https://x/1.jpg' })])).toBeNull();
  });
});
