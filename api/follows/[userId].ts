import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST' && req.method !== 'DELETE') {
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
  const targetId = req.query.userId as string;

  const callerRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) {
    return res.status(401).json({ error: 'User not found' });
  }
  const callerId = callerRows[0].id as string;

  if (req.method === 'GET') {
    const rows = await sql`
      SELECT 1 FROM user_follows WHERE follower_id = ${callerId} AND following_id = ${targetId}
    `;
    return res.status(200).json({ following: rows.length > 0 });
  }

  if (req.method === 'POST') {
    if (callerId === targetId) {
      return res.status(400).json({ error: 'Cannot follow yourself' });
    }

    const targetRows = await sql`SELECT id FROM users WHERE id = ${targetId}`;
    if (targetRows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const existing = await sql`
      SELECT 1 FROM user_follows WHERE follower_id = ${callerId} AND following_id = ${targetId}
    `;
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Already following this user' });
    }

    await sql`INSERT INTO user_follows (follower_id, following_id) VALUES (${callerId}, ${targetId})`;
    return res.status(201).json({ following: true });
  }

  // DELETE
  const existing = await sql`
    SELECT 1 FROM user_follows WHERE follower_id = ${callerId} AND following_id = ${targetId}
  `;
  if (existing.length === 0) {
    return res.status(404).json({ error: 'Not following this user' });
  }

  await sql`DELETE FROM user_follows WHERE follower_id = ${callerId} AND following_id = ${targetId}`;
  return res.status(204).end();
}
