// The parts of db/import-books.ts that do not touch files, the network or the database (tested in
// src/__tests__/import-books.test.ts).
import type { Candidate } from '../api/_bookLookup';
import { hasSubtitle, mainTitle, normalizeText, sameAuthor, sameBook, sameTitle, withoutSubtitle } from '../api/_bookMatch';
import { normalizeIsbn } from '../api/_isbn';

/** The «Estado» column written by the search. */
export const STATUS = {
  sure: 'Seguro',
  doubtful: 'Dudoso',
  notFound: 'No encontrado',
  error: 'Error al buscar',
  had: 'Ya tenía ISBN',
} as const;

/** Headings of the reviewed spreadsheet, in order. */
export const OUTPUT_HEADINGS = [
  'Título', 'Autor', 'Género', 'ISBN', 'Estado', 'ISBN sugerido', 'Título encontrado', 'Autor encontrado',
  'Editorial', 'Páginas', 'Año', 'Idioma', 'Portada', 'Sinopsis', 'Fuente', 'Categorías encontradas',
] as const;

const ALIASES = {
  title: ['titulo'],
  author: ['autor', 'autora', 'autor o autora', 'autores', 'autoria'],
  genre: ['genero', 'generos'],
  isbn: ['isbn'],
  status: ['estado'],
  suggested: ['isbn sugerido'],
  foundTitle: ['titulo encontrado'],
  foundAuthor: ['autor encontrado'],
  publisher: ['editorial'],
  pages: ['paginas'],
  year: ['ano'],
  language: ['idioma'],
  cover: ['portada'],
  synopsis: ['sinopsis'],
  source: ['fuente'],
  categories: ['categorias encontradas'],
} as const;

export type ColumnKey = keyof typeof ALIASES;
export type Columns = { title: number; author: number } & Partial<Record<ColumnKey, number>>;

/** Where each known column is (0-based), by its heading. Throws when «título» or «autor» is missing. */
export function findColumns(headings: string[]): Columns {
  const found: Partial<Record<ColumnKey, number>> = {};
  headings.forEach((heading, i) => {
    const name = normalizeText(heading);
    const key = (Object.keys(ALIASES) as ColumnKey[]).find((k) => (ALIASES[k] as readonly string[]).includes(name));
    if (key && found[key] === undefined) found[key] = i;
  });
  if (found.title === undefined) throw new Error('Falta la columna «título».');
  if (found.author === undefined) throw new Error('Falta la columna «autor».');
  return found as Columns;
}

/** One main title inside the other, as whole words. */
const looseTitle = (a: string, b: string) => {
  const [x, y] = [` ${mainTitle(a)} `, ` ${mainTitle(b)} `];
  return x.trim() !== '' && y.trim() !== '' && (x.includes(y) || y.includes(x));
};

/**
 * How sure the search is: «Seguro» when a candidate has the same title and author, «Dudoso» when only
 * the title is close (to review by hand), «No encontrado» otherwise.
 */
export function classify(
  row: { title: string; author: string },
  candidates: Candidate[],
): { status: typeof STATUS.sure | typeof STATUS.doubtful; match: Candidate } | { status: typeof STATUS.notFound } {
  const sure = candidates.find((c) => sameBook(row, c));
  if (sure) return { status: STATUS.sure, match: sure };
  // An Open Library work by the same author may carry its original title (see searchOpenLibrary).
  const close = candidates.find(
    (c) =>
      sameTitle(row.title, c.title) ||
      looseTitle(row.title, c.title) ||
      (c.source === 'openlibrary' && sameAuthor(row.author, c.author)),
  );
  if (close) return { status: STATUS.doubtful, match: close };
  return { status: STATUS.notFound };
}

