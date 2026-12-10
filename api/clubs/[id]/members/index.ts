import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../../../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sql     = neon(process.env.DATABASE_URL!);
  const clubId  = req.query.id as string;

  const clubRows = await sql`SELECT id FROM clubs WHERE id = ${clubId}`;
  if (clubRows.length === 0) {
    return res.status(404).json({ error: 'Club not found' });
  }

  if (req.method === 'GET') {
    const members = await sql`
      SELECT
        cm.user_id, cm.role, cm.joined_at,
        u.username, u.display_name, u.avatar_url
      FROM club_members cm
      JOIN users u ON u.id = cm.user_id
      WHERE cm.club_id = ${clubId}
      ORDER BY cm.joined_at ASC
    `;
    return res.status(200).json(
      members.map((r) => ({
        userId:      r.user_id,
        role:        r.role,
        joinedAt:    r.joined_at,
        username:    r.username,
        displayName: r.display_name,
        avatarUrl:   r.avatar_url,
      })),
    );
  }

  // POST — auto-unión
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

  const existing = await sql`
    SELECT 1 FROM club_members WHERE club_id = ${clubId} AND user_id = ${userId}
  `;
  if (existing.length > 0) {
    return res.status(409).json({ error: 'Already a member of this club' });
  }

  const inserted = await sql`
    INSERT INTO club_members (club_id, user_id, role)
    VALUES (${clubId}, ${userId}, 'member')
    RETURNING user_id, role, joined_at
  `;
  const r = inserted[0];
  return res.status(201).json({
    userId:   r.user_id,
    role:     r.role,
    joinedAt: r.joined_at,
  });
}
