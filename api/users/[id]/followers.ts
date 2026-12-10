import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sql    = neon(process.env.DATABASE_URL!);
  const userId = req.query.id as string;

  const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
  const offset = parseInt(req.query.offset as string) || 0;

  const [items, countRows] = await Promise.all([
    sql`
      SELECT u.id, u.username, u.display_name, u.avatar_url
      FROM user_follows uf
      JOIN users u ON u.id = uf.follower_id
      WHERE uf.following_id = ${userId}
      ORDER BY uf.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `,
    sql`SELECT COUNT(*)::int AS total FROM user_follows WHERE following_id = ${userId}`,
  ]);

  return res.status(200).json({
    items: items.map((r) => ({
      id:          r.id,
      username:    r.username,
      displayName: r.display_name,
      avatarUrl:   r.avatar_url,
    })),
    total: countRows[0].total,
    limit,
    offset,
  });
}
