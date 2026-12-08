import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../_auth';
import { validateEmotions } from '../_emotions';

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
    SELECT de.id FROM diary_entries de
    JOIN users u ON u.id = de.user_id
    WHERE de.id = ${id} AND u.clerk_id = ${clerkId}
  `;
  if (ownerRows.length === 0) {
    const existsRows = await sql`SELECT id FROM diary_entries WHERE id = ${id}`;
    return existsRows.length === 0
      ? res.status(404).json({ error: 'Entry not found' })
      : res.status(403).json({ error: 'Forbidden' });
  }

  if (req.method === 'DELETE') {
    await sql`DELETE FROM diary_entries WHERE id = ${id}`;
    return res.status(204).end();
  }

  // PATCH
  const { entryDate, notes, quote, emotions } = req.body ?? {};

  if (entryDate === undefined && notes === undefined && quote === undefined && emotions === undefined) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  if (emotions !== undefined) {
    const emotionsArr: string[] = Array.isArray(emotions) ? emotions : [];
    const invalid = validateEmotions(emotionsArr);
    if (invalid.length > 0) {
      return res.status(400).json({ error: 'Invalid emotions', invalid });
    }
  }

  const emotionsVal = emotions !== undefined
    ? emotions as string[]
    : sql.unsafe('emotions');

  const rows = await sql`
    UPDATE diary_entries SET
      entry_date = ${entryDate !== undefined ? entryDate : sql.unsafe('entry_date')},
      notes      = ${notes     !== undefined ? notes     : sql.unsafe('notes')},
      quote      = ${quote     !== undefined ? quote     : sql.unsafe('quote')},
      emotions   = ${emotionsVal}
    WHERE id = ${id}
    RETURNING id, user_id, book_id, entry_date, notes, quote, emotions, created_at, updated_at
  `;

  const r = rows[0];
  return res.status(200).json({
    id:        r.id,
    userId:    r.user_id,
    bookId:    r.book_id,
    entryDate: r.entry_date,
    notes:     r.notes,
    quote:     r.quote,
    emotions:  r.emotions,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  });
}
