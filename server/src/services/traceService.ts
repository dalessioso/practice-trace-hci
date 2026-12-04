/**
 * Practice traces. Private traces are only ever returned to their owner;
 * only shared traces are visible band-wide (Rehearsal, clusters).
 */
import type { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { badRequest, notFound } from '../lib/httpError.js';
import type { CreateTraceBody, UpdateTraceBody } from '../validators/schemas.js';

const userSelect = { select: { id: true, displayName: true } };

/** The caller's own traces for a song, newest first. */
export function listMine(songId: string, userId: string) {
  return prisma.practiceTrace.findMany({
    where: { songId, userId },
    orderBy: [{ bar: 'desc' }, { beat: 'desc' }],
    include: { user: userSelect },
  });
}

/** All shared traces for a song (any member). */
export function listShared(songId: string) {
  return prisma.practiceTrace.findMany({
    where: { songId, isShared: true },
    orderBy: [{ bar: 'asc' }, { beat: 'asc' }],
    include: { user: userSelect },
  });
}

/** Creates a trace owned by the caller (private unless isShared). */
export function createTrace(songId: string, userId: string, barCount: number, beatsPerBar: number, input: z.infer<typeof CreateTraceBody>) {
  if (input.bar > barCount) throw badRequest(`Bar must be between 1 and ${barCount}`);
  if (input.beat > beatsPerBar) throw badRequest(`Beat must be between 1 and ${beatsPerBar}`);
  return prisma.practiceTrace.create({
    data: { songId, userId, ...input },
    include: { user: userSelect },
  });
}

/** Loads a trace the caller owns, or 404 (never reveal other users' private traces). */
async function ownTrace(songId: string, userId: string, id: string) {
  const t = await prisma.practiceTrace.findFirst({ where: { id, songId, userId } });
  if (!t) throw notFound('Trace');
  return t;
}

/** Updates the caller's trace. Returns before/after so callers can broadcast share changes. */
export async function updateTrace(songId: string, userId: string, barCount: number, beatsPerBar: number, id: string, patch: z.infer<typeof UpdateTraceBody>) {
  const before = await ownTrace(songId, userId, id);
  if (patch.bar && patch.bar > barCount) throw badRequest(`Bar must be between 1 and ${barCount}`);
  if (patch.beat && patch.beat > beatsPerBar) throw badRequest(`Beat must be between 1 and ${beatsPerBar}`);
  const after = await prisma.practiceTrace.update({ where: { id }, data: patch, include: { user: userSelect } });
  return { before, after };
}

/** Deletes the caller's trace. */
export async function deleteTrace(songId: string, userId: string, id: string) {
  const t = await ownTrace(songId, userId, id);
  await prisma.practiceTrace.delete({ where: { id } });
  return t;
}

/** Shares (or unshares) all of the caller's traces on a song. */
export async function setAllShared(songId: string, userId: string, isShared: boolean) {
  const { count } = await prisma.practiceTrace.updateMany({
    where: { songId, userId, isShared: !isShared },
    data: { isShared },
  });
  return count;
}
