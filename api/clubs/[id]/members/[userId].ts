import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../../../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'DELETE' && req.method !== 'PATCH') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let clerkId: string;
  try {
    ({ clerkId } = await requireAuth(req));
  } catch (err) {
    const { status, error } = err as AuthError;
    return res.status(status).json({ error });
  }

  const sql      = neon(process.env.DATABASE_URL!);
  const clubId   = req.query.id     as string;
  const targetId = req.query.userId as string;

  const callerRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) {
    return res.status(401).json({ error: 'User not found' });
  }
  const callerId = callerRows[0].id as string;

  const memberRows = await sql`
    SELECT role FROM club_members WHERE club_id = ${clubId} AND user_id = ${targetId}
  `;
  if (memberRows.length === 0) {
    return res.status(404).json({ error: 'Member not found in this club' });
  }

  if (req.method === 'DELETE') {
    const isSelf = callerId === targetId;
    if (!isSelf) {
      // expulsión — solo club-admin puede
      const clubRows = await sql`SELECT creator_id FROM clubs WHERE id = ${clubId}`;
      if (clubRows.length === 0) {
        return res.status(404).json({ error: 'Club not found' });
      }
      const isCreator = callerId === (clubRows[0].creator_id as string);
      if (!isCreator) {
        const callerMember = await sql`
          SELECT role FROM club_members WHERE club_id = ${clubId} AND user_id = ${callerId}
        `;
        if (callerMember.length === 0 || callerMember[0].role !== 'admin') {
          return res.status(403).json({ error: 'Forbidden: club admin required' });
        }
      }
    }

    await sql`DELETE FROM club_members WHERE club_id = ${clubId} AND user_id = ${targetId}`;
    return res.status(204).end();
  }

  // PATCH — promover a admin; requiere club-admin
  const clubRows = await sql`SELECT creator_id FROM clubs WHERE id = ${clubId}`;
  if (clubRows.length === 0) {
    return res.status(404).json({ error: 'Club not found' });
  }
  const isCreator = callerId === (clubRows[0].creator_id as string);
  if (!isCreator) {
    const callerMember = await sql`
      SELECT role FROM club_members WHERE club_id = ${clubId} AND user_id = ${callerId}
    `;
    if (callerMember.length === 0 || callerMember[0].role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: club admin required' });
    }
  }

  const { role } = req.body ?? {};
  if (role !== 'admin') {
    return res.status(400).json({ error: "role must be 'admin'" });
  }

  const updated = await sql`
    UPDATE club_members SET role = 'admin'
    WHERE club_id = ${clubId} AND user_id = ${targetId}
    RETURNING user_id, role, joined_at
  `;
  const r = updated[0];
  return res.status(200).json({
    userId:   r.user_id,
    role:     r.role,
    joinedAt: r.joined_at,
  });
}
