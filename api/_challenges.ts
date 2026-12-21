// Progress of the challenges of the Retos tab, worked out from the reader's own data.

/** The board only holds 'todos'; retired challenges have no audience. */
export type ChallengeAudience = 'todos';
export type NarraTier = 'bronce' | 'plata' | 'oro';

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
  /** Coin of the reward (`narra_tier`). */
  tier: NarraTier;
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
  /** Messages and comments in the global forum. */
  forumPosts: { total: number; month: number };
  /** Books the reader picked for each manual challenge, in its current period. */
  manual: Record<string, number>;
};

/** Narras for each finished book and for each day with a message or comment in the forum or a club. */
export const NARRAS_PER_BOOK = 1;
export const NARRAS_PER_ACTIVE_DAY = 1;

/** Characters of text a review needs to count for a challenge: a rating alone is not a review. */
export const MIN_REVIEW_LENGTH = 20;

/** A genre is one the reader does not usually pick if they have not finished a book of it in these months. */
const NEW_GENRE_MONTHS = 6;

/** The challenges whose completions earn the «Explorador» and «Crítico» badges. */
export const EXPLORER_SLUG = 'mensual-explorador';
export const CRITIC_SLUG = 'mensual-critico';

/** The period a completion is recorded in: the month for monthly challenges, '' for the rest. */
export function periodOf(challenge: Pick<BoardChallenge, 'isMonthly'>, month: string): string {
  return challenge.isMonthly ? month : '';
}

/** The day ('YYYY-MM-DD') `months` before `day`: the same day, or the month's last. */
function monthsBefore(day: string, months: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 - months, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, lastDay));
  return first.toISOString().slice(0, 10);
}

/** Books of `window` with a genre of none of the books finished in the NEW_GENRE_MONTHS before (undated ones are not recent). */
function newGenreBooks(all: FinishedBook[], window: FinishedBook[]): number {
  return window.filter((book) => {
    const day = book.endDate;
    if (day === null) return false;
    const since = monthsBefore(day, NEW_GENRE_MONTHS);
    const recent = all.filter((b) => b.bookId !== book.bookId && b.endDate !== null && b.endDate >= since && b.endDate < day);
    return book.genres.some((g) => !recent.some((b) => b.genres.includes(g)));
  }).length;
}

/** How far the reader is in a challenge, in the units of its target (books, pages, genres…). */
export function challengeProgress(challenge: BoardChallenge, stats: ReaderStats, month: string): number {
  const books = challenge.isMonthly
    ? stats.finished.filter((b) => b.endDate?.startsWith(`${month}-`))
    : stats.finished;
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
    case 'forum_posts':
      return pick(stats.forumPosts);
    case 'manual':
      return stats.manual[challenge.id] ?? 0;
    default:
      return 0;
  }
}
