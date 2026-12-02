/**
 * Centralised, validated environment configuration.
 * Fails fast at boot if required variables are missing.
 */
import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  SUPABASE_URL: z.string().default(''),
  SUPABASE_JWT_SECRET: z.string().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().default(''),
  SUPABASE_MIDI_BUCKET: z.string().default('midi'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  DEV_AUTH: z
    .string()
    .default('false')
    .transform((v) => v === 'true'),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  /** Parsed CORS allowlist. */
  clientOrigins: parsed.data.CLIENT_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean),
};

if (!env.SUPABASE_JWT_SECRET && !env.SUPABASE_URL) {
  console.error('Set SUPABASE_JWT_SECRET or SUPABASE_URL so tokens can be verified.');
  process.exit(1);
}
if (env.DEV_AUTH && env.NODE_ENV === 'production') {
  console.error('DEV_AUTH must never be enabled in production.');
  process.exit(1);
}
