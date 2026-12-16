import type { Genre } from '@/api/genres';
import type { UserBook } from '@/api/userBooks';

export type LibraryGenre = { slug: string; name: string };

/** Abandoned books do not count in the genres of Mi biblioteca. */
const counts = (e: UserBook) => e.status !== 'abandoned';

/** A readable name for a slug the catalogue did not name (e.g. `novela-negra` → «Novela negra»). */
const nameFromSlug = (slug: string) => {
  const words = slug.replace(/-/g, ' ');
  return words.charAt(0).toLocaleUpperCase('es') + words.slice(1);
};

/**
 * The genres of the books the user wants, is reading or has read, once each and ordered by name.
 * `catalogue` gives their names; without it (still loading or failed) they come from the slugs.
 */
export function libraryGenres(entries: UserBook[], catalogue: Genre[] | undefined): LibraryGenre[] {
  const names = new Map(catalogue?.map((g) => [g.slug, g.name]));
  const slugs = new Set(entries.filter(counts).flatMap((e) => e.book.genres ?? []));
  return [...slugs]
    .map((slug) => ({ slug, name: names.get(slug) ?? nameFromSlug(slug) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/** The books of a genre that are not abandoned. */
export function booksOfGenre(entries: UserBook[], slug: string): UserBook[] {
  return entries.filter((e) => counts(e) && e.book.genres?.includes(slug));
}
