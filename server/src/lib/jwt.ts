/**
 * Supabase JWT verification.
 * - HS256 tokens (legacy projects, and local DEV_AUTH tokens) are verified with SUPABASE_JWT_SECRET.
 * - Asymmetric tokens (ES256/RS256, newer projects) are verified against the project's JWKS.
 */
import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify, SignJWT, type JWTPayload } from 'jose';
import { env } from './env.js';

export type AuthClaims = {
  sub: string;
  email: string;
  displayName: string;
};

const secret = env.SUPABASE_JWT_SECRET ? new TextEncoder().encode(env.SUPABASE_JWT_SECRET) : null;
const jwks = env.SUPABASE_URL
  ? createRemoteJWKSet(new URL(`${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`))
  : null;

/**
 * Verifies a bearer token and returns the normalised claims.
 * @throws if the token is invalid, expired, or no verification key is configured
 */
export async function verifyToken(token: string): Promise<AuthClaims> {
  const { alg } = decodeProtectedHeader(token);
  let payload: JWTPayload;
  if (alg === 'HS256') {
    if (!secret) throw new Error('HS256 token but SUPABASE_JWT_SECRET is not set');
    ({ payload } = await jwtVerify(token, secret, { algorithms: ['HS256'] }));
  } else {
    if (!jwks) throw new Error('Asymmetric token but SUPABASE_URL is not set');
    ({ payload } = await jwtVerify(token, jwks));
  }
  if (!payload.sub) throw new Error('Token has no subject');
  const meta = (payload.user_metadata ?? {}) as Record<string, unknown>;
  const email = String(payload.email ?? meta.email ?? `${payload.sub}@users.local`);
  const displayName = String(meta.display_name ?? meta.full_name ?? email.split('@')[0]);
  return { sub: payload.sub, email, displayName };
}

/** Issues a Supabase-shaped HS256 token. Used only by DEV_AUTH and tests. */
export async function signDevToken(user: { id: string; email: string; displayName: string }) {
  if (!secret) throw new Error('SUPABASE_JWT_SECRET required for dev tokens');
  return new SignJWT({
    email: user.email,
    role: 'authenticated',
    user_metadata: { display_name: user.displayName },
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(user.id)
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secret);
}
