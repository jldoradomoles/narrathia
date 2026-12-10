import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../../../_auth';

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

  const sql        = neon(process.env.DATABASE_URL!);
  const clubId     = req.query.id     as string;
  const entryId    = req.query.bookId as string;

  const callerRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) {
    return res.status(401).json({ error: 'User not found' });
  }
  const callerId = callerRows[0].id as string;

  // patrón club-admin
  const clubRows = await sql`SELECT creator_id FROM clubs WHERE id = ${clubId}`;
  if (clubRows.length === 0) {
    return res.status(404).json({ error: 'Club not found' });
  }
  const isCreator = callerId === (clubRows[0].creator_id as string);
  if (!isCreator) {
    const memberRows = await sql`
      SELECT role FROM club_members WHERE club_id = ${clubId} AND user_id = ${callerId}
    `;
    if (memberRows.length === 0 || memberRows[0].role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: club admin required' });
    }
  }

  const entryRows = await sql`SELECT id FROM club_books WHERE id = ${entryId} AND club_id = ${clubId}`;
  if (entryRows.length === 0) {
    return res.status(404).json({ error: 'Club book entry not found' });
  }

  if (req.method === 'DELETE') {
    await sql`DELETE FROM club_books WHERE id = ${entryId}`;
    return res.status(204).end();
  }

  // PATCH
  const { isCurrent, startDate, endDate } = req.body ?? {};
  const rows = await sql`
    UPDATE club_books SET
      is_current = ${isCurrent  !== undefined ? isCurrent  : sql.unsafe('is_current')},
      start_date = ${startDate  !== undefined ? startDate  : sql.unsafe('start_date')},
      end_date   = ${endDate    !== undefined ? endDate    : sql.unsafe('end_date')}
    WHERE id = ${entryId}
    RETURNING id, club_id, book_id, added_by, start_date, end_date, is_current, created_at
  `;
  const r = rows[0];
  return res.status(200).json({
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
