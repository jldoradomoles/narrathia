import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../_auth';

const NARRA_TIERS = ['bronce', 'plata', 'oro'] as const;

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

  const callerRows = await sql`SELECT role FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) {
    return res.status(401).json({ error: 'User not found' });
  }
  if (callerRows[0].role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: admin role required' });
  }

  const id = req.query.id as string;

  const existsRows = await sql`SELECT id FROM challenges WHERE id = ${id}`;
  if (existsRows.length === 0) {
    return res.status(404).json({ error: 'Challenge not found' });
  }

  if (req.method === 'DELETE') {
    await sql`DELETE FROM challenges WHERE id = ${id}`;
    return res.status(204).end();
  }

  // PATCH
  const { title, description, type, targetValue, durationDays, narraTier, narraQuantity } = req.body ?? {};

  if (type !== undefined) {
    return res.status(400).json({ error: 'type cannot be changed after creation' });
  }
  if (
    title === undefined && description === undefined && targetValue === undefined &&
    durationDays === undefined && narraTier === undefined && narraQuantity === undefined
  ) {
    return res.status(400).json({ error: 'No fields to update' });
  }
  if (targetValue !== undefined && (!Number.isInteger(targetValue) || targetValue < 1)) {
    return res.status(400).json({ error: 'targetValue must be a positive integer' });
  }
  if (narraTier !== undefined && !NARRA_TIERS.includes(narraTier)) {
    return res.status(400).json({ error: `narraTier must be one of: ${NARRA_TIERS.join(', ')}` });
  }

  const rows = await sql`
    UPDATE challenges SET
      title         = ${title         !== undefined ? title         : sql.unsafe('title')},
      description   = ${description   !== undefined ? description   : sql.unsafe('description')},
      target_value  = ${targetValue   !== undefined ? targetValue   : sql.unsafe('target_value')},
      duration_days = ${durationDays  !== undefined ? durationDays  : sql.unsafe('duration_days')},
      narra_tier    = ${narraTier     !== undefined ? narraTier     : sql.unsafe('narra_tier')},
      narra_quantity= ${narraQuantity !== undefined ? narraQuantity : sql.unsafe('narra_quantity')}
    WHERE id = ${id}
    RETURNING id, title, description, type, target_value, duration_days,
              is_system, narra_tier, narra_quantity, created_at
  `;
  const r = rows[0];
  return res.status(200).json({
    id:            r.id,
    title:         r.title,
    description:   r.description,
    type:          r.type,
    targetValue:   r.target_value,
    durationDays:  r.duration_days,
    isSystem:      r.is_system,
    narraTier:     r.narra_tier,
    narraQuantity: r.narra_quantity,
    createdAt:     r.created_at,
  });
}
