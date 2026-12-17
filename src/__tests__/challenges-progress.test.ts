import {
  challengeProgress,
  MAX_CHALLENGE_DESCRIPTION,
  MAX_CHALLENGE_TITLE,
  periodOf,
  userChallengeDescription,
  userChallengeEnd,
  userChallengeReward,
  validateUserChallenge,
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
  startsOn: null,
  endsOn: null,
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

describe('challenges with dates (community)', () => {
  it('counts only books finished between the start and the end, both included', () => {
    const windowed = { startsOn: '2026-12-03', endsOn: '2026-12-10' };
    expect(progress({ type: 'books_count', ...windowed })).toBe(2);
    expect(progress({ type: 'books_count', startsOn: '2026-12-04', endsOn: '2027-03-04' })).toBe(1);
  });
});

describe('userChallengeReward', () => {
  it('gives one Narra per five of the target, at least one', () => {
    expect(userChallengeReward(1)).toBe(1);
    expect(userChallengeReward(4)).toBe(1);
    expect(userChallengeReward(5)).toBe(1);
    expect(userChallengeReward(10)).toBe(2);
    expect(userChallengeReward(50)).toBe(10);
  });
});

describe('userChallengeEnd', () => {
  it('adds whole months, keeping the day when it exists', () => {
    expect(userChallengeEnd('2026-12-15', 1)).toBe('2027-01-15');
    expect(userChallengeEnd('2026-12-15', 3)).toBe('2027-03-15');
    expect(userChallengeEnd('2026-11-30', 3)).toBe('2027-02-28');
  });
});

describe('validateUserChallenge', () => {
  const good = { title: '  Fantasía a tope ', description: '', type: 'genre_books', targetValue: 10, genreSlugs: ['fantasia'], months: 2 };

  it('accepts and tidies a valid challenge', () => {
    expect(validateUserChallenge(good)).toEqual({
      ok: true,
      value: { title: 'Fantasía a tope', description: null, type: 'genre_books', targetValue: 10, genreSlugs: ['fantasia'], months: 2, imageUrl: null },
    });
    expect(validateUserChallenge({ ...good, type: 'genre_variety', targetValue: 6, genreSlugs: ['x'] })).toMatchObject({
      ok: true,
      value: { type: 'genre_variety', genreSlugs: null },
    });
  });

  it.each([
    ['a short title', { title: 'ab' }],
    ['a long title', { title: 'x'.repeat(MAX_CHALLENGE_TITLE + 1) }],
    ['a long description', { description: 'x'.repeat(MAX_CHALLENGE_DESCRIPTION + 1) }],
    ['another type', { type: 'books_count' }],
    ['no genres', { genreSlugs: [] }],
    ['too many genres', { genreSlugs: ['a', 'b', 'c', 'd'] }],
    ['a target of 0', { targetValue: 0 }],
    ['a huge target', { targetValue: 51 }],
    ['one distinct genre', { type: 'genre_variety', targetValue: 1 }],
    ['four months', { months: 4 }],
    ['a broken number', { targetValue: 2.5 }],
    ['an image from elsewhere', { imageUrl: 'https://example.com/challenge/a.jpg' }],
    ['an image uploaded for something else', { imageUrl: 'https://abc.public.blob.vercel-storage.com/avatar/a.jpg' }],
  ])('refuses %s', (_label, change) => {
    expect(validateUserChallenge({ ...good, ...change }).ok).toBe(false);
  });
});

describe('userChallengeDescription', () => {
  it('says the rule in words', () => {
    expect(userChallengeDescription('genre_books', 1, ['Terror'])).toBe('Lee 1 libro de Terror.');
    expect(userChallengeDescription('genre_books', 10, ['Fantasía', 'Terror', 'Misterio'])).toBe(
      'Lee 10 libros de Fantasía, Terror o Misterio.',
    );
    expect(userChallengeDescription('genre_variety', 6, [])).toBe('Lee libros de 6 géneros distintos.');
  });
});