/** The catalogue genres (db/schema.sql; a test checks they match), to write them by name. */
export const GENRE_NAMES: Record<string, string> = {
  aventuras: 'Aventuras', 'ciencia-ficcion': 'Ciencia ficción', distopia: 'Distopía', fantasia: 'Fantasía',
  'novela-historica': 'Novela histórica', 'novela-negra': 'Novela negra', romantica: 'Romántica', terror: 'Terror',
  thriller: 'Thriller', misterio: 'Misterio', 'realismo-magico': 'Realismo mágico', drama: 'Drama', humor: 'Humor',
  contemporanea: 'Contemporánea', clasicos: 'Clásicos', poesia: 'Poesía', teatro: 'Teatro', cuento: 'Cuento',
  autobiografia: 'Autobiografía', biografia: 'Biografía', ensayo: 'Ensayo', historia: 'Historia', ciencia: 'Ciencia',
  naturaleza: 'Naturaleza', viajes: 'Viajes', 'desarrollo-personal': 'Desarrollo personal', filosofia: 'Filosofía',
  psicologia: 'Psicología', gastronomia: 'Gastronomía', infantil: 'Infantil', juvenil: 'Juvenil', comic: 'Cómic',
  manga: 'Manga', 'novela-grafica': 'Novela gráfica', manhwa: 'Manhwa',
};

/**
 * Words of Google's categories and Open Library's subjects (normalized, in English and Spanish) that mean a
 * genre. A word matches the start of a word («dystopia» matches «dystopian»). `with`: the category must
 * also have one of these; `without`: none of these. The order breaks ties.
 */
const FICTION = ['fiction', 'ficcion', 'novela'];
const GENRE_RULES: { slug: string; words: string[]; with?: string[]; without?: string[] }[] = [
  { slug: 'ciencia-ficcion', words: ['science fiction', 'ciencia ficcion'] },
  { slug: 'distopia', words: ['dystopia', 'distopi'] },
  { slug: 'fantasia', words: ['fantasy', 'fantasia', 'fantastic fiction'] },
  { slug: 'novela-historica', words: ['historical fiction', 'novela historica', 'ficcion historica'] },
  { slug: 'novela-historica', words: ['historical'], with: FICTION },
  { slug: 'novela-negra', words: ['noir', 'novela negra', 'crime', 'police procedural', 'policiac', 'policiaca'] },
  { slug: 'misterio', words: ['mystery', 'mysteries', 'misterio', 'detective'] },
  { slug: 'thriller', words: ['thriller', 'suspense'] },
  { slug: 'romantica', words: ['romance', 'romantic', 'love stories', 'novela rosa'] },
  { slug: 'terror', words: ['horror', 'terror', 'ghost stories'] },
  { slug: 'realismo-magico', words: ['magic realism', 'magical realism', 'realismo magico'] },
  { slug: 'aventuras', words: ['action adventure', 'adventure stories', 'aventura'] },
  { slug: 'humor', words: ['humor', 'humour', 'comedy', 'comedia'] },
  { slug: 'juvenil', words: ['young adult', 'juvenil'], without: ['juvenile'] },
  { slug: 'infantil', words: ['juvenile', 'infantil', 'children'] },
  { slug: 'poesia', words: ['poetry', 'poesia', 'poem'] },
  { slug: 'teatro', words: ['plays', 'teatro', 'theater', 'theatre'] },
  { slug: 'cuento', words: ['short stories', 'cuento', 'relatos'] },
  { slug: 'clasicos', words: ['classics', 'clasicos'] },
  { slug: 'autobiografia', words: ['personal memoir', 'memoir', 'autobiografia', 'memorias'] },
  { slug: 'biografia', words: ['biography', 'biografia'] },
  { slug: 'ensayo', words: ['essays', 'ensayo', 'literary criticism'] },
  { slug: 'historia', words: ['history', 'historia'], without: FICTION },
  { slug: 'ciencia', words: ['science', 'ciencia'], without: [...FICTION, 'social science'] },
  { slug: 'naturaleza', words: ['nature', 'naturaleza', 'ecology', 'ecologia'] },
  { slug: 'viajes', words: ['travel', 'viaje'] },
  { slug: 'desarrollo-personal', words: ['self help', 'autoayuda', 'personal growth', 'desarrollo personal'] },
  { slug: 'filosofia', words: ['philosophy', 'filosof'] },
  { slug: 'psicologia', words: ['psychology', 'psicolog'] },
  { slug: 'gastronomia', words: ['cooking', 'cocina', 'gastronom', 'recipes', 'recetas'] },
  { slug: 'novela-grafica', words: ['graphic novel', 'novela grafica'] },
  { slug: 'manga', words: ['manga'] },
  { slug: 'manhwa', words: ['manhwa'] },
  { slug: 'comic', words: ['comics', 'comic'], without: ['graphic novel', 'manga'] },
];

