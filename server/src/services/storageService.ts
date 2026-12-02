/**
 * Uploads MIDI files to Supabase Storage using the server-only service role key.
 * If storage is not configured (local dev), uploads are skipped and null is returned.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { env } from '../lib/env.js';

let client: SupabaseClient | null = null;
if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
  client = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
}

/**
 * Stores a MIDI file under `<bandId>/<uuid>.mid`.
 * @returns the storage path (the bucket is private; clients get signed URLs), or null when disabled
 */
export async function uploadMidi(bandId: string, file: Buffer): Promise<string | null> {
  if (!client) return null;
  const path = `${bandId}/${randomUUID()}.mid`;
  const { error } = await client.storage
    .from(env.SUPABASE_MIDI_BUCKET)
    .upload(path, file, { contentType: 'audio/midi', upsert: false });
  if (error) {
    console.error('MIDI upload failed', error.message);
    return null;
  }
  return path;
}

/** Creates a short-lived signed URL for a stored MIDI file. */
export async function signedMidiUrl(path: string | null): Promise<string | null> {
  if (!client || !path) return null;
  const { data } = await client.storage.from(env.SUPABASE_MIDI_BUCKET).createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}
