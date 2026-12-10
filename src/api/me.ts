import { useCallback, useRef, useState } from 'react';
import { useAuth } from '@clerk/expo';
import { apiPatch, useApiGet } from './client';

export type Me = {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  level: { id: number; slug: string; name: string; minBooks: number; nextMinBooks: number | null } | null;
  stats: { booksRead: number; toRead: number };
  favoriteGenres: { slug: string; name: string }[];
};

/** Body of PATCH /api/users/me: send only the fields that changed. */
export type UpdateMe = {
  username?: string;
  displayName?: string;
  bio?: string | null;
  avatarUrl?: string | null;
  genreSlugs?: string[];
};

/** Loads the signed-in user's profile. */
export function useMe() {
  const result = useApiGet<Me>('/api/users/me');
  // Deployments older than SPEC 10 send no favoriteGenres: treat that as "none chosen".
  if (result.state === 'ready' && !Array.isArray(result.data.favoriteGenres)) {
    return { ...result, data: { ...result.data, favoriteGenres: [] } };
  }
  return result;
}

/** Saves changes to the signed-in user's profile. `save` rejects with an ApiError on failure. */
export function useUpdateMe() {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [saving, setSaving] = useState(false);

  const save = useCallback(async (body: UpdateMe) => {
    setSaving(true);
    try {
      const token = await getTokenRef.current();
      return await apiPatch<Me>('/api/users/me', body, token);
    } finally {
      setSaving(false);
    }
  }, []);

  return { save, saving };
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
