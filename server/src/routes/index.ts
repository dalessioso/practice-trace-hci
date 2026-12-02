import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { UpdateProfileBody } from '../validators/schemas.js';
import * as bandController from '../controllers/bandController.js';
import { bandsRouter } from './bands.js';
import { songsRouter } from './songs.js';
import { devRouter } from './dev.js';
import { env } from '../lib/env.js';

/** Root API router mounted at /api. Everything except /health and /dev requires auth. */
export const api = Router();

/** GET /api/health — liveness probe for Render. */
api.get('/health', (_req, res) => {
  res.json({ ok: true, devAuth: env.DEV_AUTH });
});

if (env.DEV_AUTH) api.use('/dev', devRouter);

api.use(requireAuth);
/** GET /api/me — profile plus bands. PATCH /api/me — update display name. */
api.get('/me', bandController.me);
api.patch('/me', validate({ body: UpdateProfileBody }), bandController.updateProfile);
api.use('/bands', bandsRouter);
api.use('/songs', songsRouter);
