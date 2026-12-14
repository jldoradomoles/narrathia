// Looks a book up by ISBN in public catalogues (Google Books, then Open Library). Only the ISBN leaves the server.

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
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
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

async function fromGoogleBooks(isbn: string): Promise<Answer> {
  // Without a key Google shares a small daily quota among every caller from the same IPs.
  const key = process.env.GOOGLE_BOOKS_API_KEY;
  const data = await getJson(
    `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}${key ? `&key=${encodeURIComponent(key)}` : ''}`,
  );
  if (data === undefined) return undefined;
  const info = data?.items?.[0]?.volumeInfo;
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
