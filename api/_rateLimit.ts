import type { NeonQueryFunction } from '@neondatabase/serverless';

/** How many times each person may use an action in a window, and how long the window lasts. */
export const RATE_LIMITS = {
  /** Searches of an ISBN in Google Books and Open Library (catalogue and cache hits are free). */
  'isbn-lookup': { max: 100, windowSeconds: 3600 },
  /** New books added to the catalogue. */
  'book-create': { max: 30, windowSeconds: 86400 },
  /** Forum messages. */
  'post-create': { max: 50, windowSeconds: 86400 },
  /** Comments on forum messages. */
  'comment-create': { max: 200, windowSeconds: 86400 },
  /** New reading clubs. */
  'club-create': { max: 5, windowSeconds: 86400 },
  /** Images uploaded to Vercel Blob (avatars, covers…). */
  'image-upload': { max: 20, windowSeconds: 86400 },
} as const;

export type RateLimitedAction = keyof typeof RATE_LIMITS;

/**
 * Counts one use of `action` by this person and says whether it goes past the limit.
 * The same statement forgets this person's windows older than two days.
 */
export async function overRateLimit(
  sql: NeonQueryFunction<false, false>,
  clerkId: string,
  action: RateLimitedAction,
): Promise<boolean> {
  const { max, windowSeconds } = RATE_LIMITS[action];
  const rows = await sql`
    WITH forget AS (
      DELETE FROM api_rate_limits
      WHERE clerk_id = ${clerkId} AND window_start < now() - interval '2 days'
    )
    INSERT INTO api_rate_limits (clerk_id, action, window_start, count)
    VALUES (${clerkId}, ${action},
            to_timestamp(floor(extract(epoch FROM now()) / ${windowSeconds}) * ${windowSeconds}), 1)
    ON CONFLICT (clerk_id, action, window_start) DO UPDATE SET count = api_rate_limits.count + 1
    RETURNING count
  `;
  return (rows[0]?.count ?? 0) > max;
}
