import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'PATCH') {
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

  if (req.method === 'GET') {
    const rows = await sql`
      SELECT
        u.id, u.clerk_id, u.username, u.display_name,
        u.bio, u.avatar_url, u.role, u.created_at,
        rl.id   AS level_id,
        rl.slug AS level_slug,
        rl.name AS level_name
      FROM users u
      LEFT JOIN reader_levels rl ON rl.id = u.level_id
      WHERE u.clerk_id = ${clerkId}
    `;
    if (rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const r = rows[0];
    return res.status(200).json({
      id:          r.id,
      clerkId:     r.clerk_id,
      username:    r.username,
      displayName: r.display_name,
      bio:         r.bio,
      avatarUrl:   r.avatar_url,
      role:        r.role,
      level:       r.level_id ? { id: r.level_id, slug: r.level_slug, name: r.level_name } : null,
      createdAt:   r.created_at,
    });
  }

  // PATCH
  const { displayName, bio, avatarUrl } = req.body ?? {};

  if (displayName === undefined && bio === undefined && avatarUrl === undefined) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  // undefined = no tocar el campo; null o string = actualizar al valor dado
  const rows = await sql`
    UPDATE users SET
      display_name = ${displayName !== undefined ? displayName : sql.unsafe('display_name')},
      bio          = ${bio         !== undefined ? bio         : sql.unsafe('bio')},
      avatar_url   = ${avatarUrl   !== undefined ? avatarUrl   : sql.unsafe('avatar_url')}
    WHERE clerk_id = ${clerkId}
    RETURNING id, clerk_id, username, display_name, bio, avatar_url, role, created_at
  `;
  if (rows.length === 0) {
    return res.status(404).json({ error: 'User not found' });
  }
  const r = rows[0];
  return res.status(200).json({
    id:          r.id,
    clerkId:     r.clerk_id,
    username:    r.username,
    displayName: r.display_name,
    bio:         r.bio,
    avatarUrl:   r.avatar_url,
    role:        r.role,
    createdAt:   r.created_at,
  });
}
