import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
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

  const userRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (userRows.length === 0) {
    return res.status(401).json({ error: 'User not found' });
  }
  const userId = userRows[0].id;

  if (req.method === 'GET') {
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : null;
    const limit  = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset = parseInt(req.query.offset as string) || 0;

    const [items, countRows] = await Promise.all([
      sql`
        SELECT
          uc.id, uc.status, uc.progress, uc.started_at, uc.completed_at,
          c.id             AS challenge_id,
          c.title          AS challenge_title,
          c.type           AS challenge_type,
          c.target_value   AS challenge_target_value,
          c.narra_tier     AS challenge_narra_tier,
          c.narra_quantity AS challenge_narra_quantity
        FROM user_challenges uc
        JOIN challenges c ON c.id = uc.challenge_id
        WHERE uc.user_id = ${userId}
          AND (${status}::text IS NULL OR uc.status::text = ${status})
        ORDER BY uc.started_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `,
      sql`
        SELECT COUNT(*)::int AS total FROM user_challenges
        WHERE user_id = ${userId}
          AND (${status}::text IS NULL OR status::text = ${status})
      `,
    ]);

    return res.status(200).json({
      items: items.map((r) => ({
        id:          r.id,
        status:      r.status,
        progress:    r.progress,
        startedAt:   r.started_at,
        completedAt: r.completed_at,
        challenge: {
          id:            r.challenge_id,
          title:         r.challenge_title,
          type:          r.challenge_type,
          targetValue:   r.challenge_target_value,
          narraTier:     r.challenge_narra_tier,
          narraQuantity: r.challenge_narra_quantity,
        },
      })),
      total: countRows[0].total,
      limit,
      offset,
    });
  }

  // POST
  const { challengeId } = req.body ?? {};
  if (!challengeId) {
    return res.status(400).json({ error: 'challengeId is required' });
  }

  const challengeExists = await sql`SELECT id FROM challenges WHERE id = ${challengeId}`;
  if (challengeExists.length === 0) {
    return res.status(404).json({ error: 'Challenge not found' });
  }

  try {
    const inserted = await sql`
      INSERT INTO user_challenges (user_id, challenge_id, status, progress)
      VALUES (${userId}, ${challengeId}, 'active', 0)
      RETURNING id, user_id, challenge_id, status, progress, started_at, completed_at
    `;
    const r = inserted[0];
    return res.status(201).json({
      id:          r.id,
      userId:      r.user_id,
      challengeId: r.challenge_id,
      status:      r.status,
      progress:    r.progress,
      startedAt:   r.started_at,
      completedAt: r.completed_at,
    });
  } catch (err: any) {
    if (err?.code === '23505') {
      return res.status(409).json({ error: 'Already participating in this challenge' });
    }
    console.error('Error joining challenge:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
