import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sql    = neon(process.env.DATABASE_URL!);
  const postId = req.query.id as string;

  const postRows = await sql`SELECT id FROM posts WHERE id = ${postId}`;
  if (postRows.length === 0) {
    return res.status(404).json({ error: 'Post not found' });
  }

  if (req.method === 'GET') {
    const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset = parseInt(req.query.offset as string) || 0;

    const [items, countRows] = await Promise.all([
      sql`
        SELECT
          c.id, c.content, c.created_at,
          u.id AS user_id, u.username, u.display_name, u.avatar_url
        FROM comments c
        JOIN users u ON u.id = c.user_id
        WHERE c.post_id = ${postId}
        ORDER BY c.created_at ASC
        LIMIT ${limit} OFFSET ${offset}
      `,
      sql`SELECT COUNT(*)::int AS total FROM comments WHERE post_id = ${postId}`,
    ]);

    return res.status(200).json({
      items: items.map((r) => ({
        id:        r.id,
        content:   r.content,
        createdAt: r.created_at,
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

  const { content } = req.body ?? {};
  if (!content) return res.status(400).json({ error: 'content is required' });

  const inserted = await sql`
    INSERT INTO comments (post_id, user_id, content)
    VALUES (${postId}, ${userId}, ${content})
    RETURNING id, post_id, user_id, content, created_at
  `;
  const r = inserted[0];
  return res.status(201).json({
    id:        r.id,
    postId:    r.post_id,
    userId:    r.user_id,
    content:   r.content,
    createdAt: r.created_at,
  });
}
