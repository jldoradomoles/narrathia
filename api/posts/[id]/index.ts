import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'PATCH' && req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sql = neon(process.env.DATABASE_URL!);
  const id  = req.query.id as string;

  const postRows = await sql`
    SELECT
      p.id, p.user_id, p.title, p.content, p.club_id, p.book_id,
      p.created_at, p.updated_at,
      u.username, u.display_name, u.avatar_url,
      (SELECT COUNT(*)::int FROM post_likes pl WHERE pl.post_id = p.id) AS like_count,
      (SELECT COUNT(*)::int FROM comments   c  WHERE c.post_id  = p.id) AS comment_count
    FROM posts p
    JOIN users u ON u.id = p.user_id
    WHERE p.id = ${id}
  `;
  if (postRows.length === 0) {
    return res.status(404).json({ error: 'Post not found' });
  }
  const post = postRows[0];

  if (req.method === 'GET') {
    return res.status(200).json({
      id:           post.id,
      title:        post.title,
      content:      post.content,
      clubId:       post.club_id,
      bookId:       post.book_id,
      likeCount:    post.like_count,
      commentCount: post.comment_count,
      createdAt:    post.created_at,
      updatedAt:    post.updated_at,
      user: {
        id:          post.user_id,
        username:    post.username,
        displayName: post.display_name,
        avatarUrl:   post.avatar_url,
      },
    });
  }

  // PATCH / DELETE — requieren auth
  let clerkId: string;
  try {
    ({ clerkId } = await requireAuth(req));
  } catch (err) {
    const { status, error } = err as AuthError;
    return res.status(status).json({ error });
  }

  const callerRows = await sql`SELECT id, role FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) {
    return res.status(401).json({ error: 'User not found' });
  }
  const caller = callerRows[0];
  const isAuthor = caller.id === (post.user_id as string);
  const isAdmin  = caller.role === 'admin';

  if (!isAuthor && !isAdmin) {
    return res.status(403).json({ error: 'Forbidden: author or admin required' });
  }

  if (req.method === 'DELETE') {
    await sql`DELETE FROM posts WHERE id = ${id}`;
    return res.status(204).end();
  }

  // PATCH
  const { title, content } = req.body ?? {};
  const rows = await sql`
    UPDATE posts SET
      title   = ${title   !== undefined ? title   : sql.unsafe('title')},
      content = ${content !== undefined ? content : sql.unsafe('content')}
    WHERE id = ${id}
    RETURNING id, user_id, title, content, club_id, book_id, created_at, updated_at
  `;
  const r = rows[0];
  return res.status(200).json({
    id:        r.id,
    userId:    r.user_id,
    title:     r.title,
    content:   r.content,
    clubId:    r.club_id,
    bookId:    r.book_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  });
}
