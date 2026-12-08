import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from './_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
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

  const rows = await sql`
    SELECT tier, quantity FROM user_coins WHERE user_id = ${userId}
  `;

  const coins: Record<string, number> = { bronce: 0, plata: 0, oro: 0 };
  for (const row of rows) {
    coins[row.tier] = row.quantity;
  }

  return res.status(200).json(coins);
}
