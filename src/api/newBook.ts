import { useCallback, useRef } from 'react';
import { useAuth } from '@clerk/expo';
import type { IsbnLookup, NewBook } from './books';
import { apiGet, apiPost } from './client';
import { markDataChanged } from '@/lib/dataVersion';

/** Looks books up by ISBN and adds new ones to the catalogue, as the signed-in user. Both throw ApiError. */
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
  return { lookup, create };
}
