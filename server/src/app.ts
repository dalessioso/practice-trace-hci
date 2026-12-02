/**
 * Express application: security middleware, CORS allowlist, rate limiting, routes,
 * and the central error handler.
 */
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './lib/env.js';
import { api } from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

/** CORS origin check shared by Express and Socket.IO. */
export function isAllowedOrigin(origin: string | undefined) {
  if (!origin) return true; // same-origin, curl, server-to-server
  return env.clientOrigins.some((allowed) =>
    allowed.startsWith('*.') ? origin.endsWith(allowed.slice(1)) : origin === allowed,
  );
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // Render sits behind a proxy
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) => cb(null, isAllowedOrigin(origin)),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  if (env.NODE_ENV !== 'test') app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  app.use(
    '/api',
    rateLimit({ windowMs: 60_000, limit: 600, standardHeaders: 'draft-8', legacyHeaders: false }),
  );
  app.use('/api', api);
  app.use('/api', notFoundHandler);
  app.get('/', (_req, res) => {
    res.json({ name: 'Practice Trace Studio API', docs: '/api/health' });
  });
  app.use(errorHandler);
  return app;
}
