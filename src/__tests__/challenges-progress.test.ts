import { challengeProgress, periodOf, type BoardChallenge, type ReaderStats } from '../../api/_challenges';

const base: BoardChallenge = {
  id: 'c1',
  slug: 'x',
  title: 'Reto',
  description: null,
  type: 'books_count',
  targetValue: 3,
  genreSlugs: null,
  audience: 'todos',
  isMonthly: false,
  art: null,
  reward: 2,
};

const stats: ReaderStats = {
  finished: [
    { bookId: 'b1', endDate: '2026-10-02', pageCount: 300, genres: ['fantasia'], inClub: false },
    { bookId: 'b2', endDate: '2026-12-03', pageCount: 200, genres: ['fantasia', 'aventuras'], inClub: true },
    { bookId: 'b3', endDate: '2026-12-10', pageCount: null, genres: ['novela-historica'], inClub: false },
    { bookId: 'b4', endDate: null, pageCount: 100, genres: ['misterio'], inClub: false },
  ],
  reviews: { total: 4, month: 1 },
  clubPosts: { total: 6, month: 2 },
  manual: { c1: 1 },
};

const MONTH = '2026-12';
const progress = (c: Partial<BoardChallenge>) => challengeProgress({ ...base, ...c }, stats, MONTH);

describe('challengeProgress', () => {
  it('counts finished books, all time or in the month', () => {
    expect(progress({ type: 'books_count' })).toBe(4);
    expect(progress({ type: 'books_count', isMonthly: true })).toBe(2);
  });

  it('adds up pages, a missing page count being 0', () => {
    expect(progress({ type: 'pages_count' })).toBe(600);
  });

  it('counts distinct genres', () => {
    expect(progress({ type: 'genre_variety' })).toBe(4);
  });

  it('counts books in the chosen genres', () => {
    expect(progress({ type: 'genre_books', genreSlugs: ['novela-historica', 'biografia'] })).toBe(1);
  });

  it('counts books with a genre the reader had not finished before', () => {
    // b2 brings «aventuras» (fantasy was already read in b1); b3 brings novela histórica.
    expect(progress({ type: 'new_genre', isMonthly: true })).toBe(2);
    // All time: b1 (first book), b2, b3 and b4 (misterio, undated so counted as old but still a first).
    expect(progress({ type: 'new_genre' })).toBe(4);
  });

  it('counts club books, reviews, club posts and manual picks', () => {
    expect(progress({ type: 'club_books' })).toBe(1);
    expect(progress({ type: 'reviews_count' })).toBe(4);
    expect(progress({ type: 'reviews_count', isMonthly: true })).toBe(1);
    expect(progress({ type: 'club_posts' })).toBe(6);
    expect(progress({ type: 'manual' })).toBe(1);
    expect(progress({ type: 'manual', id: 'other' })).toBe(0);
  });

  it('gives 0 for kinds the board does not track', () => {
    expect(progress({ type: 'streak_days' })).toBe(0);
  });
});

describe('periodOf', () => {
  it('is the month for monthly challenges and empty otherwise', () => {
    expect(periodOf({ isMonthly: true }, MONTH)).toBe('2026-12');
    expect(periodOf({ isMonthly: false }, MONTH)).toBe('');
  });
});
