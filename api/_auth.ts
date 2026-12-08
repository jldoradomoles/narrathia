import type { VercelRequest } from '@vercel/node';
import { verifyToken } from '@clerk/backend';

export type AuthError = { status: 401; error: string };

export async function requireAuth(req: VercelRequest): Promise<{ clerkId: string }> {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    throw { status: 401, error: 'Missing authorization token' } satisfies AuthError;
  }

  try {
    const payload = await verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY });
    return { clerkId: payload.sub };
  } catch {
    throw { status: 401, error: 'Invalid or expired token' } satisfies AuthError;
  }
}
