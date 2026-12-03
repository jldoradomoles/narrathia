import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';

export const config = {
  api: { bodyParser: false },
};

async function getRawBody(req: VercelRequest): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const svixId = req.headers['svix-id'] as string | undefined;
  const svixTimestamp = req.headers['svix-timestamp'] as string | undefined;
  const svixSignature = req.headers['svix-signature'] as string | undefined;

  if (!svixId || !svixTimestamp || !svixSignature) {
    return res.status(400).json({ error: 'Missing svix headers' });
  }

  const rawBody = await getRawBody(req);

  const { Webhook } = await import('svix');
  const wh = new Webhook(process.env.CLERK_WEBHOOK_SECRET!);
  let event: { type: string; data: Record<string, unknown> };
  try {
    event = wh.verify(rawBody, {
      'svix-id': svixId,
      'svix-timestamp': svixTimestamp,
      'svix-signature': svixSignature,
    }) as unknown as typeof event;
  } catch {
    return res.status(400).json({ error: 'Invalid webhook signature' });
  }

  const sql = neon(process.env.DATABASE_URL!);
  const clerkId = event.data.id as string;

  try {
    if (event.type === 'user.updated') {
      const avatarUrl = (event.data.image_url as string | null) ?? null;
      await sql`
        UPDATE users
        SET avatar_url = ${avatarUrl}, updated_at = now()
        WHERE clerk_id = ${clerkId}
      `;
    } else if (event.type === 'user.deleted') {
      await sql`DELETE FROM users WHERE clerk_id = ${clerkId}`;
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    console.error('Webhook DB error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
