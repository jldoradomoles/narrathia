import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/expo';
import { apiDelete, apiGet, apiPost, useApiGet, useApiLoad } from './client';
import { markDataChanged } from '@/lib/dataVersion';

export type ReadingStatus = 'want' | 'reading' | 'finished' | 'abandoned';

/** A book in the signed-in user's library (a row of user_books). */
export type UserBook = {
  id: string;
  status: ReadingStatus;
  /** DATE columns: an ISO day or timestamp. */
  startDate?: string | null;
  endDate?: string | null;
  book: {
    id: string;
    title?: string;
    author?: string;
    type?: string;
    coverUrl?: string | null;
    /** Genre slugs; absent from an API that does not send them yet. */
    genres?: string[];
  };
  /** The user's own review of the book; absent from an API that does not join it yet. */
  review?: { id: string; rating: number; body: string | null } | null;
};

export const STATUS_LABELS: Record<ReadingStatus, string> = {
  want: 'Quiero leerlo',
  reading: 'Leyendo',
  finished: 'Leído',
  abandoned: 'Abandonado',
};

/** The API's largest page of the library. */
const PAGE = 50;
/** Stops after this many pages (2000 books), so a misbehaving API cannot keep the app asking. */
const MAX_PAGES = 40;

async function loadLibrary(token: string | null): Promise<UserBook[]> {
  const all: UserBook[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const items = await apiGet<UserBook[]>(`/api/user-books?limit=${PAGE}&offset=${page * PAGE}`, token);
    all.push(...items);
    if (items.length < PAGE) break;
  }
  return all;
}

/**
 * The signed-in user's whole library (every status), most recently changed first.
 * It is read page by page, so the lists, filters and search on the app side see every book.
 */
export function useLibrary() {
  return useApiLoad<UserBook[]>('library', loadLibrary);
}

/**
 * The signed-in user's library entry for one book, and the actions of the "Quiero leerlo" button.
 * `entry` is undefined while loading and null when the book is not in the library.
 */
export function useBookEntry(bookId: string) {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const loaded = useApiGet<UserBook[]>(`/api/user-books?bookId=${encodeURIComponent(bookId)}`);
  const [entry, setEntry] = useState<UserBook | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  // The answer itself keeps its identity between renders, unlike `loaded`.
  const data = loaded.state === 'ready' ? loaded.data : undefined;
  useEffect(() => {
    // Match by book: an API without the bookId filter answers with the user's whole library.
    if (data) setEntry(data.find((e) => e.book?.id === bookId) ?? null);
  }, [data, bookId]);

  const { refresh } = loaded;
  const run = useCallback(
    async (action: (token: string | null) => Promise<UserBook | null>) => {
      setBusy(true);
      setFailed(false);
      try {
        setEntry(await action(await getTokenRef.current()));
        markDataChanged();
      } catch {
        setFailed(true);
        // The list may have changed elsewhere (e.g. 409, already added): read it again.
        refresh();
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  const add = useCallback(
    () =>
      run(async (token) => {
        // POST answers with a flat row (bookId, not book): keep the shape the list uses.
        const created = await apiPost<{ id: string; status: ReadingStatus }>(
          '/api/user-books',
          { bookId, status: 'want' },
          token,
        );
        return { id: created.id, status: created.status, book: { id: bookId } };
      }),
    [run, bookId],
  );
  const remove = useCallback(
    (id: string) =>
      run(async (token) => {
        await apiDelete(`/api/user-books/${encodeURIComponent(id)}`, token);
        return null;
      }),
    [run],
  );

  return { entry, loadFailed: loaded.state === 'error', loading: loaded.state === 'loading', busy, failed, add, remove, refresh };
}
