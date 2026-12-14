import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/expo';
import { apiDelete, apiPost, useApiGet } from './client';

export type ReadingStatus = 'want' | 'reading' | 'finished' | 'abandoned';

/** A book in the signed-in user's library (a row of user_books). */
export type UserBook = {
  id: string;
  status: ReadingStatus;
  /** DATE columns: an ISO day or timestamp. */
  startDate?: string | null;
  endDate?: string | null;
  book: { id: string; title?: string; author?: string; type?: string; coverUrl?: string | null };
  /** The user's own review of the book; absent from an API that does not join it yet. */
  review?: { id: string; rating: number; body: string | null } | null;
};

export const STATUS_LABELS: Record<ReadingStatus, string> = {
  want: 'Quiero leerlo',
  reading: 'Leyendo',
  finished: 'Leído',
  abandoned: 'Abandonado',
};

/** The signed-in user's library (every status), most recently changed first. */
export function useLibrary() {
  return useApiGet<UserBook[]>('/api/user-books?limit=50');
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
