import { env } from './env.js';

/** CORS origin check shared by Express and Socket.IO. Entries like `*.vercel.app` match subdomains. */
export function isAllowedOrigin(origin: string | undefined) {
  if (!origin) return true; // same-origin, curl, server-to-server
  return env.clientOrigins.some((allowed) =>
    allowed.startsWith('*.') ? origin.endsWith(allowed.slice(1)) : origin === allowed,
  );
}
