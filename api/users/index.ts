import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let clerkId: string;
  try {
    ({ clerkId } = await requireAuth(req));
  } catch (err) {
    const { status, error } = err as AuthError;
    return res.status(status).json({ error });
  }

  const { username, displayName } = req.body ?? {};
  if (!username || !displayName) {
    return res.status(400).json({ error: 'username and displayName are required' });
  }

  const sql = neon(process.env.DATABASE_URL!);
  try {
    const rows = await sql`
      INSERT INTO users (clerk_id, username, display_name)
      VALUES (${clerkId}, ${username}, ${displayName})
      RETURNING id, clerk_id, username, display_name, created_at
    `;
    return res.status(200).json(rows[0]);
  } catch (err: any) {
    if (err?.code === '23505') {
      return res.status(409).json({ error: 'Username already taken' });
    }
    console.error('Error creating user:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
