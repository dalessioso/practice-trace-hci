/**
 * Songs: listing with trace stats, creation (incl. from MIDI import), updates and deletion.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { durationFor } from '../lib/music.js';
import { notFound } from '../lib/httpError.js';
import { syncArrangement } from './arrangementService.js';
import type { z } from 'zod';
import type { CreateSongBody, UpdateSongBody } from '../validators/schemas.js';

/**
 * Lists a band's songs with shared-trace stats ("14 traces from 4 members").
 */
export async function listSongs(bandId: string) {
  const songs = await prisma.song.findMany({
    where: { bandId },
    orderBy: { createdAt: 'asc' },
    include: { sections: { orderBy: { startBar: 'asc' } } },
  });
  const grouped = await prisma.practiceTrace.groupBy({
    by: ['songId', 'userId'],
    where: { songId: { in: songs.map((s) => s.id) }, isShared: true },
    _count: { _all: true },
  });
  return songs.map((s) => {
    const rows = grouped.filter((g) => g.songId === s.id);
    return {
      ...s,
      stats: {
        sharedTraceCount: rows.reduce((n, r) => n + r._count._all, 0),
        memberCount: rows.length,
      },
    };
  });
}

/** Full song with tracks (incl. notes), sections and cues. */
export async function getSong(songId: string) {
  const song = await prisma.song.findUnique({
    where: { id: songId },
    include: {
      tracks: { orderBy: { order: 'asc' } },
      sections: { orderBy: [{ startBar: 'asc' }, { order: 'asc' }] },
      cues: { orderBy: { bar: 'asc' }, include: { author: { select: { id: true, displayName: true } } } },
    },
  });
  if (!song) throw notFound('Song');
  return song;
}

/** Creates a song, its tracks and sections, and an initial arrangement. */
export async function createSong(
  bandId: string,
  input: z.infer<typeof CreateSongBody>,
  midiFileUrl: string | null,
) {
  const sections = input.sections.filter((s) => s.startBar <= input.barCount);
  const song = await prisma.song.create({
    data: {
      bandId,
      title: input.title,
      bpm: input.bpm,
      timeSignature: input.timeSignature,
      barCount: input.barCount,
      durationSec: input.durationSec ?? durationFor(input.barCount, input.bpm, input.timeSignature),
      midiFileUrl,
      tracks: {
        create: input.tracks.map((t, i) => ({
          name: t.name,
          instrument: t.instrument,
          notes: t.notes.filter((n) => n.bar <= input.barCount) as Prisma.InputJsonValue,
          order: t.order ?? i,
        })),
      },
      sections: {
        create: sections.map((s, i) => ({
          name: s.name,
          startBar: s.startBar,
          endBar: Math.min(s.endBar, input.barCount),
          order: s.order ?? i,
        })),
      },
    },
  });
  await syncArrangement(song.id);
  return getSong(song.id);
}

/** Updates title / tempo / meter. Duration is recomputed when tempo or meter change. */
export async function updateSong(songId: string, patch: z.infer<typeof UpdateSongBody>) {
  const current = await prisma.song.findUniqueOrThrow({ where: { id: songId } });
  const bpm = patch.bpm ?? current.bpm;
  const ts = patch.timeSignature ?? current.timeSignature;
  await prisma.song.update({
    where: { id: songId },
    data: { ...patch, durationSec: durationFor(current.barCount, bpm, ts) },
  });
  return getSong(songId);
}

/** Deletes a song and everything attached to it (cascade). */
export async function deleteSong(songId: string) {
  await prisma.song.delete({ where: { id: songId } });
}
