import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sql = neon(process.env.DATABASE_URL!);

  if (req.method === 'GET') {
    const scope    = typeof req.query.scope  === 'string' ? req.query.scope  : null;
    const clubId   = typeof req.query.clubId === 'string' ? req.query.clubId : null;
    const bookId   = typeof req.query.bookId === 'string' ? req.query.bookId : null;
    const limit    = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset   = parseInt(req.query.offset as string) || 0;

    const [items, countRows] = await Promise.all([
      sql`
        SELECT
          p.id, p.title, p.content, p.club_id, p.book_id, p.created_at,
          u.id AS user_id, u.username, u.display_name, u.avatar_url,
          (SELECT COUNT(*)::int FROM post_likes  pl WHERE pl.post_id    = p.id) AS like_count,
          (SELECT COUNT(*)::int FROM comments     c  WHERE c.post_id    = p.id) AS comment_count
        FROM posts p
        JOIN users u ON u.id = p.user_id
        WHERE
          (${scope}::text    IS NULL OR ${scope}    != 'global' OR p.club_id IS NULL)
          AND (${clubId}::text IS NULL OR p.club_id  = ${clubId}::uuid)
          AND (${bookId}::text IS NULL OR p.book_id  = ${bookId}::uuid)
        ORDER BY p.created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `,
      sql`
        SELECT COUNT(*)::int AS total
        FROM posts p
        WHERE
          (${scope}::text    IS NULL OR ${scope}    != 'global' OR p.club_id IS NULL)
          AND (${clubId}::text IS NULL OR p.club_id  = ${clubId}::uuid)
          AND (${bookId}::text IS NULL OR p.book_id  = ${bookId}::uuid)
      `,
    ]);

    return res.status(200).json({
      items: items.map((r) => ({
        id:           r.id,
        title:        r.title,
        content:      r.content,
        clubId:       r.club_id,
        bookId:       r.book_id,
        likeCount:    r.like_count,
        commentCount: r.comment_count,
        createdAt:    r.created_at,
        user: {
          id:          r.user_id,
          username:    r.username,
          displayName: r.display_name,
          avatarUrl:   r.avatar_url,
        },
      })),
      total:  countRows[0].total,
      limit,
      offset,
    });
  }

  // POST — requiere auth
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

  const { title, content, clubId, bookId } = req.body ?? {};
  if (!title)   return res.status(400).json({ error: 'title is required' });
  if (!content) return res.status(400).json({ error: 'content is required' });

  if (clubId) {
    const clubRows = await sql`SELECT id FROM clubs WHERE id = ${clubId}`;
    if (clubRows.length === 0) {
      return res.status(404).json({ error: 'Club not found' });
    }
    const memberRows = await sql`
      SELECT 1 FROM club_members WHERE club_id = ${clubId} AND user_id = ${userId}
    `;
    if (memberRows.length === 0) {
      return res.status(403).json({ error: 'Forbidden: must be a member of this club' });
    }
  }

  const inserted = await sql`
    INSERT INTO posts (user_id, title, content, club_id, book_id)
    VALUES (${userId}, ${title}, ${content}, ${clubId ?? null}, ${bookId ?? null})
    RETURNING id, user_id, title, content, club_id, book_id, created_at
  `;
  const r = inserted[0];
  return res.status(201).json({
    id:        r.id,
    userId:    r.user_id,
    title:     r.title,
    content:   r.content,
    clubId:    r.club_id,
    bookId:    r.book_id,
    createdAt: r.created_at,
  });
}
