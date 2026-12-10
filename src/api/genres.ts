import { useApiGet } from './client';

export type Genre = { id: number; slug: string; name: string };

/** Loads every genre, ordered by name. */
export function useGenres() {
  return useApiGet<Genre[]>('/api/genres');
}
