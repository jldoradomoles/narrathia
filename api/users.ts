import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyToken } from '@clerk/backend';
import { neon } from '@neondatabase/serverless';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Missing authorization token' });
  }

  let clerkId: string;
  try {
    const payload = await verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY });
    clerkId = payload.sub;
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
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
