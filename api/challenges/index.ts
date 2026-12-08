import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../_auth';

const CHALLENGE_TYPES = [
  'books_count', 'pages_count', 'genre_variety',
  'author_variety', 'reviews_count', 'diary_entries', 'streak_days',
] as const;

const NARRA_TIERS = ['bronce', 'plata', 'oro'] as const;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sql = neon(process.env.DATABASE_URL!);

  if (req.method === 'GET') {
    const typeFilter = typeof req.query.type === 'string' ? req.query.type.trim() : null;
    const limit      = Math.min(parseInt(req.query.limit  as string) || 20, 50);
    const offset     = parseInt(req.query.offset as string) || 0;

    const [items, countRows] = await Promise.all([
      sql`
        SELECT id, title, description, type, target_value, duration_days,
               is_system, narra_tier, narra_quantity, created_at
        FROM challenges
        WHERE (${typeFilter}::text IS NULL OR type::text = ${typeFilter})
        ORDER BY created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `,
      sql`
        SELECT COUNT(*)::int AS total FROM challenges
        WHERE (${typeFilter}::text IS NULL OR type::text = ${typeFilter})
      `,
    ]);

    return res.status(200).json({
      items: items.map((r) => ({
        id:           r.id,
        title:        r.title,
        description:  r.description,
        type:         r.type,
        targetValue:  r.target_value,
        durationDays: r.duration_days,
        isSystem:     r.is_system,
        narraTier:    r.narra_tier,
        narraQuantity: r.narra_quantity,
        createdAt:    r.created_at,
      })),
      total: countRows[0].total,
      limit,
      offset,
    });
  }

  // POST — solo admins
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
  if (callerRows[0].role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: admin role required' });
  }
  const userId = callerRows[0].id;

  const { title, description, type, targetValue, durationDays, narraTier, narraQuantity } = req.body ?? {};

  if (!title) {
    return res.status(400).json({ error: 'title is required' });
  }
  if (!CHALLENGE_TYPES.includes(type)) {
    return res.status(400).json({ error: `type must be one of: ${CHALLENGE_TYPES.join(', ')}` });
  }
  if (!Number.isInteger(targetValue) || targetValue < 1) {
    return res.status(400).json({ error: 'targetValue must be a positive integer' });
  }

  const tier     = NARRA_TIERS.includes(narraTier) ? narraTier : 'bronce';
  const quantity = Number.isInteger(narraQuantity) && narraQuantity > 0 ? narraQuantity : 1;

  const inserted = await sql`
    INSERT INTO challenges
      (title, description, type, target_value, duration_days, is_system, created_by, narra_tier, narra_quantity)
    VALUES
      (${title}, ${description ?? null}, ${type}, ${targetValue},
       ${durationDays ?? null}, false, ${userId}, ${tier}, ${quantity})
    RETURNING id, title, description, type, target_value, duration_days,
              is_system, narra_tier, narra_quantity, created_at
  `;
  const r = inserted[0];
  return res.status(201).json({
    id:           r.id,
    title:        r.title,
    description:  r.description,
    type:         r.type,
    targetValue:  r.target_value,
    durationDays: r.duration_days,
    isSystem:     r.is_system,
    narraTier:    r.narra_tier,
    narraQuantity: r.narra_quantity,
    createdAt:    r.created_at,
  });
}
