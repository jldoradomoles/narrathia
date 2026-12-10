import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let clerkId: string;
  try {
    ({ clerkId } = await requireAuth(req));
  } catch (err) {
    const { status, error } = err as AuthError;
    return res.status(status).json({ error });
  }

  const sql    = neon(process.env.DATABASE_URL!);
  const postId = req.query.id as string;

  const postRows = await sql`SELECT id FROM posts WHERE id = ${postId}`;
  if (postRows.length === 0) {
    return res.status(404).json({ error: 'Post not found' });
  }

  const callerRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) {
    return res.status(401).json({ error: 'User not found' });
  }
  const userId = callerRows[0].id as string;

  const existing = await sql`
    SELECT 1 FROM post_likes WHERE post_id = ${postId} AND user_id = ${userId}
  `;

  let liked: boolean;
  if (existing.length > 0) {
    await sql`DELETE FROM post_likes WHERE post_id = ${postId} AND user_id = ${userId}`;
    liked = false;
  } else {
    await sql`INSERT INTO post_likes (post_id, user_id) VALUES (${postId}, ${userId})`;
    liked = true;
  }

  const countRows = await sql`
    SELECT COUNT(*)::int AS total FROM post_likes WHERE post_id = ${postId}
  `;

  return res.status(200).json({
    liked,
    likeCount: countRows[0].total,
  });
}
