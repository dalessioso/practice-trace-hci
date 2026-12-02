import type { NextFunction, Request, Response } from 'express';
import type { BandMember, Song } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { forbidden, notFound } from '../lib/httpError.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      membership?: BandMember;
      song?: Song;
    }
  }
}

/** Returns the caller's membership or throws 403. */
export async function assertMember(userId: string, bandId: string) {
  const m = await prisma.bandMember.findUnique({ where: { userId_bandId: { userId, bandId } } });
  if (!m) throw forbidden('You are not a member of this band');
  return m;
}

/**
 * Requires the caller to belong to the band in `req.params.bandId`.
 * Attaches `req.membership`.
 */
export async function requireBandMember(req: Request, _res: Response, next: NextFunction) {
  const bandId = String(req.params.bandId);
  const band = await prisma.band.findUnique({ where: { id: bandId }, select: { id: true } });
  if (!band) throw notFound('Band');
  req.membership = await assertMember(req.user!.id, bandId);
  next();
}

/**
 * Loads the song in `req.params.songId` and requires the caller to belong to its band.
 * Attaches `req.song` and `req.membership`.
 */
export async function requireSongMember(req: Request, _res: Response, next: NextFunction) {
  const song = await prisma.song.findUnique({ where: { id: String(req.params.songId) } });
  if (!song) throw notFound('Song');
  req.membership = await assertMember(req.user!.id, song.bandId);
  req.song = song;
  next();
}

/** Requires OWNER role on the already-loaded membership. */
export function requireOwner(req: Request, _res: Response, next: NextFunction) {
  if (req.membership?.role !== 'OWNER') throw forbidden('Only the band owner can do that');
  next();
}
