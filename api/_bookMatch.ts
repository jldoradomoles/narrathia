// Tells whether two book records are the same book, so the catalogue does not get it twice:
// once without ISBN (imported from a list) and once more when someone scans its barcode.
import type { NeonQueryFunction } from '@neondatabase/serverless';
import { normalizeIsbn } from './_isbn';

/** Lower case, no accents, punctuation turned into single spaces. */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const SUBTITLE = /:|\s[-–—]\s|\(/;

/** The title as written, without its subtitle (after ':', ' - ', ' – ', ' — ' or '('). */
export function withoutSubtitle(title: string): string {
  return title.split(SUBTITLE)[0].trim() || title.trim();
}

/** The title without its subtitle, normalized. */
export function mainTitle(title: string): string {
  return normalizeText(withoutSubtitle(title));
}

/** Whether the title has a subtitle (or a note such as «(Las Siete Hermanas 8)»). */
export const hasSubtitle = (title: string) => SUBTITLE.test(title) && mainTitle(title) !== normalizeText(title);

/** The same title, with or without subtitle on either side. */
export function sameTitle(a: string, b: string): boolean {
  const [fullA, fullB, mainA, mainB] = [normalizeText(a), normalizeText(b), mainTitle(a), mainTitle(b)];
  if (!fullA || !fullB) return false;
  return fullA === fullB || mainA === mainB;
}

/** Words of a name that tell people apart: initials and particles («de», «del», «la»…) do not. */
const PARTICLES = new Set(['del', 'las', 'los', 'van', 'von', 'der', 'and', 'the']);
const nameWords = (author: string) =>
  normalizeText(author)
    .split(' ')
    .filter((w) => w.length >= 3 && !PARTICLES.has(w));

/** At least one name in common: «García Márquez, Gabriel» is «Gabriel García Márquez». */
export function sameAuthor(a: string, b: string): boolean {
  const wordsA = new Set(nameWords(a));
  return nameWords(b).some((w) => wordsA.has(w));
}

export function sameBook(a: { title: string; author: string }, b: { title: string; author: string }): boolean {
  return sameTitle(a.title, b.title) && sameAuthor(a.author, b.author);
}

/** ISBN-13 prefixes of Spanish-language publishers: Spain, then Latin America. */
const SPANISH_PREFIXES = ['97884', '978950', '978956', '978958', '978968', '978970', '978607', '978987', '978959', '978980', '978612', '978996'];

/** The ISBN-13 to keep from a list (an edition in Spanish if there is one), or null. */
export function preferredIsbn(list: unknown): string | null {
  if (!Array.isArray(list)) return null;
  const valid = list.map(normalizeIsbn).filter((v): v is string => v !== null);
  return valid.find((isbn) => SPANISH_PREFIXES.some((p) => isbn.startsWith(p))) ?? valid[0] ?? null;
}

export type SimilarBook = { id: string; title: string; author: string; isbn: string | null };

const MAX_SIMILAR = 5;

/**
 * Catalogue books that are this one: trigrams narrow the search (indexed), `sameBook` decides.
 * `title % t` finds close titles; `t <% title` finds the title inside a longer one (a subtitle).
 */
export async function findSimilarBooks(
  sql: NeonQueryFunction<false, false>,
  title: string,
  author: string,
): Promise<SimilarBook[]> {
  const main = withoutSubtitle(title);
  const rows = await sql`
    SELECT id, title, author, isbn FROM books
    WHERE title % ${main} OR ${main} <% title
    ORDER BY similarity(title, ${main}) DESC
    LIMIT 20
  `;
  return rows
    .filter((r) => sameBook({ title, author }, { title: r.title, author: r.author }))
    .slice(0, MAX_SIMILAR)
    .map((r) => ({ id: r.id, title: r.title, author: r.author, isbn: r.isbn ?? null }));
}

export type BookData = {
  isbn: string;
  synopsis: string | null;
  coverUrl: string | null;
  pageCount: number | null;
  publishedDate: string | null;
  publisher: string | null;
};

/**
 * Gives an ISBN to a catalogue book that had none, and fills the data it lacks (what it has is kept).
 * 'taken': another book has that ISBN; 'has-isbn': this one already had one; 'missing': no such book.
 */
export async function giveIsbn(
  sql: NeonQueryFunction<false, false>,
  id: string,
  data: BookData,
): Promise<{ result: 'done' } | { result: 'missing' } | { result: 'has-isbn' } | { result: 'taken'; otherId: string | null }> {
  let rows: Record<string, any>[];
  try {
    rows = await sql`
      UPDATE books SET isbn = ${data.isbn},
        synopsis       = COALESCE(synopsis, ${data.synopsis}::text),
        cover_url      = COALESCE(cover_url, ${data.coverUrl}::text),
        page_count     = COALESCE(page_count, ${data.pageCount}::int),
        published_date = COALESCE(published_date, ${data.publishedDate}::date),
        publisher      = COALESCE(publisher, ${data.publisher}::text)
      WHERE id = ${id} AND isbn IS NULL
      RETURNING id
    `;
  } catch (err: any) {
    // books_isbn_key: the ISBN belongs to another book.
    if (err?.code !== '23505') throw err;
    const other = await sql`SELECT id FROM books WHERE isbn = ${data.isbn} LIMIT 1`;
    return { result: 'taken', otherId: other[0]?.id ?? null };
  }
  if (rows.length) return { result: 'done' };
  const current = await sql`SELECT isbn FROM books WHERE id = ${id}`;
  return { result: current.length ? 'has-isbn' : 'missing' };
}
