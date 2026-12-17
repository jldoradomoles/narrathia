// Progress of the challenges of the Retos tab, worked out from the reader's own data.

import { isUploadedImage } from './_uploads';

export type ChallengeAudience = 'todos' | 'expertos' | 'club' | 'comunidad';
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
  /** 'YYYY-MM-DD' days, both included, of a challenge created by a reader; null for Narrathia's own. */
  startsOn: string | null;
  endsOn: string | null;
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
  const { startsOn, endsOn } = challenge;
  const books = challenge.isMonthly
    ? stats.finished.filter((b) => b.endDate?.startsWith(`${month}-`))
    : startsOn && endsOn
      ? stats.finished.filter((b) => b.endDate !== null && b.endDate >= startsOn && b.endDate <= endsOn)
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
    case 'manual':
      return stats.manual[challenge.id] ?? 0;
    default:
      return 0;
  }
}

// ─── Challenges created by readers (the «Comunidad» chip) ────────────────────

/** The kinds of challenge a reader may create, with the target each one allows. */
export const USER_CHALLENGE_TYPES = {
  genre_books: { min: 1, max: 50 },
  genre_variety: { min: 2, max: 20 },
} as const;
export type UserChallengeType = keyof typeof USER_CHALLENGE_TYPES;

export const MIN_CHALLENGE_TITLE = 3;
export const MAX_CHALLENGE_TITLE = 80;
export const MAX_CHALLENGE_DESCRIPTION = 300;
/** Genres a «libros de un género» challenge may name. */
export const MAX_CHALLENGE_GENRES = 3;
/** A reader's challenge lasts 1 to this many months. */
export const MAX_CHALLENGE_MONTHS = 3;

/** Narras of a reader's challenge: one for every five of its target (each genre counts as a book), at least one. */
export function userChallengeReward(target: number): number {
  return Math.max(1, Math.floor(target / 5));
}

/** The last day ('YYYY-MM-DD') of a challenge that starts on `start` and lasts `months` (same day, or the month's last). */
export function userChallengeEnd(start: string, months: number): string {
  const [y, m, d] = start.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, lastDay));
  return first.toISOString().slice(0, 10);
}

export type UserChallengeInput = {
  title: string;
  description: string | null;
  type: UserChallengeType;
  targetValue: number;
  /** Only for genre_books. */
  genreSlugs: string[] | null;
  months: number;
  /** A picture uploaded for challenges (POST /api/uploads, kind `challenge`), or null for the illustration. */
  imageUrl: string | null;
};

/** Checks a reader's new challenge and tidies it (trimmed texts, empty description → null). */
export function validateUserChallenge(body: unknown): { ok: true; value: UserChallengeInput } | { ok: false; error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  const title = typeof b.title === 'string' ? b.title.trim() : '';
  if (title.length < MIN_CHALLENGE_TITLE || title.length > MAX_CHALLENGE_TITLE)
    return { ok: false, error: `title must have ${MIN_CHALLENGE_TITLE} to ${MAX_CHALLENGE_TITLE} characters` };
  const description = typeof b.description === 'string' ? b.description.trim() : '';
  if (description.length > MAX_CHALLENGE_DESCRIPTION)
    return { ok: false, error: `description must have at most ${MAX_CHALLENGE_DESCRIPTION} characters` };
  const type = b.type as UserChallengeType;
  if (!Object.prototype.hasOwnProperty.call(USER_CHALLENGE_TYPES, type))
    return { ok: false, error: `type must be one of: ${Object.keys(USER_CHALLENGE_TYPES).join(', ')}` };
  const { min, max } = USER_CHALLENGE_TYPES[type];
  const target = b.targetValue;
  if (typeof target !== 'number' || !Number.isInteger(target) || target < min || target > max)
    return { ok: false, error: `targetValue must be a whole number from ${min} to ${max}` };
  let genreSlugs: string[] | null = null;
  if (type === 'genre_books') {
    const slugs = Array.isArray(b.genreSlugs) ? [...new Set(b.genreSlugs.filter((g): g is string => typeof g === 'string'))] : [];
    if (slugs.length < 1 || slugs.length > MAX_CHALLENGE_GENRES)
      return { ok: false, error: `genreSlugs must name 1 to ${MAX_CHALLENGE_GENRES} genres` };
    genreSlugs = slugs;
  }
  const months = b.months;
  if (typeof months !== 'number' || !Number.isInteger(months) || months < 1 || months > MAX_CHALLENGE_MONTHS)
    return { ok: false, error: `months must be 1 to ${MAX_CHALLENGE_MONTHS}` };
  const rawImage = b.imageUrl ?? null;
  if (rawImage !== null && !(typeof rawImage === 'string' && isUploadedImage(rawImage, 'challenge')))
    return { ok: false, error: 'imageUrl must be an image uploaded for challenges' };
  const imageUrl = rawImage as string | null;
  return { ok: true, value: { title, description: description || null, type, targetValue: target, genreSlugs, months, imageUrl } };
}

/** The rule of a reader's challenge in words, used when its creator writes no description. */
export function userChallengeDescription(type: UserChallengeType, target: number, genreNames: string[]): string {
  if (type === 'genre_variety') return `Lee libros de ${target} géneros distintos.`;
  const names =
    genreNames.length > 1 ? `${genreNames.slice(0, -1).join(', ')} o ${genreNames[genreNames.length - 1]}` : (genreNames[0] ?? '');
  return `Lee ${target} ${target === 1 ? 'libro' : 'libros'} de ${names}.`;
}
