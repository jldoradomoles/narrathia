import { booksOfGenre, libraryGenres } from '@/lib/libraryGenres';
import type { UserBook } from '@/api/userBooks';

const entry = (n: number, status: UserBook['status'], genres?: string[]): UserBook => ({
  id: `ub${n}`,
  status,
  book: { id: `b${n}`, title: `Libro ${n}`, genres },
});

const NAMES = [
  { id: 1, slug: 'aventuras', name: 'Aventuras' },
  { id: 2, slug: 'ciencia-ficcion', name: 'Ciencia ficción' },
  { id: 3, slug: 'terror', name: 'Terror' },
  { id: 4, slug: 'ensayo', name: 'Ensayo' },
  { id: 5, slug: 'fantasia', name: 'Fantasía' },
];

describe('libraryGenres', () => {
  it('lists the genres of the books the user wants, is reading or has read, by name, once each', () => {
    const genres = libraryGenres(
      [
        entry(1, 'finished', ['terror', 'aventuras']),
        entry(2, 'reading', ['ciencia-ficcion']),
        entry(3, 'want', ['aventuras']),
      ],
      NAMES,
    );
    expect(genres).toEqual([
      { slug: 'aventuras', name: 'Aventuras' },
      { slug: 'ciencia-ficcion', name: 'Ciencia ficción' },
      { slug: 'terror', name: 'Terror' },
    ]);
  });

  it('leaves out the genres that only abandoned books have', () => {
    const genres = libraryGenres([entry(1, 'abandoned', ['ensayo']), entry(2, 'want', ['fantasia'])], NAMES);
    expect(genres.map((g) => g.slug)).toEqual(['fantasia']);
  });

  it('copes with books without genres and with genres whose name is unknown', () => {
    const genres = libraryGenres([entry(1, 'want'), entry(2, 'finished', ['novela-negra'])], undefined);
    expect(genres).toEqual([{ slug: 'novela-negra', name: 'Novela negra' }]);
  });
});

describe('booksOfGenre', () => {
  it('keeps the books of that genre that are not abandoned', () => {
    const books = booksOfGenre(
      [entry(1, 'finished', ['terror']), entry(2, 'abandoned', ['terror']), entry(3, 'want', ['fantasia'])],
      'terror',
    );
    expect(books.map((e) => e.id)).toEqual(['ub1']);
  });
});
