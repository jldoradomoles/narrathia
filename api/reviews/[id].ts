import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'PATCH' && req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let clerkId: string;
  try {
    ({ clerkId } = await requireAuth(req));
  } catch (err) {
    const { status, error } = err as AuthError;
    return res.status(status).json({ error });
  }

  const id = req.query.id as string;
  const sql = neon(process.env.DATABASE_URL!);

  // Verificar propiedad
  const ownerRows = await sql`
    SELECT r.id FROM reviews r
    JOIN users u ON u.id = r.user_id
    WHERE r.id = ${id} AND u.clerk_id = ${clerkId}
  `;
  if (ownerRows.length === 0) {
    const existsRows = await sql`SELECT id FROM reviews WHERE id = ${id}`;
    return existsRows.length === 0
      ? res.status(404).json({ error: 'Review not found' })
      : res.status(403).json({ error: 'Forbidden' });
  }

  if (req.method === 'DELETE') {
    await sql`DELETE FROM reviews WHERE id = ${id}`;
    return res.status(204).end();
  }

  // PATCH
  const { rating, body, startDate, endDate } = req.body ?? {};

  if (rating === undefined && body === undefined && startDate === undefined && endDate === undefined) {
    return res.status(400).json({ error: 'No fields to update' });
  }
  if (rating !== undefined && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
    return res.status(400).json({ error: 'rating must be an integer between 1 and 5' });
  }

  const rows = await sql`
    UPDATE reviews SET
      rating     = ${rating     !== undefined ? rating     : sql.unsafe('rating')},
      body       = ${body       !== undefined ? body       : sql.unsafe('body')},
      start_date = ${startDate  !== undefined ? startDate  : sql.unsafe('start_date')},
      end_date   = ${endDate    !== undefined ? endDate    : sql.unsafe('end_date')}
    WHERE id = ${id}
    RETURNING id, user_id, book_id, rating, body, start_date, end_date, created_at, updated_at
  `;

  const r = rows[0];
  return res.status(200).json({
    id:        r.id,
    userId:    r.user_id,
    bookId:    r.book_id,
    rating:    r.rating,
    body:      r.body,
    startDate: r.start_date,
    endDate:   r.end_date,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  });
}
