import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sql = neon(process.env.DATABASE_URL!);

  if (req.method === 'GET') {
    const bookId = typeof req.query.bookId === 'string' ? req.query.bookId.trim() : null;
    if (!bookId) {
      return res.status(400).json({ error: 'bookId is required' });
    }
    const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset = parseInt(req.query.offset as string) || 0;

    const [items, countRows] = await Promise.all([
      sql`
        SELECT
          r.id, r.rating, r.body, r.start_date, r.end_date, r.created_at,
          u.id          AS user_id,
          u.username    AS user_username,
          u.display_name AS user_display_name,
          u.avatar_url  AS user_avatar_url
        FROM reviews r
        JOIN users u ON u.id = r.user_id
        WHERE r.book_id = ${bookId}
        ORDER BY r.created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `,
      sql`
        SELECT COUNT(*)::int AS total FROM reviews WHERE book_id = ${bookId}
      `,
    ]);

    return res.status(200).json({
      items: items.map((r) => ({
        id:        r.id,
        rating:    r.rating,
        body:      r.body,
        startDate: r.start_date,
        endDate:   r.end_date,
        createdAt: r.created_at,
        user: {
          id:          r.user_id,
          username:    r.user_username,
          displayName: r.user_display_name,
          avatarUrl:   r.user_avatar_url,
        },
      })),
      total: countRows[0].total,
      limit,
      offset,
    });
  }

  // POST
  let clerkId: string;
  try {
    ({ clerkId } = await requireAuth(req));
  } catch (err) {
    const { status, error } = err as AuthError;
    return res.status(status).json({ error });
  }

  const { bookId, rating, body, startDate, endDate } = req.body ?? {};

  if (!bookId) {
    return res.status(400).json({ error: 'bookId is required' });
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'rating must be an integer between 1 and 5' });
  }

  const userRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (userRows.length === 0) {
    return res.status(401).json({ error: 'User not found' });
  }
  const userId = userRows[0].id;

  const inLibrary = await sql`
    SELECT id FROM user_books WHERE user_id = ${userId} AND book_id = ${bookId}
  `;
  if (inLibrary.length === 0) {
    return res.status(422).json({ error: 'Book not in user library' });
  }

  try {
    const inserted = await sql`
      INSERT INTO reviews (user_id, book_id, rating, body, start_date, end_date)
      VALUES (${userId}, ${bookId}, ${rating}, ${body ?? null}, ${startDate ?? null}, ${endDate ?? null})
      RETURNING id, user_id, book_id, rating, body, start_date, end_date, created_at
    `;
    const r = inserted[0];
    return res.status(201).json({
      id:        r.id,
      userId:    r.user_id,
      bookId:    r.book_id,
      rating:    r.rating,
      body:      r.body,
      startDate: r.start_date,
      endDate:   r.end_date,
      createdAt: r.created_at,
    });
  } catch (err: any) {
    if (err?.code === '23505') {
      return res.status(409).json({ error: 'Review already exists for this book' });
    }
    console.error('Error creating review:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
