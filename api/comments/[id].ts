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

  const sql = neon(process.env.DATABASE_URL!);
  const id  = req.query.id as string;

  const commentRows = await sql`
    SELECT c.id, c.user_id, c.content, c.post_id, c.created_at, c.updated_at,
           p.user_id AS post_author_id
    FROM comments c
    JOIN posts p ON p.id = c.post_id
    WHERE c.id = ${id}
  `;
  if (commentRows.length === 0) {
    return res.status(404).json({ error: 'Comment not found' });
  }
  const comment = commentRows[0];

  const callerRows = await sql`SELECT id, role FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) {
    return res.status(401).json({ error: 'User not found' });
  }
  const caller = callerRows[0];
  const isCommentAuthor = caller.id === (comment.user_id      as string);
  const isPostAuthor    = caller.id === (comment.post_author_id as string);
  const isAdmin         = caller.role === 'admin';

  if (req.method === 'PATCH') {
    if (!isCommentAuthor) {
      return res.status(403).json({ error: 'Forbidden: only the comment author can edit' });
    }
    const { content } = req.body ?? {};
    if (!content) return res.status(400).json({ error: 'content is required' });

    const rows = await sql`
      UPDATE comments SET content = ${content}
      WHERE id = ${id}
      RETURNING id, post_id, user_id, content, created_at, updated_at
    `;
    const r = rows[0];
    return res.status(200).json({
      id:        r.id,
      postId:    r.post_id,
      userId:    r.user_id,
      content:   r.content,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    });
  }

  // DELETE
  if (!isCommentAuthor && !isPostAuthor && !isAdmin) {
    return res.status(403).json({ error: 'Forbidden: insufficient permissions' });
  }

  await sql`DELETE FROM comments WHERE id = ${id}`;
  return res.status(204).end();
}
