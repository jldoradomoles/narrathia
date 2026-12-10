import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../../../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sql    = neon(process.env.DATABASE_URL!);
  const clubId = req.query.id as string;

  const clubRows = await sql`SELECT id FROM clubs WHERE id = ${clubId}`;
  if (clubRows.length === 0) {
    return res.status(404).json({ error: 'Club not found' });
  }

  if (req.method === 'GET') {
    const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset = parseInt(req.query.offset as string) || 0;

    const [items, countRows] = await Promise.all([
      sql`
        SELECT
          cb.id, cb.book_id, cb.added_by, cb.start_date, cb.end_date,
          cb.is_current, cb.created_at,
          b.title AS book_title, b.author AS book_author, b.cover_url AS book_cover_url
        FROM club_books cb
        JOIN books b ON b.id = cb.book_id
        WHERE cb.club_id = ${clubId}
        ORDER BY cb.created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `,
      sql`SELECT COUNT(*)::int AS total FROM club_books WHERE club_id = ${clubId}`,
    ]);

    return res.status(200).json({
      items: items.map((r) => ({
        id:        r.id,
        isCurrent: r.is_current,
        startDate: r.start_date,
        endDate:   r.end_date,
        addedBy:   r.added_by,
        createdAt: r.created_at,
        book: {
          id:       r.book_id,
          title:    r.book_title,
          author:   r.book_author,
          coverUrl: r.book_cover_url,
        },
      })),
      total:  countRows[0].total,
      limit,
      offset,
    });
  }

  // POST — requiere auth + ser miembro
  let clerkId: string;
  try {
    ({ clerkId } = await requireAuth(req));
  } catch (err) {
    const { status, error } = err as AuthError;
    return res.status(status).json({ error });
  }

  const callerRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) {
    return res.status(401).json({ error: 'User not found' });
  }
  const userId = callerRows[0].id as string;

  const memberRows = await sql`
    SELECT 1 FROM club_members WHERE club_id = ${clubId} AND user_id = ${userId}
  `;
  if (memberRows.length === 0) {
    return res.status(403).json({ error: 'Forbidden: must be a member of this club' });
  }

  const { bookId, startDate, endDate, isCurrent } = req.body ?? {};
  if (!bookId) {
    return res.status(400).json({ error: 'bookId is required' });
  }

  const bookRows = await sql`SELECT id FROM books WHERE id = ${bookId}`;
  if (bookRows.length === 0) {
    return res.status(404).json({ error: 'Book not found' });
  }

  const inserted = await sql`
    INSERT INTO club_books (club_id, book_id, added_by, start_date, end_date, is_current)
    VALUES (
      ${clubId}, ${bookId}, ${userId},
      ${startDate ?? null}, ${endDate ?? null},
      ${isCurrent ?? false}
    )
    RETURNING id, club_id, book_id, added_by, start_date, end_date, is_current, created_at
  `;
  const r = inserted[0];
  return res.status(201).json({
    id:        r.id,
    clubId:    r.club_id,
    bookId:    r.book_id,
    addedBy:   r.added_by,
    startDate: r.start_date,
    endDate:   r.end_date,
    isCurrent: r.is_current,
    createdAt: r.created_at,
  });
}
