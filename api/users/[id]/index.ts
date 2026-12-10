import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let clerkId: string;
  try {
    ({ clerkId } = await requireAuth(req));
  } catch (err) {
    const { status, error } = err as AuthError;
    return res.status(status).json({ error });
  }

  const targetId = req.query.id as string;
  const sql = neon(process.env.DATABASE_URL!);

  // Verificar que el usuario autenticado es admin
  const callerRows = await sql`
    SELECT id, role FROM users WHERE clerk_id = ${clerkId}
  `;
  if (callerRows.length === 0) {
    return res.status(401).json({ error: 'Authenticated user not found' });
  }
  const caller = callerRows[0];
  if (caller.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: admin role required' });
  }

  // Un admin no puede eliminarse a sí mismo
  if (caller.id === targetId) {
    return res.status(400).json({ error: 'An admin cannot delete their own account' });
  }

  const deleted = await sql`
    DELETE FROM users WHERE id = ${targetId} RETURNING id
  `;
  if (deleted.length === 0) {
    return res.status(404).json({ error: 'User not found' });
  }

  return res.status(204).end();
}