const MAX_FOUND_GENRES = 3;

/**
 * The app genres of a book's categories and subjects: the ones named most often first, at most three.
 * Plain fiction with nothing more precise is «Contemporánea».
 */
export function genresFromCategories(categories: string[]): string[] {
  const texts = [...new Set(categories.map((c) => ` ${normalizeText(c)} `))];
  const has = (t: string, words: string[]) => words.some((w) => t.includes(` ${w}`));
  const hits = new Map<string, number>();
  for (const t of texts) {
    const slugs = new Set(
      GENRE_RULES.filter((r) => has(t, r.words) && (!r.with || has(t, r.with)) && !(r.without && has(t, r.without))).map((r) => r.slug),
    );
    for (const slug of slugs) hits.set(slug, (hits.get(slug) ?? 0) + 1);
  }
  // «Biography & Autobiography / Personal Memoirs» is an autobiography.
  if (hits.has('autobiografia')) hits.delete('biografia');
  // Open Library gives novels set in the past a loose «History» subject, and novels about science «Science».
  if (texts.some((t) => has(t, FICTION))) {
    const history = hits.get('historia');
    if (history) hits.set('novela-historica', (hits.get('novela-historica') ?? 0) + history);
    hits.delete('historia');
    hits.delete('ciencia');
  }
  const order = [...new Set(GENRE_RULES.map((r) => r.slug))];
  const found = [...hits.entries()]
    .sort(([a, x], [b, y]) => y - x || order.indexOf(a) - order.indexOf(b))
    .map(([slug]) => slug)
    .slice(0, MAX_FOUND_GENRES);
  if (found.length) return found;
  return texts.some((t) => has(t, ['fiction', 'ficcion', 'literary fiction'])) ? ['contemporanea'] : [];
}

/** The cover of another edition of the same book, Google's first (bigger and more reliable), or null. */
export function coverOf(book: { title: string; author: string }, candidates: Candidate[]): string | null {
  const same = candidates.filter((c) => c.coverUrl && sameBook(book, c));
  return (same.find((c) => c.source === 'google') ?? same[0])?.coverUrl ?? null;
}

export type Genre = { slug: string; name: string };

/** The genre slugs of a cell («Fantasía, Juvenil»): names or slugs, separated by «,», «;» or «/». */
export function genreSlugs(cell: string, genres: Genre[]): { slugs: string[]; unknown: string[] } {
  const slugs: string[] = [];
  const unknown: string[] = [];
  for (const part of cell.split(/[,;/]/).map((p) => p.trim()).filter(Boolean)) {
    const name = normalizeText(part);
    const genre = genres.find((g) => normalizeText(g.name) === name || normalizeText(g.slug) === name);
    if (!genre) unknown.push(part);
    else if (!slugs.includes(genre.slug)) slugs.push(genre.slug);
  }
  return { slugs, unknown };
}

export type BookType = 'book' | 'comic' | 'manga' | 'graphic_novel';

/** Comics, manga and graphic novels are told apart by their genre. */
export function bookTypeOf(slugs: string[]): BookType {
  if (slugs.includes('manga') || slugs.includes('manhwa')) return 'manga';
  if (slugs.includes('novela-grafica')) return 'graphic_novel';
  if (slugs.includes('comic')) return 'comic';
  return 'book';
}

export type ImportBook = {
  /** Row in the spreadsheet, counting the headings as row 1. */
  line: number;
  title: string;
  author: string;
  type: BookType;
  isbn: string | null;
  genres: string[];
  publisher: string | null;
  pageCount: number | null;
  publishedDate: string | null;
  coverUrl: string | null;
  synopsis: string | null;
  language: string;
};

const MAX_TEXT = 300;
const MAX_SYNOPSIS = 5000;

