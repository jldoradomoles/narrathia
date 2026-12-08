import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let clerkId: string;
  try {
    ({ clerkId } = await requireAuth(req));
  } catch (err) {
    const { status, error } = err as AuthError;
    return res.status(status).json({ error });
  }

  const sql = neon(process.env.DATABASE_URL!);

  if (req.method === 'GET') {
    const status     = typeof req.query.status === 'string' ? req.query.status.trim() : null;
    const limit      = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset     = parseInt(req.query.offset as string) || 0;

    const rows = await sql`
      SELECT
        ub.id, ub.status, ub.current_page, ub.start_date, ub.end_date,
        ub.is_favorite, ub.created_at, ub.updated_at,
        b.id        AS book_id,
        b.title     AS book_title,
        b.author    AS book_author,
        b.type      AS book_type,
        b.cover_url AS book_cover_url
      FROM user_books ub
      JOIN users u ON u.id = ub.user_id
      JOIN books b ON b.id = ub.book_id
      WHERE u.clerk_id = ${clerkId}
        AND (${status}::text IS NULL OR ub.status::text = ${status})
      ORDER BY ub.updated_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;

    return res.status(200).json(rows.map((r) => ({
      id:          r.id,
      status:      r.status,
      currentPage: r.current_page,
      startDate:   r.start_date,
      endDate:     r.end_date,
      isFavorite:  r.is_favorite,
      createdAt:   r.created_at,
      updatedAt:   r.updated_at,
      book: {
        id:       r.book_id,
        title:    r.book_title,
        author:   r.book_author,
        type:     r.book_type,
        coverUrl: r.book_cover_url,
      },
    })));
  }

  // POST — Paso 7
  const { bookId, status = 'want' } = req.body ?? {};
  if (!bookId) {
    return res.status(400).json({ error: 'bookId is required' });
  }

  const userRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (userRows.length === 0) {
    return res.status(401).json({ error: 'User not found' });
  }
  const userId = userRows[0].id;

  try {
    const inserted = await sql`
      INSERT INTO user_books (user_id, book_id, status)
      VALUES (${userId}, ${bookId}, ${status})
      RETURNING id, user_id, book_id, status, current_page, start_date, end_date,
                is_favorite, created_at, updated_at
    `;
    const r = inserted[0];
    return res.status(201).json({
      id:          r.id,
      userId:      r.user_id,
      bookId:      r.book_id,
      status:      r.status,
      currentPage: r.current_page,
      startDate:   r.start_date,
      endDate:     r.end_date,
      isFavorite:  r.is_favorite,
      createdAt:   r.created_at,
      updatedAt:   r.updated_at,
    });
  } catch (err: any) {
    if (err?.code === '23505') {
      return res.status(409).json({ error: 'Book already in library' });
    }
    console.error('Error adding user book:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
