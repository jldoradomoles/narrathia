import { useAuth } from '@clerk/expo';
import { useCallback, useRef, useState } from 'react';
import type { ReviewPage } from './books';
import { apiPut, useApiGet } from './client';
import { markDataChanged } from '@/lib/dataVersion';
import { useMe } from './me';

/**
 * The signed-in user's review of a book: `review` is null when they have none, undefined while loading.
 * It is matched against the user's own id, because an API without the mine=true filter
 * answers with other readers' reviews.
 */
export function useMyReview(bookId: string) {
  const me = useMe();
  const reviews = useApiGet<ReviewPage>(`/api/reviews?bookId=${encodeURIComponent(bookId)}&mine=true&limit=50`);
  const failed = me.state === 'error' || reviews.state === 'error';
  const review =
    me.state === 'ready' && reviews.state === 'ready'
      ? (reviews.data.items.find((r) => r.user.id === me.data.id) ?? null)
      : undefined;
  const reload = useCallback(() => {
    me.reload();
    reviews.reload();
  }, [me, reviews]);
  return { review, failed, reload };
}

/** What the reading log form sends. Days are 'YYYY-MM-DD'; rating 1–5 or null if not chosen. */
export type ReadingLog = {
  startDate: string | null;
  endDate: string | null;
  body: string;
  rating: number | null;
};

/**
 * Saves a reading log with one request (PUT /api/reading/:bookId): the API puts the book in the
 * user's library (finished if it has an end date, otherwise reading) with its dates and, when there
 * is a rating, creates or updates the user's own review, all in one transaction.
 * `save` rejects with an ApiError when the request fails.
 */
export function useSaveReading(bookId: string) {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [saving, setSaving] = useState(false);

  const save = useCallback(
    async (log: ReadingLog) => {
      setSaving(true);
      try {
        const token = await getTokenRef.current();
        await apiPut(
          `/api/reading/${encodeURIComponent(bookId)}`,
          { startDate: log.startDate, endDate: log.endDate, rating: log.rating, body: log.body.trim() || null },
          token,
        );
        markDataChanged();
      } finally {
        setSaving(false);
      }
    },
    [bookId],
  );

  return { save, saving };
}
