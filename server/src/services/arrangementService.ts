/**
 * Arrangement (live sections/tracks/cues view) and its version history.
 */
import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { badRequest, notFound } from '../lib/httpError.js';
import type { ArrangementBody } from '../validators/schemas.js';
import type { Note } from '../lib/music.js';

export type ArrangementSnapshot = {
  sections: { name: string; startBar: number; endBar: number; order: number }[];
  tracks: { id: string; name: string; instrument: string; order: number; notes?: Note[] }[];
  cues: { id: string; bar: number; text: string; authorId: string }[];
};

/** Reads live rows and builds a snapshot. `withNotes` includes track note data (for versions). */
async function buildSnapshot(songId: string, withNotes: boolean): Promise<ArrangementSnapshot> {
  const [sections, tracks, cues] = await Promise.all([
    prisma.section.findMany({ where: { songId }, orderBy: [{ startBar: 'asc' }, { order: 'asc' }] }),
    prisma.track.findMany({ where: { songId }, orderBy: { order: 'asc' } }),
    prisma.cue.findMany({ where: { songId }, orderBy: { bar: 'asc' } }),
  ]);
  return {
    sections: sections.map(({ name, startBar, endBar, order }) => ({ name, startBar, endBar, order })),
    tracks: tracks.map((t) => ({
      id: t.id,
      name: t.name,
      instrument: t.instrument,
      order: t.order,
      ...(withNotes ? { notes: t.notes as unknown as Note[] } : {}),
    })),
    cues: cues.map(({ id, bar, text, authorId }) => ({ id, bar, text, authorId })),
  };
}

/** Recomputes Arrangement.current from live rows (called after any arrangement mutation). */
export async function syncArrangement(songId: string) {
  const current = (await buildSnapshot(songId, false)) as unknown as Prisma.InputJsonValue;
  return prisma.arrangement.upsert({
    where: { songId },
    create: { songId, current },
    update: { current },
  });
}

/** Gets the arrangement, creating it if missing. */
export async function getArrangement(songId: string) {
  const existing = await prisma.arrangement.findUnique({ where: { songId } });
  return existing ?? syncArrangement(songId);
}

function assertSectionsFit(sections: { startBar: number; endBar: number }[], barCount: number) {
  const bad = sections.find((s) => s.endBar > barCount || s.startBar > barCount);
  if (bad) throw badRequest(`Sections must end on or before bar ${barCount}`);
}

/**
 * Applies a full arrangement (sections replaced, tracks renamed/reassigned, cues replaced)
 * in one transaction, then saves a version snapshot.
 */
export async function saveArrangement(
  songId: string,
  barCount: number,
  authorId: string,
  body: z.infer<typeof ArrangementBody>,
) {
  assertSectionsFit(body.sections, barCount);
  const cueOutOfRange = body.cues.find((c) => c.bar > barCount);
  if (cueOutOfRange) throw badRequest(`Cues must be on or before bar ${barCount}`);
  const existingTracks = await prisma.track.findMany({ where: { songId }, select: { id: true } });
  const trackIds = new Set(existingTracks.map((t) => t.id));
  if (body.tracks.some((t) => !trackIds.has(t.id))) throw badRequest('Unknown track in arrangement');

  const existingCues = await prisma.cue.findMany({ where: { songId } });
  await prisma.$transaction([
    prisma.section.deleteMany({ where: { songId } }),
    prisma.section.createMany({
      data: body.sections.map((s, i) => ({ songId, name: s.name, startBar: s.startBar, endBar: s.endBar, order: s.order ?? i })),
    }),
    ...body.tracks.map((t, i) =>
      prisma.track.update({ where: { id: t.id }, data: { name: t.name, instrument: t.instrument, order: t.order ?? i } }),
    ),
    prisma.cue.deleteMany({ where: { songId } }),
    prisma.cue.createMany({
      data: body.cues.map((c) => ({
        songId,
        bar: c.bar,
        text: c.text,
        // Keep the original author for cues that already existed.
        authorId: existingCues.find((e) => e.id === c.id)?.authorId ?? authorId,
      })),
    }),
  ]);
  await syncArrangement(songId);
  const version = await createVersion(songId, authorId, body.label || 'Arrangement saved');
  return { arrangement: await getArrangement(songId), version };
}

/** Lists versions newest first (without the heavy snapshot). */
export async function listVersions(songId: string) {
  const arrangement = await getArrangement(songId);
  return prisma.arrangementVersion.findMany({
    where: { arrangementId: arrangement.id },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      label: true,
      createdAt: true,
      author: { select: { id: true, displayName: true } },
    },
  });
}

/** One version including its snapshot (for preview). */
export async function getVersion(songId: string, versionId: string) {
  const arrangement = await getArrangement(songId);
  const v = await prisma.arrangementVersion.findFirst({
    where: { id: versionId, arrangementId: arrangement.id },
    include: { author: { select: { id: true, displayName: true } } },
  });
  if (!v) throw notFound('Version');
  return v;
}

/** Snapshots the current arrangement (including notes) as a new version. */
export async function createVersion(songId: string, authorId: string, label: string) {
  const arrangement = await getArrangement(songId);
  const snapshot = (await buildSnapshot(songId, true)) as unknown as Prisma.InputJsonValue;
  return prisma.arrangementVersion.create({
    data: { arrangementId: arrangement.id, snapshot, label, authorId },
    select: { id: true, label: true, createdAt: true, author: { select: { id: true, displayName: true } } },
  });
}

/**
 * Restores a version: sections and cues are replaced, tracks that still exist get their
 * name/instrument/notes back. A new version is recorded so restores are themselves undoable.
 */
export async function restoreVersion(songId: string, versionId: string, authorId: string) {
  const v = await getVersion(songId, versionId);
  const snap = v.snapshot as unknown as ArrangementSnapshot;
  const live = await prisma.track.findMany({ where: { songId }, select: { id: true } });
  const liveIds = new Set(live.map((t) => t.id));
  await prisma.$transaction([
    prisma.section.deleteMany({ where: { songId } }),
    prisma.section.createMany({ data: snap.sections.map((s) => ({ ...s, songId })) }),
    ...snap.tracks
      .filter((t) => liveIds.has(t.id))
      .map((t) =>
        prisma.track.update({
          where: { id: t.id },
          data: {
            name: t.name,
            instrument: t.instrument as never,
            order: t.order,
            ...(t.notes ? { notes: t.notes as unknown as Prisma.InputJsonValue } : {}),
          },
        }),
      ),
    prisma.cue.deleteMany({ where: { songId } }),
    prisma.cue.createMany({
      data: snap.cues.map((c) => ({ songId, bar: c.bar, text: c.text, authorId: c.authorId })),
    }),
  ]);
  await syncArrangement(songId);
  const version = await createVersion(songId, authorId, `Restored “${v.label}”`);
  return { arrangement: await getArrangement(songId), version };
}
