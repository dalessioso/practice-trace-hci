import type { NextFunction, Request, Response } from 'express';
import { verifyToken } from '../lib/jwt.js';
import { HttpError } from '../lib/httpError.js';
import { prisma } from '../lib/prisma.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: { id: string; email: string; displayName: string };
    }
  }
}

/** Users already upserted this process, so we only write on first sight (or changed email). */
const knownUsers = new Map<string, string>();

/** Ensures a local User row exists for a Supabase auth user. */
export async function ensureUser(claims: { sub: string; email: string; displayName: string }) {
  if (knownUsers.get(claims.sub) === claims.email) return;
  await prisma.user.upsert({
    where: { id: claims.sub },
    create: { id: claims.sub, email: claims.email, displayName: claims.displayName },
    update: { email: claims.email },
  });
  knownUsers.set(claims.sub, claims.email);
}

/**
 * Verifies the Supabase JWT in `Authorization: Bearer <token>` and attaches `req.user`.
 * Responds 401 if the header is missing or the token is invalid.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw new HttpError(401, 'Missing bearer token');
  try {
    const claims = await verifyToken(header.slice(7));
    await ensureUser(claims);
    const user = await prisma.user.findUnique({ where: { id: claims.sub } });
    req.user = {
      id: claims.sub,
      email: claims.email,
      displayName: user?.displayName ?? claims.displayName,
    };
  } catch (err) {
    throw new HttpError(401, 'Invalid or expired token');
  }
  next();
}
