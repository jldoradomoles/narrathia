import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'PATCH') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let clerkId: string;
  try {
    ({ clerkId } = await requireAuth(req));
  } catch (err) {
    const { status, error } = err as AuthError;
    return res.status(status).json({ error });
  }

  const id = req.query.id as string;
  const sql = neon(process.env.DATABASE_URL!);

  // Verificar propiedad y estado actual
  const ownerRows = await sql`
    SELECT uc.id, uc.status, uc.progress, c.target_value
    FROM user_challenges uc
    JOIN users u ON u.id = uc.user_id
    JOIN challenges c ON c.id = uc.challenge_id
    WHERE uc.id = ${id} AND u.clerk_id = ${clerkId}
  `;
  if (ownerRows.length === 0) {
    const existsRows = await sql`SELECT id FROM user_challenges WHERE id = ${id}`;
    return existsRows.length === 0
      ? res.status(404).json({ error: 'Entry not found' })
      : res.status(403).json({ error: 'Forbidden' });
  }

  const current = ownerRows[0];
  if (current.status === 'completed' || current.status === 'abandoned') {
    return res.status(400).json({ error: `Cannot modify a ${current.status} challenge` });
  }

  const { progress, status } = req.body ?? {};

  if (progress === undefined && status === undefined) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  // Abandonar tiene prioridad sobre progress
  if (status === 'abandoned') {
    const rows = await sql`
      UPDATE user_challenges SET status = 'abandoned'
      WHERE id = ${id}
      RETURNING id, user_id, challenge_id, status, progress, started_at, completed_at
    `;
    const r = rows[0];
    return res.status(200).json({
      id:          r.id,
      userId:      r.user_id,
      challengeId: r.challenge_id,
      status:      r.status,
      progress:    r.progress,
      startedAt:   r.started_at,
      completedAt: r.completed_at,
    });
  }

  if (progress !== undefined) {
    if (!Number.isInteger(progress) || progress < 0) {
      return res.status(400).json({ error: 'progress must be a non-negative integer' });
    }

    const isComplete = progress >= current.target_value;
    const rows = await sql`
      UPDATE user_challenges SET
        progress     = ${progress},
        status       = ${isComplete ? 'completed' : 'active'},
        completed_at = ${isComplete ? sql.unsafe('now()') : null}
      WHERE id = ${id}
      RETURNING id, user_id, challenge_id, status, progress, started_at, completed_at
    `;
    const r = rows[0];
    return res.status(200).json({
      id:          r.id,
      userId:      r.user_id,
      challengeId: r.challenge_id,
      status:      r.status,
      progress:    r.progress,
      startedAt:   r.started_at,
      completedAt: r.completed_at,
    });
  }

  return res.status(400).json({ error: 'No valid fields to update' });
}
