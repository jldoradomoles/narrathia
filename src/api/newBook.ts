import { useCallback, useRef } from 'react';
import { useAuth } from '@clerk/expo';
import type { IsbnLookup, NewBook, SimilarBook } from './books';
import { apiGet, apiPost } from './client';
import { markDataChanged } from '@/lib/dataVersion';

/**
 * Looks books up by ISBN, finds catalogue books that are the same one (`similar`), gives an ISBN to a
 * catalogue book that had none (`addIsbn`) and adds new books, as the signed-in user. All throw ApiError.
 */
export function useNewBook() {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const lookup = useCallback(
    async (isbn: string) => apiGet<IsbnLookup>(`/api/books/isbn/${encodeURIComponent(isbn)}`, await getTokenRef.current()),
    [],
  );
  const create = useCallback(
    async (book: NewBook) => {
      const { id } = await apiPost<{ id: string }>('/api/books', book, await getTokenRef.current());
      markDataChanged();
      return id;
    },
    [],
  );
  const similar = useCallback(async (title: string, author: string) => {
    const query = `title=${encodeURIComponent(title)}&author=${encodeURIComponent(author)}`;
    const { items } = await apiGet<{ items: SimilarBook[] }>(`/api/books/similar?${query}`, await getTokenRef.current());
    return items;
  }, []);
  const addIsbn = useCallback(async (id: string, book: NewBook) => {
    await apiPost<{ id: string }>(`/api/books/${encodeURIComponent(id)}/isbn`, book, await getTokenRef.current());
    markDataChanged();
  }, []);
  return { lookup, create, similar, addIsbn };
}
