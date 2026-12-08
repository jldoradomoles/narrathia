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
    SELECT ub.id, ub.user_id
    FROM user_books ub
    JOIN users u ON u.id = ub.user_id
    WHERE ub.id = ${id} AND u.clerk_id = ${clerkId}
  `;
  if (ownerRows.length === 0) {
    // Comprobar si el registro existe pero pertenece a otro usuario
    const existsRows = await sql`SELECT id FROM user_books WHERE id = ${id}`;
    if (existsRows.length === 0) {
      return res.status(404).json({ error: 'Entry not found' });
    }
    return res.status(403).json({ error: 'Forbidden' });
  }

  if (req.method === 'DELETE') {
    await sql`DELETE FROM user_books WHERE id = ${id}`;
    return res.status(204).end();
  }

  // PATCH
  const { status, currentPage, startDate, endDate, isFavorite } = req.body ?? {};

  if (
    status      === undefined &&
    currentPage === undefined &&
    startDate   === undefined &&
    endDate     === undefined &&
    isFavorite  === undefined
  ) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  const rows = await sql`
    UPDATE user_books SET
      status       = ${status      !== undefined ? status      : sql.unsafe('status')},
      current_page = ${currentPage !== undefined ? currentPage : sql.unsafe('current_page')},
      start_date   = ${startDate   !== undefined ? startDate   : sql.unsafe('start_date')},
      end_date     = ${endDate     !== undefined ? endDate     : sql.unsafe('end_date')},
      is_favorite  = ${isFavorite  !== undefined ? isFavorite  : sql.unsafe('is_favorite')}
    WHERE id = ${id}
    RETURNING id, user_id, book_id, status, current_page, start_date, end_date,
              is_favorite, created_at, updated_at
  `;

  const r = rows[0];
  return res.status(200).json({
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
}
