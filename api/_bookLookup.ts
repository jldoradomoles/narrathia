// Looks a book up by ISBN in public catalogues (Google Books, then Open Library). Only the ISBN leaves the server.
// searchByTitle (title and author) is for the catalogue import script, db/import-books.ts.
import { normalizeIsbn } from './_isbn';
import { preferredIsbn } from './_bookMatch';

export type FoundBook = {
  title: string;
  author: string;
  synopsis: string | null;
  pageCount: number | null;
  /** 'YYYY-MM-DD'; a year or a month alone is completed with the first day. */
  publishedDate: string | null;
  publisher: string | null;
  language: string | null;
  coverUrl: string | null;
};

const TIMEOUT_MS = 5000;

/** The JSON answer, or undefined when the catalogue could not be asked (network, timeout, error status). */
async function getJson(url: string): Promise<any> {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Narrathia/1.0' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    return res.ok ? await res.json() : undefined;
  } catch {
    return undefined;
  }
}

const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const positive = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 ? (v as number) : null);
const https = (v: unknown) => {
  const url = text(v)?.replace(/^http:\/\//, 'https://');
  return url && /^https:\/\/\S+$/.test(url) ? url : null;
};

/** '2007' → '2007-01-01', '2007-03' → '2007-03-01', 'March 2007' → '2007-01-01'. */
export function dateOf(v: unknown): string | null {
  const value = text(v);
  if (!value) return null;
  const iso = value.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
  if (iso) return `${iso[1]}-${iso[2] ?? '01'}-${iso[3] ?? '01'}`;
  const year = value.match(/\b(\d{4})\b/);
  return year ? `${year[1]}-01-01` : null;
}

/** null: the catalogue does not know the ISBN; undefined: it could not be asked. */
type Answer = FoundBook | null | undefined;

/** Google answers ?key= with a bigger quota; without one it shares a small daily quota among every caller. */
const googleKey = () => {
  const key = process.env.GOOGLE_BOOKS_API_KEY;
  return key ? `&key=${encodeURIComponent(key)}` : '';
};

/** A Google Books volume as a FoundBook, or null without title or author. */
function fromGoogleVolume(info: any): FoundBook | null {
  const title = text(info?.title);
  const authors = Array.isArray(info?.authors) ? info.authors.filter((a: unknown) => text(a)) : [];
  if (!title || !authors.length) return null;
  return {
    title,
    author: authors.join(', '),
    synopsis: text(info.description),
    pageCount: positive(info.pageCount),
    publishedDate: dateOf(info.publishedDate),
    publisher: text(info.publisher),
    language: text(info.language),
    coverUrl: https(info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail),
  };
}

async function fromGoogleBooks(isbn: string): Promise<Answer> {
  const data = await getJson(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}${googleKey()}`);
  if (data === undefined) return undefined;
  return fromGoogleVolume(data?.items?.[0]?.volumeInfo);
}

async function fromOpenLibrary(isbn: string): Promise<Answer> {
  const data = await getJson(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`);
  if (data === undefined) return undefined;
  const info = data?.[`ISBN:${isbn}`];
  const title = text(info?.title);
  const authors = Array.isArray(info?.authors) ? info.authors.map((a: any) => text(a?.name)).filter(Boolean) : [];
  if (!title || !authors.length) return null;
  return {
    title,
    author: authors.join(', '),
    synopsis: text(typeof info.notes === 'string' ? info.notes : info.notes?.value),
    pageCount: positive(info.number_of_pages),
    publishedDate: dateOf(info.publish_date),
    publisher: text(info.publishers?.[0]?.name),
    language: null,
    coverUrl: https(info.cover?.large ?? info.cover?.medium),
  };
}

/**
 * What Google Books (or else Open Library) knows about an ISBN.
 * `certain` is false when a catalogue could not be asked, so a null `found` may be wrong
 * and should not be remembered.
 */
export async function lookupIsbn(isbn: string): Promise<{ found: FoundBook | null; certain: boolean }> {
  const google = await fromGoogleBooks(isbn);
  if (google) return { found: google, certain: true };
  const openLibrary = await fromOpenLibrary(isbn);
  if (openLibrary) return { found: openLibrary, certain: true };
  return { found: null, certain: google === null && openLibrary === null };
}

/**
 * A book found by title and author, with the ISBN-13 of the edition and what the catalogue says it is about:
 * Google's categories («Fiction / Fantasy / Epic») or Open Library's subjects («Detective and mystery stories»).
 */
export type Candidate = FoundBook & {
  isbn: string;
  categories: string[];
  source: 'google' | 'openlibrary';
  /** Google Books only: its full categories are in googleCategories(volumeId). */
  volumeId?: string;
};

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.map(text).filter((s): s is string => s !== null) : []);

/**
 * The author's surname, to search with: the last word of «Nombre Apellido» or of the part before the comma
 * of «Apellido, Nombre». «Gabriel García Márquez» and «García Márquez, Gabriel» → «Márquez».
 */
