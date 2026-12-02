import type { Request, Response } from 'express';
import * as songs from '../services/songService.js';
import { uploadMidi, signedMidiUrl } from '../services/storageService.js';
import { CreateSongBody } from '../validators/schemas.js';
import { badRequest } from '../lib/httpError.js';
import { toBand } from '../sockets/realtime.js';

export async function list(req: Request, res: Response) {
  res.json(await songs.listSongs(String(req.params.bandId)));
}

/**
 * Creates a song. Accepts JSON, or multipart with `file` (.mid) and `data` (JSON string
 * of tracks/sections/tempo produced by the client-side @tonejs/midi parser).
 */
export async function create(req: Request, res: Response) {
  const bandId = String(req.params.bandId);
  let raw: unknown = req.body;
  if (req.file) {
    try {
      raw = JSON.parse(String(req.body.data ?? '{}'));
    } catch {
      throw badRequest('`data` must be valid JSON');
    }
  }
  const input = CreateSongBody.parse(raw);
  const midiPath = req.file ? await uploadMidi(bandId, req.file.buffer) : null;
  const song = await songs.createSong(bandId, input, midiPath);
  toBand(bandId, 'song:created', { actorId: req.user!.id, bandId, songId: song.id });
  res.status(201).json(song);
}

export async function get(req: Request, res: Response) {
  const song = await songs.getSong(req.song!.id);
  res.json({ ...song, midiDownloadUrl: await signedMidiUrl(song.midiFileUrl) });
}

export async function update(req: Request, res: Response) {
  const song = await songs.updateSong(req.song!.id, req.body);
  toBand(song.bandId, 'song:updated', { actorId: req.user!.id, bandId: song.bandId, songId: song.id });
  res.json(song);
}

export async function remove(req: Request, res: Response) {
  await songs.deleteSong(req.song!.id);
  toBand(req.song!.bandId, 'song:deleted', { actorId: req.user!.id, bandId: req.song!.bandId, songId: req.song!.id });
  res.status(204).end();
}
