import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireAuth, type AuthError } from '../../_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'PATCH' && req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sql = neon(process.env.DATABASE_URL!);
  const id  = req.query.id as string;

  const clubRows = await sql`SELECT * FROM clubs WHERE id = ${id}`;
  if (clubRows.length === 0) {
    return res.status(404).json({ error: 'Club not found' });
  }
  const club = clubRows[0];

  if (req.method === 'GET') {
    return res.status(200).json({
      id:          club.id,
      name:        club.name,
      description: club.description,
      coverUrl:    club.cover_url,
      isPublic:    club.is_public,
      creatorId:   club.creator_id,
      createdAt:   club.created_at,
      updatedAt:   club.updated_at,
    });
  }

  // PATCH / DELETE — requieren autenticación
  let clerkId: string;
  try {
    ({ clerkId } = await requireAuth(req));
  } catch (err) {
    const { status, error } = err as AuthError;
    return res.status(status).json({ error });
  }

  const callerRows = await sql`SELECT id FROM users WHERE clerk_id = ${clerkId}`;
  if (callerRows.length === 0) {
    return res.status(401).json({ error: 'User not found' });
  }
  const userId = callerRows[0].id as string;

  // patrón club-admin: creator siempre tiene permiso; otros deben tener role 'admin'
  const isCreator = userId === (club.creator_id as string);
  if (!isCreator) {
    const memberRows = await sql`
      SELECT role FROM club_members WHERE club_id = ${id} AND user_id = ${userId}
    `;
    if (memberRows.length === 0 || memberRows[0].role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: club admin required' });
    }
  }

  if (req.method === 'DELETE') {
    await sql`DELETE FROM clubs WHERE id = ${id}`;
    return res.status(204).end();
  }

  // PATCH
  const { name, description, coverUrl } = req.body ?? {};
  const rows = await sql`
    UPDATE clubs SET
      name        = ${name        !== undefined ? name        : sql.unsafe('name')},
      description = ${description !== undefined ? description : sql.unsafe('description')},
      cover_url   = ${coverUrl    !== undefined ? coverUrl    : sql.unsafe('cover_url')}
    WHERE id = ${id}
    RETURNING id, name, description, cover_url, is_public, creator_id, created_at, updated_at
  `;
  const r = rows[0];
  return res.status(200).json({
    id:          r.id,
    name:        r.name,
    description: r.description,
    coverUrl:    r.cover_url,
    isPublic:    r.is_public,
    creatorId:   r.creator_id,
    createdAt:   r.created_at,
    updatedAt:   r.updated_at,
  });
}
