// Progress of the challenges of the Retos tab, worked out from the reader's own data.

export type ChallengeAudience = 'todos' | 'expertos' | 'club';

/** A challenge shown in the Retos tab (a row of `challenges` with an audience). */
export type BoardChallenge = {
  id: string;
  slug: string | null;
  title: string;
  description: string | null;
  type: string;
  targetValue: number;
  genreSlugs: string[] | null;
  audience: ChallengeAudience;
  isMonthly: boolean;
  art: string | null;
  /** Narras earned when it is completed (`narra_quantity`). */
  reward: number;
};

/** A book the reader finished. `endDate` is 'YYYY-MM-DD', or null when they did not say when. */
export type FinishedBook = {
  bookId: string;
  endDate: string | null;
  pageCount: number | null;
  genres: string[];
  /** The book was read in one of the reader's clubs. */
  inClub: boolean;
};

export type ReaderStats = {
  finished: FinishedBook[];
  reviews: { total: number; month: number };
  clubPosts: { total: number; month: number };
  /** Books the reader picked for each manual challenge, in its current period. */
  manual: Record<string, number>;
};

/** Narras for each finished book and for each day with a message or comment in the forum or a club. */
export const NARRAS_PER_BOOK = 1;
export const NARRAS_PER_ACTIVE_DAY = 1;

/** The period a completion is recorded in: the month for monthly challenges, '' for the rest. */
export function periodOf(challenge: Pick<BoardChallenge, 'isMonthly'>, month: string): string {
  return challenge.isMonthly ? month : '';
}

/** Undated books count as finished before any dated one. */
const before = (a: string | null, b: string | null) => (b === null ? false : a === null || a < b);

/** Books of `window` that bring a genre the reader had not finished in an earlier book. */
function newGenreBooks(all: FinishedBook[], window: FinishedBook[]): number {
  return window.filter((book) =>
    book.genres.some(
      (g) => !all.some((other) => other.bookId !== book.bookId && before(other.endDate, book.endDate) && other.genres.includes(g)),
    ),
  ).length;
}

/** How far the reader is in a challenge, in the units of its target (books, pages, genres…). */
export function challengeProgress(challenge: BoardChallenge, stats: ReaderStats, month: string): number {
  const books = challenge.isMonthly ? stats.finished.filter((b) => b.endDate?.startsWith(`${month}-`)) : stats.finished;
  const pick = (figure: { total: number; month: number }) => (challenge.isMonthly ? figure.month : figure.total);
  switch (challenge.type) {
    case 'books_count':
      return books.length;
    case 'pages_count':
      return books.reduce((sum, b) => sum + (b.pageCount ?? 0), 0);
    case 'genre_variety':
      return new Set(books.flatMap((b) => b.genres)).size;
    case 'genre_books': {
      const wanted = challenge.genreSlugs ?? [];
      return books.filter((b) => b.genres.some((g) => wanted.includes(g))).length;
    }
    case 'new_genre':
      return newGenreBooks(stats.finished, books);
    case 'club_books':
      return books.filter((b) => b.inClub).length;
    case 'reviews_count':
      return pick(stats.reviews);
    case 'club_posts':
      return pick(stats.clubPosts);
    case 'manual':
      return stats.manual[challenge.id] ?? 0;
    default:
      return 0;
  }
}