/**
 * The books of the spreadsheet, the problems that stop the import (nothing is imported while there are
 * any) and the rows that repeat an earlier one. The found data (publisher, pages…) is used only for
 * rows with ISBN: without it, it may belong to another book.
 */
export function rowsToImport(
  headings: string[],
  rows: string[][],
  genres: Genre[],
  { requireGenre = false }: { requireGenre?: boolean } = {},
): { books: ImportBook[]; problems: string[]; repeated: string[]; withoutGenre: string[] } {
  const col = findColumns(headings);
  const books: ImportBook[] = [];
  const problems: string[] = [];
  const repeated: string[] = [];
  const withoutGenre: string[] = [];
  const cell = (row: string[], key: ColumnKey) => {
    const i = col[key];
    return i === undefined ? '' : String(row[i] ?? '').trim();
  };
  const orNull = (value: string, max = MAX_TEXT) => (value && value.length <= max ? value : null);

  rows.forEach((row, index) => {
    const line = index + 2;
    if (row.every((v) => !String(v ?? '').trim())) return;
    let title = cell(row, 'title');
    let author = cell(row, 'author');
    if (!title || !author) return void problems.push(`Fila ${line}: falta el título o el autor.`);
    if (title.length > MAX_TEXT || author.length > MAX_TEXT) return void problems.push(`Fila ${line}: el título o el autor es demasiado largo.`);
    const rawIsbn = cell(row, 'isbn');
    const isbn = rawIsbn ? normalizeIsbn(rawIsbn) : null;
    if (rawIsbn && !isbn) return void problems.push(`Fila ${line}: el ISBN «${rawIsbn}» no es válido.`);
    // The catalogue writes it better («Bajo el sol de Kenia», not «BAJO EL SOL DE KENIA»), if it is the same
    // book: Open Library may answer the original title («The Name of the Wind»), which is kept out.
    const [foundTitle, foundAuthor] = [cell(row, 'foundTitle'), cell(row, 'foundAuthor')];
    if (isbn && foundTitle.length <= MAX_TEXT && foundAuthor.length <= MAX_TEXT && sameBook({ title, author }, { title: foundTitle, author: foundAuthor })) {
      // Without what the catalogue adds («: Premio Fernando Lara 2019», «(Las Siete Hermanas 8)») if the
      // Excel title did not have it.
      [title, author] = [hasSubtitle(title) ? foundTitle : withoutSubtitle(foundTitle), foundAuthor];
    }
    const { slugs, unknown } = genreSlugs(cell(row, 'genre'), genres);
    if (unknown.length) return void problems.push(`Fila ${line}: género desconocido ${unknown.map((u) => `«${u}»`).join(', ')}.`);
    // Imported later, with their genre: an existing book is skipped, so it would never get one.
    if (requireGenre && !slugs.length) return void withoutGenre.push(`Fila ${line}: ${title} · ${author}`);

    const earlier = books.find((b) => (isbn && b.isbn === isbn) || sameBook(b, { title, author }));
    if (earlier) return void repeated.push(`Fila ${line}: repite la fila ${earlier.line}.`);

    const pages = cell(row, 'pages');
    const year = cell(row, 'year');
    const cover = cell(row, 'cover');
    const language = cell(row, 'language').toLowerCase();
    books.push({
      line,
      title,
      author,
      type: bookTypeOf(slugs),
      isbn,
      genres: slugs,
      publisher: isbn ? orNull(cell(row, 'publisher')) : null,
      pageCount: isbn && /^\d+$/.test(pages) && Number(pages) > 0 && Number(pages) < 100000 ? Number(pages) : null,
      publishedDate: isbn && /^\d{4}$/.test(year) ? `${year}-01-01` : null,
      coverUrl: isbn && cover.length <= 1000 && /^https:\/\/\S+$/.test(cover) ? cover : null,
      synopsis: isbn ? orNull(cell(row, 'synopsis'), MAX_SYNOPSIS) : null,
      language: isbn && /^[a-z]{2}$/.test(language) ? language : 'es',
    });
  });
  return { books, problems, repeated, withoutGenre };
}
