import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../_auth';
import { validateEmotions } from '../_emotions';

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

  const userRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (userRows.length === 0) {
    return res.status(401).json({ error: 'User not found' });
  }
  const userId = userRows[0].id;

  if (req.method === 'GET') {
    const bookId = typeof req.query.bookId === 'string' ? req.query.bookId.trim() : null;
    const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset = parseInt(req.query.offset as string) || 0;

    const [items, countRows] = await Promise.all([
      sql`
        SELECT id, book_id, entry_date, notes, quote, emotions, created_at
        FROM diary_entries
        WHERE user_id = ${userId}
          AND (${bookId}::text IS NULL OR book_id = ${bookId}::uuid)
        ORDER BY entry_date DESC
        LIMIT ${limit} OFFSET ${offset}
      `,
      sql`
        SELECT COUNT(*)::int AS total
        FROM diary_entries
        WHERE user_id = ${userId}
          AND (${bookId}::text IS NULL OR book_id = ${bookId}::uuid)
      `,
    ]);

    return res.status(200).json({
      items: items.map((r) => ({
        id:        r.id,
        bookId:    r.book_id,
        entryDate: r.entry_date,
        notes:     r.notes,
        quote:     r.quote,
        emotions:  r.emotions,
        createdAt: r.created_at,
      })),
      total: countRows[0].total,
      limit,
      offset,
    });
  }

  // POST
  const { bookId, entryDate, notes, quote, emotions } = req.body ?? {};

  if (!bookId) {
    return res.status(400).json({ error: 'bookId is required' });
  }

  const emotionsArr: string[] = Array.isArray(emotions) ? emotions : [];
  const invalid = validateEmotions(emotionsArr);
  if (invalid.length > 0) {
    return res.status(400).json({ error: 'Invalid emotions', invalid });
  }

  const inserted = await sql`
    INSERT INTO diary_entries (user_id, book_id, entry_date, notes, quote, emotions)
    VALUES (
      ${userId},
      ${bookId},
      ${entryDate ?? sql.unsafe('CURRENT_DATE')},
      ${notes ?? null},
      ${quote ?? null},
      ${emotionsArr}
    )
    RETURNING id, user_id, book_id, entry_date, notes, quote, emotions, created_at
  `;
  const r = inserted[0];
  return res.status(201).json({
    id:        r.id,
    userId:    r.user_id,
    bookId:    r.book_id,
    entryDate: r.entry_date,
    notes:     r.notes,
    quote:     r.quote,
    emotions:  r.emotions,
    createdAt: r.created_at,
  });
}
