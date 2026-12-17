import { useApiGet } from './client';

export type BookType = 'book' | 'comic' | 'manga' | 'graphic_novel';
type GenreRef = { slug: string; name: string };

/** A book as GET /api/books lists it. avgRating is a NUMERIC column, so it arrives as a string. */
export type BookSummary = {
  id: string;
  title: string;
  author: string;
  type: BookType;
  coverUrl: string | null;
  avgRating: string | number | null;
  ratingCount: number;
  genres: GenreRef[];
};

export type BookDetail = BookSummary & {
  synopsis: string | null;
  pageCount: number | null;
  /** A DATE column, sent as an ISO date or timestamp. */
  publishedDate: string | null;
};

export type BookPage = { items: BookSummary[]; total: number; limit: number; offset: number };

export type BookFilters = {
  q?: string;
  genre?: string;
  type?: BookType;
  sort?: 'title' | 'rating' | 'popular' | 'recent';
  limit?: number;
};

/** Path of GET /api/books with the filters that are set. */
export function bookQuery(filters: BookFilters): string {
  const params = Object.entries(filters)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
  return `/api/books?${params.join('&')}`;
}

/** Lists catalogue books. */
export function useBooks(filters: BookFilters) {
  return useApiGet<BookPage>(bookQuery(filters));
}

/** Loads one catalogue book. */
export function useBook(id: string) {
  return useApiGet<BookDetail>(`/api/books/${encodeURIComponent(id)}`);
}

/** The book's average rating as a number, or null if nobody has rated it. */
export function ratingOf(avg: BookSummary['avgRating']): number | null {
  if (avg === null || avg === undefined) return null;
  const n = Number(avg);
  return Number.isFinite(n) && n > 0 ? n : null;
}

// The cover gradients of the design (references/Narrathia App Móvil.html).
const COVER_GRADIENTS: readonly (readonly [string, string, ...string[]])[] = [
  ['#8B1838', '#C04070', '#E87898'],
  ['#4A6090', '#8AACDC'],
  ['#406040', '#80A860'],
  ['#1A3058', '#3A6090', '#7AAAD0'],
  ['#306040', '#58A060', '#90C870'],
  ['#4A1838', '#8A3060'],
  ['#182840', '#3A6090'],
];

/** A placeholder cover gradient, stable for each book, for books without a cover image. */
export function coverColors(id: string): readonly [string, string, ...string[]] {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return COVER_GRADIENTS[Math.abs(hash) % COVER_GRADIENTS.length];
}

export type Review = {
  id: string;
  rating: number;
  body: string | null;
  createdAt: string;
  user: { id: string; username: string; displayName: string; avatarUrl: string | null };
};

export type ReviewPage = { items: Review[]; total: number; limit: number; offset: number };

/**
 * Loads a book's latest reviews, newest first. With `withText` only the ones with a written
 * opinion count, not those that are just a star rating.
 */
export function useBookReviews(bookId: string, { limit, withText }: { limit: number; withText?: boolean }) {
  const text = withText ? '&withText=true' : '';
  return useApiGet<ReviewPage>(`/api/reviews?bookId=${encodeURIComponent(bookId)}${text}&limit=${limit}`);
}

/** What a public catalogue knows about an ISBN (GET /api/books/isbn/:isbn). */
export type FoundBook = {
  title: string;
  author: string;
  synopsis: string | null;
  pageCount: number | null;
  /** 'YYYY-MM-DD'. */
  publishedDate: string | null;
  publisher: string | null;
  language: string | null;
  coverUrl: string | null;
};

/** The catalogue book with an ISBN (`book`), or else what public catalogues know about it (`found`). */
export type IsbnLookup = {
  isbn: string;
  book: { id: string; title: string; author: string } | null;
  found: FoundBook | null;
};

/** A catalogue book that seems to be the one being added (same title and author), from GET /api/books/similar. */
export type SimilarBook = { id: string; title: string; author: string; isbn: string | null };

export type NewBook = {
  title: string;
  author: string;
  type: BookType;
  isbn: string | null;
  pageCount: number | null;
  /** 'YYYY' or 'YYYY-MM-DD'. */
  publishedDate: string | null;
  publisher: string | null;
  synopsis: string | null;
  coverUrl: string | null;
  genres: string[];
};
