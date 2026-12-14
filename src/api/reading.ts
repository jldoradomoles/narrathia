import { useAuth } from '@clerk/expo';
import { useCallback, useRef, useState } from 'react';
import type { Review, ReviewPage } from './books';
import { apiPatch, apiPost, useApiGet } from './client';
import { useMe } from './me';
import type { ReadingStatus, UserBook } from './userBooks';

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
 * Saves a reading log: puts the book in the user's library (finished if it has an end date,
 * otherwise reading) with its dates, then creates or updates the user's review when there is a rating.
 * `save` rejects with an ApiError when a request fails.
 */
export function useSaveReading(bookId: string) {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [saving, setSaving] = useState(false);

  const save = useCallback(
    async (log: ReadingLog, entry: UserBook | null, review: Review | null) => {
      setSaving(true);
      try {
        const token = await getTokenRef.current();
        const status: ReadingStatus = log.endDate ? 'finished' : 'reading';
        const dates = { startDate: log.startDate, endDate: log.endDate };

        let entryId = entry?.id;
        if (!entryId) {
          // POST takes only the book and the status; the dates go in the PATCH below.
          entryId = (await apiPost<{ id: string }>('/api/user-books', { bookId, status }, token)).id;
        }
        await apiPatch(`/api/user-books/${encodeURIComponent(entryId)}`, { status, ...dates }, token);

        if (log.rating !== null) {
          const body = log.body.trim() || null;
          if (review) {
            await apiPatch(`/api/reviews/${encodeURIComponent(review.id)}`, { rating: log.rating, body, ...dates }, token);
          } else {
            await apiPost('/api/reviews', { bookId, rating: log.rating, body, ...dates }, token);
          }
        }
      } finally {
        setSaving(false);
      }
    },
    [bookId],
  );

  return { save, saving };
}
