import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sql = neon(process.env.DATABASE_URL!);

  if (req.method === 'GET') {
    const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset = parseInt(req.query.offset as string) || 0;

    const [items, countRows] = await Promise.all([
      sql`
        SELECT
          c.id, c.name, c.description, c.cover_url, c.is_public, c.created_at,
          COUNT(cm.user_id)::int AS member_count
        FROM clubs c
        LEFT JOIN club_members cm ON cm.club_id = c.id
        GROUP BY c.id
        ORDER BY c.created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `,
      sql`SELECT COUNT(*)::int AS total FROM clubs`,
    ]);

    return res.status(200).json({
      items: items.map((r) => ({
        id:          r.id,
        name:        r.name,
        description: r.description,
        coverUrl:    r.cover_url,
        isPublic:    r.is_public,
        memberCount: r.member_count,
        createdAt:   r.created_at,
      })),
      total:  countRows[0].total,
      limit,
      offset,
    });
  }

  // POST — requiere autenticación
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

  const { name, description, coverUrl } = req.body ?? {};
  if (!name) {
    return res.status(400).json({ error: 'name is required' });
  }

  const inserted = await sql`
    INSERT INTO clubs (name, description, cover_url, is_public, creator_id)
    VALUES (${name}, ${description ?? null}, ${coverUrl ?? null}, true, ${userId})
    RETURNING id, name, description, cover_url, is_public, creator_id, created_at
  `;
  const club = inserted[0];

  await sql`
    INSERT INTO club_members (club_id, user_id, role)
    VALUES (${club.id}, ${userId}, 'admin')
  `;

  return res.status(201).json({
    id:          club.id,
    name:        club.name,
    description: club.description,
    coverUrl:    club.cover_url,
    isPublic:    club.is_public,
    creatorId:   club.creator_id,
    createdAt:   club.created_at,
  });
}
