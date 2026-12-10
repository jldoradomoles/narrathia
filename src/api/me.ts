import { useApiGet } from './client';

export type Me = {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  level: { id: number; slug: string; name: string; minBooks: number; nextMinBooks: number | null } | null;
  stats: { booksRead: number; toRead: number };
};

/** Loads the signed-in user's profile. */
export function useMe() {
  return useApiGet<Me>('/api/users/me');
}

/**
 * How far the user is through their current level, in thirds (0–3).
 * The top level, which has no next one, always shows three stars.
 */
export function levelStars(level: Me['level'], booksRead: number): number {
  if (!level) return 0;
  if (level.nextMinBooks === null) return 3;
  const span = level.nextMinBooks - level.minBooks;
  if (span <= 0) return 3;
  return Math.max(0, Math.min(3, Math.floor((3 * (booksRead - level.minBooks)) / span)));
}
