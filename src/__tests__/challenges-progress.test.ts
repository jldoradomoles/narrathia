import {
  challengeProgress,
  periodOf,
  type BoardChallenge,
  type ReaderStats,
} from '../../api/_challenges';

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
  tier: 'bronce',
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
  forumPosts: { total: 9, month: 3 },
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

  describe('new_genre', () => {
    const monthly = (finished: ReaderStats['finished']) =>
      challengeProgress({ ...base, type: 'new_genre', isMonthly: true }, { ...stats, finished }, MONTH);
    const book = (bookId: string, endDate: string | null, genres: string[]) => ({ bookId, endDate, pageCount: null, genres, inClub: false });

    it('counts books with a genre not read in the six months before', () => {
      // b2 brings «aventuras» (fantasy was read in October); b3 brings novela histórica.
      expect(progress({ type: 'new_genre', isMonthly: true })).toBe(2);
      expect(monthly([book('a', '2026-10-02', ['terror']), book('b', '2026-12-05', ['terror'])])).toBe(0);
    });

    it('counts a genre again once six months have gone by', () => {
      expect(monthly([book('a', '2026-06-04', ['terror']), book('b', '2026-12-05', ['terror'])])).toBe(1);
      expect(monthly([book('a', '2026-06-05', ['terror']), book('b', '2026-12-05', ['terror'])])).toBe(0);
    });

    it('does not take undated books as recent, nor count books without genres', () => {
      expect(monthly([book('a', null, ['terror']), book('b', '2026-12-05', ['terror'])])).toBe(1);
      expect(monthly([book('b', '2026-12-05', [])])).toBe(0);
    });

    it('keeps the day inside shorter months', () => {
      // Six months before 31 August is the last day of February.
      const august = (end: string) =>
        challengeProgress({ ...base, type: 'new_genre', isMonthly: true },
          { ...stats, finished: [book('a', end, ['terror']), book('b', '2026-08-31', ['terror'])] }, '2026-08');
      expect(august('2026-02-28')).toBe(0);
      expect(august('2026-02-27')).toBe(1);
    });
  });

  it('counts club books, reviews, club posts and manual picks', () => {
    expect(progress({ type: 'club_books' })).toBe(1);
    expect(progress({ type: 'reviews_count' })).toBe(4);
    expect(progress({ type: 'reviews_count', isMonthly: true })).toBe(1);
    expect(progress({ type: 'club_posts' })).toBe(6);
    expect(progress({ type: 'forum_posts' })).toBe(9);
    expect(progress({ type: 'forum_posts', isMonthly: true })).toBe(3);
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