const surname = (author: string) => {
  const words = author.split(',')[0].split(/[\s.]+/).filter(Boolean);
  return words[words.length - 1] ?? author;
};

/** Loose: the words of the title and the surname, anywhere (finds more, and titles with typos). */
const looseQuery = (title: string, author: string) => `${title.replace(/"/g, '')} ${surname(author)}`;

async function searchGoogleBooks(title: string, author: string, loose: boolean): Promise<Candidate[] | undefined> {
  const q = loose ? looseQuery(title, author) : `intitle:"${title.replace(/"/g, '')}" inauthor:${surname(author)}`;
  const data = await getJson(
    `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=20&printType=books${googleKey()}`,
  );
  if (data === undefined) return undefined;
  const items: any[] = Array.isArray(data?.items) ? data.items : [];
  const found = items.flatMap((item): Candidate[] => {
    const book = fromGoogleVolume(item?.volumeInfo);
    const ids: any[] = Array.isArray(item?.volumeInfo?.industryIdentifiers) ? item.volumeInfo.industryIdentifiers : [];
    const isbn =
      normalizeIsbn(ids.find((i) => i?.type === 'ISBN_13')?.identifier) ??
      normalizeIsbn(ids.find((i) => i?.type === 'ISBN_10')?.identifier);
    if (!book || !isbn) return [];
    const volumeId = text(item?.id);
    return [{ ...book, isbn, categories: strings(item.volumeInfo.categories), source: 'google', ...(volumeId ? { volumeId } : {}) }];
  });
  // Spanish editions first; sort is stable, so Google's order is kept otherwise.
  return found.sort((a, b) => Number(b.language === 'es') - Number(a.language === 'es'));
}

/**
 * Open Library finds a work by any of its editions' titles (`title:` searches them all), but answers the
 * work's title, often in its original language: «El nombre del viento» comes back as «The Name of the Wind».
 */
async function searchOpenLibrary(title: string, author: string, loose: boolean): Promise<Candidate[] | undefined> {
  const q = loose ? looseQuery(title, author) : `title:"${title.replace(/"/g, '')}" author:${surname(author)}`;
  const fields = 'title,author_name,isbn,language,number_of_pages_median,first_publish_year,cover_i,subject';
  const data = await getJson(
    `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=5&fields=${fields}`,
  );
  if (data === undefined) return undefined;
  const docs: any[] = Array.isArray(data?.docs) ? data.docs : [];
  return docs.flatMap((doc): Candidate[] => {
    const docTitle = text(doc?.title);
    const authors = Array.isArray(doc?.author_name) ? doc.author_name.filter((a: unknown) => text(a)) : [];
    const isbn = preferredIsbn(doc?.isbn);
    if (!docTitle || !authors.length || !isbn) return [];
    const year = positive(doc.first_publish_year);
    return [
      {
        title: docTitle,
        author: authors.join(', '),
        isbn,
        synopsis: null,
        pageCount: positive(doc.number_of_pages_median),
        publishedDate: year ? `${year}-01-01` : null,
        // The work's publishers are of all its editions, not of this ISBN's.
        publisher: null,
        language: Array.isArray(doc.language) && doc.language.includes('spa') ? 'es' : null,
        coverUrl: positive(doc.cover_i) ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg` : null,
        categories: strings(doc.subject),
        source: 'openlibrary',
      },
    ];
  });
}

/**
 * Editions with ISBN that Google Books and Open Library find for a title and author, Google's first.
 * By default the title is an exact phrase; `loose` searches its words, for when that finds nothing.
 * `certain` is false when a catalogue could not be asked: the search should be repeated later.
 */
export async function searchByTitle(
  title: string,
  author: string,
  { loose = false }: { loose?: boolean } = {},
): Promise<{ candidates: Candidate[]; certain: boolean }> {
  const [google, openLibrary] = await Promise.all([
    searchGoogleBooks(title, author, loose),
    searchOpenLibrary(title, author, loose),
  ]);
  return {
    candidates: [...(google ?? []), ...(openLibrary ?? [])],
    certain: google !== undefined && openLibrary !== undefined,
  };
}

/**
 * The full categories of a Google Books volume: searches give only the first level («Fiction»), the volume
 * gives them all («Fiction / Fantasy / Epic»). An empty list when it cannot be asked.
 */
export async function googleCategories(volumeId: string): Promise<string[]> {
  const data = await getJson(
    `https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(volumeId)}?${googleKey().slice(1)}`,
  );
  return strings(data?.volumeInfo?.categories);
}

/**
 * The Open Library cover of an ISBN: its URL when there is one, null when there is none (?default=false
 * answers 404 instead of a blank image), undefined when Open Library could not be asked.
 */
export async function openLibraryCover(isbn: string): Promise<string | null | undefined> {
  const url = `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`;
  try {
    const res = await fetch(`${url}?default=false`, {
      method: 'HEAD',
      headers: { 'User-Agent': 'Narrathia/1.0' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return url;
    return res.status === 404 ? null : undefined;
  } catch {
    return undefined;
  }
}
