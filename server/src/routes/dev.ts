/**
 * /api/dev — LOCAL DEVELOPMENT ONLY (mounted when DEV_AUTH=true).
 * Lets you sign in as a seeded demo user without a Supabase project.
 */
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { signDevToken } from '../lib/jwt.js';
import { notFound } from '../lib/httpError.js';
import { validate } from '../middleware/validate.js';

export const devRouter = Router();

/** GET /dev/users — demo accounts available for dev sign-in. */
devRouter.get('/users', async (_req, res) => {
  const users = await prisma.user.findMany({
    where: { email: { endsWith: '@papersuns.demo' } },
    include: { memberships: { select: { instrument: true } } },
    orderBy: { createdAt: 'asc' },
  });
  res.json(users.map((u) => ({ id: u.id, displayName: u.displayName, email: u.email, instrument: u.memberships[0]?.instrument ?? 'OTHER' })));
});

/** POST /dev/login { userId } — returns a Supabase-shaped JWT. */
devRouter.post('/login', validate({ body: z.object({ userId: z.string().min(1) }) }), async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.body.userId } });
  if (!user) throw notFound('User');
  res.json({ accessToken: await signDevToken(user), user });
});
