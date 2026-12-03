import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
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

function verifySignature(
  rawBody: Buffer,
  svixId: string,
  svixTimestamp: string,
  svixSignature: string,
  secret: string
): boolean {
  const secretBytes = Buffer.from(secret.replace('whsec_', ''), 'base64');
  const signedContent = `${svixId}.${svixTimestamp}.${rawBody.toString()}`;
  const hmac = crypto.createHmac('sha256', secretBytes);
  hmac.update(signedContent);
  const computed = hmac.digest('base64');
  return svixSignature.split(' ').some((sig) => sig.split(',')[1] === computed);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  console.log('[clerk-webhook] handler v2 - no svix');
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

  const valid = verifySignature(
    rawBody,
    svixId,
    svixTimestamp,
    svixSignature,
    process.env.CLERK_WEBHOOK_SECRET!
  );

  if (!valid) {
    return res.status(400).json({ error: 'Invalid webhook signature' });
  }

  const event = JSON.parse(rawBody.toString()) as {
    type: string;
    data: Record<string, unknown>;
  };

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
