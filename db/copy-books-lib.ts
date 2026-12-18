// The parts of db/copy-books.ts that do not touch the database (tested in src/__tests__/copy-books.test.ts).
import { sameBook } from '../api/_bookMatch';

/** The test books db/seed.ts inserts in dev. A test checks that the list matches seed.ts. */
export const SEED_BOOKS = [
  { title: 'La sombra del viento', author: 'Carlos Ruiz Zafón' },
  { title: 'Cien años de soledad', author: 'Gabriel García Márquez' },
  { title: 'Ficciones', author: 'Jorge Luis Borges' },
  { title: 'La casa de los espíritus', author: 'Isabel Allende' },
  { title: 'El nombre del viento', author: 'Patrick Rothfuss' },
  { title: 'El alquimista', author: 'Paulo Coelho' },
  { title: 'Mafalda', author: 'Quino' },
  { title: 'Maus', author: 'Art Spiegelman' },
] as const;

/** A book of dev with the slugs of its genres. The ratings are left out: in main they start empty. */
export type SourceBook = {
  id: string;
  title: string;
  author: string;
  type: string;
  isbn: string | null;
  synopsis: string | null;
  cover_url: string | null;
  page_count: number | null;
  published_date: string | null;
  publisher: string | null;
  language: string;
  created_at: string;
  genres: string[];
};

export type TargetBook = { id: string; title: string; author: string; isbn: string | null };

export type CopyPlan = {
  /** Books to insert in main, ids included. */
  books: Omit<SourceBook, 'genres'>[];
  /** Their genres, by slug. */
  links: { book_id: string; slug: string }[];
  /** Seed test books left out ("title · author"). */
  seedSkipped: string[];
  /** Books main already has, with the same id. */
  already: number;
  /** If not empty, nothing must be copied. */
  problems: string[];
};

const label = (b: { title: string; author: string }) => `${b.title} · ${b.author}`;

/**
 * What to copy from dev to main. The seed test books stay out, except those the Excel import completed
 * with an ISBN (they are books of the Excel). A book main already has with the same id is skipped, so the
 * copy can run again; the same book under another id, an ISBN taken or an unknown genre stop everything.
 */
export function planCopy(source: SourceBook[], target: TargetBook[], targetGenres: string[]): CopyPlan {
  const plan: CopyPlan = { books: [], links: [], seedSkipped: [], already: 0, problems: [] };
  const targetIds = new Set(target.map((b) => b.id));
  const genres = new Set(targetGenres);

  for (const { genres: slugs, ...book } of source) {
    if (!book.isbn && SEED_BOOKS.some((s) => s.title === book.title && s.author === book.author)) {
      plan.seedSkipped.push(label(book));
      continue;
    }
    if (targetIds.has(book.id)) {
      plan.already++;
      continue;
    }
    const others = target.filter((t) => t.id !== book.id);
    const isbnTaken = book.isbn && others.find((t) => t.isbn === book.isbn);
    if (isbnTaken) {
      plan.problems.push(`${label(book)}: main ya tiene otro libro con el ISBN ${book.isbn} («${label(isbnTaken)}»).`);
      continue;
    }
    const same = others.find((t) => sameBook(t, book));
    if (same) {
      plan.problems.push(`${label(book)}: main ya tiene este libro con otro id («${label(same)}»).`);
      continue;
    }
    if (!slugs.length) {
      plan.problems.push(`${label(book)}: está sin género.`);
      continue;
    }
    const unknown = slugs.filter((s) => !genres.has(s));
    if (unknown.length) {
      plan.problems.push(`${label(book)}: main no tiene el género ${unknown.join(', ')}.`);
      continue;
    }
    plan.books.push(book);
    for (const slug of slugs) plan.links.push({ book_id: book.id, slug });
  }
  return plan;
}
