/**
 * CRUD for a song's tracks, sections and rehearsal cues.
 * Every mutation re-syncs the arrangement's `current` JSON.
 */
import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { badRequest, notFound } from '../lib/httpError.js';
import { syncArrangement } from './arrangementService.js';
import type {
  CueInput,
  SectionInput,
  TrackInput,
  UpdateSectionBody,
  UpdateTrackBody,
} from '../validators/schemas.js';

const inRange = (bar: number, barCount: number, what: string) => {
  if (bar > barCount) throw badRequest(`${what} must be on or before bar ${barCount}`);
};

// ---- Tracks ----

/** Lists tracks. Pass `withNotes=false` to omit note data. */
export function listTracks(songId: string, withNotes = true) {
  return prisma.track.findMany({
    where: { songId },
    orderBy: { order: 'asc' },
    ...(withNotes ? {} : { select: { id: true, name: true, instrument: true, order: true, songId: true } }),
  });
}

export async function getTrack(songId: string, id: string) {
  const t = await prisma.track.findFirst({ where: { id, songId } });
  if (!t) throw notFound('Track');
  return t;
}

export async function createTrack(songId: string, input: z.infer<typeof TrackInput>) {
  const count = await prisma.track.count({ where: { songId } });
  const t = await prisma.track.create({
    data: { songId, name: input.name, instrument: input.instrument, notes: input.notes as Prisma.InputJsonValue, order: input.order ?? count },
  });
  await syncArrangement(songId);
  return t;
}

export async function updateTrack(songId: string, barCount: number, id: string, patch: z.infer<typeof UpdateTrackBody>) {
  await getTrack(songId, id);
  if (patch.notes?.some((n) => n.bar > barCount)) throw badRequest(`Notes must be within ${barCount} bars`);
  const t = await prisma.track.update({
    where: { id },
    data: { ...patch, notes: patch.notes as Prisma.InputJsonValue | undefined },
  });
  await syncArrangement(songId);
  return t;
}

export async function deleteTrack(songId: string, id: string) {
  await getTrack(songId, id);
  await prisma.track.delete({ where: { id } });
  await syncArrangement(songId);
}

// ---- Sections ----

export function listSections(songId: string) {
  return prisma.section.findMany({ where: { songId }, orderBy: [{ startBar: 'asc' }, { order: 'asc' }] });
}

export async function createSection(songId: string, barCount: number, input: z.infer<typeof SectionInput>) {
  inRange(input.endBar, barCount, 'Section end');
  const s = await prisma.section.create({ data: { songId, ...input, order: input.order ?? 0 } });
  await syncArrangement(songId);
  return s;
}

export async function updateSection(songId: string, barCount: number, id: string, patch: z.infer<typeof UpdateSectionBody>) {
  const existing = await prisma.section.findFirst({ where: { id, songId } });
  if (!existing) throw notFound('Section');
  const startBar = patch.startBar ?? existing.startBar;
  const endBar = patch.endBar ?? existing.endBar;
  if (endBar < startBar) throw badRequest('End bar must be on or after start bar');
  inRange(endBar, barCount, 'Section end');
  const s = await prisma.section.update({ where: { id }, data: patch });
  await syncArrangement(songId);
  return s;
}

export async function deleteSection(songId: string, id: string) {
  const existing = await prisma.section.findFirst({ where: { id, songId } });
  if (!existing) throw notFound('Section');
  await prisma.section.delete({ where: { id } });
  await syncArrangement(songId);
}

// ---- Cues ----

const cueInclude = { author: { select: { id: true, displayName: true } } };

export function listCues(songId: string) {
  return prisma.cue.findMany({ where: { songId }, orderBy: { bar: 'asc' }, include: cueInclude });
}

export async function createCue(songId: string, barCount: number, authorId: string, input: z.infer<typeof CueInput>) {
  inRange(input.bar, barCount, 'Cue');
  const c = await prisma.cue.create({ data: { songId, authorId, ...input }, include: cueInclude });
  await syncArrangement(songId);
  return c;
}

export async function updateCue(songId: string, barCount: number, id: string, patch: Partial<z.infer<typeof CueInput>>) {
  const existing = await prisma.cue.findFirst({ where: { id, songId } });
  if (!existing) throw notFound('Cue');
  if (patch.bar) inRange(patch.bar, barCount, 'Cue');
  const c = await prisma.cue.update({ where: { id }, data: patch, include: cueInclude });
  await syncArrangement(songId);
  return c;
}

export async function deleteCue(songId: string, id: string) {
  const existing = await prisma.cue.findFirst({ where: { id, songId } });
  if (!existing) throw notFound('Cue');
  await prisma.cue.delete({ where: { id } });
  await syncArrangement(songId);
}
