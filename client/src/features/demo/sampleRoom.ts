import { useCallback, useRef, useState } from 'react';
import { COLD_MORNING_SECTIONS, generateDemoPart } from '../../../../server/src/lib/music';
import { INSTRUMENTS } from '@/lib/members';
import type { BandMember, Trace } from '@/lib/types';

const parts = [
  ['Maya', 'GUITAR'], ['Jordan', 'BASS'], ['Sam', 'DRUMS'], ['Priya', 'KEYS'],
] as const;

export const sampleMembers: BandMember[] = parts.map(([name, instrument]) => ({
  id: name, userId: name, bandId: 'sample', instrument, role: 'MEMBER',
  user: { id: name, displayName: name, email: '' },
}));
export const visitor = sampleMembers[0].user;
export const sampleSong = {
  id: 'sample-cold-morning', title: 'Cold Morning', bpm: 104, timeSignature: '4/4', barCount: 80,
  sections: COLD_MORNING_SECTIONS,
  tracks: parts.map(([, instrument]) => ({
    id: instrument, name: INSTRUMENTS[instrument].label, instrument,
    notes: generateDemoPart(instrument, 80, COLD_MORNING_SECTIONS),
  })),
};

type Fields = Pick<Trace, 'bar' | 'beat' | 'note' | 'isShared' | 'difficulty'>;
function example(userId: string, bar: number, beat: number, note: string, isShared = true): Trace {
  return { id: 'example-' + userId, songId: sampleSong.id, userId, bar, beat, note, isShared,
    difficulty: null, createdAt: '2026-01-01T00:00:00Z', user: { id: userId, displayName: userId } };
}
export const bandExamples = [
  example('Priya', 57, 1, 'Listen for the kick before the keys come in.'),
  example('Jordan', 55, 2, 'Walk up into the bridge.'),
  example('Sam', 56, 4, 'Leave space after the fill.'),
];
const firstMarks = [example(visitor.id, 58, 3, 'Rushing the syncopation on guitar.', false)];
const storageKey = 'practice-trace.sample.marks.v1';
function readMarks(): Trace[] {
  try {
    const data: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
    if (Array.isArray(data) && data.every(t => t?.userId === visitor.id && t.songId === sampleSong.id &&
        t.user?.id === visitor.id && typeof t.id === 'string' && Number.isInteger(t.bar) && t.bar >= 1 && t.bar <= 80 &&
        Number.isInteger(t.beat) && t.beat >= 1 && t.beat <= 4 && typeof t.isShared === 'boolean' &&
        (typeof t.note === 'string' || t.note === null))) return data;
  } catch { /* The sample is also usable with browser storage disabled. */ }
  return firstMarks;
}

/** Guest edits never enter the signed-in query cache or leave the browser. */
export function useSampleMarks() {
  const [marks, setMarks] = useState(readMarks);
  const latest = useRef(marks);
  const commit = useCallback((next: Trace[]) => {
    latest.current = next;
    setMarks(next);
    try { sessionStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Keep this visit in memory. */ }
  }, []);
  const createTrace = useCallback(async (fields: Fields) => {
    const mark: Trace = { ...fields, id: crypto.randomUUID(), userId: visitor.id, user: visitor,
      songId: sampleSong.id, createdAt: new Date().toISOString() };
    commit([mark, ...latest.current]);
    return mark;
  }, [commit]);
  const updateTrace = useCallback(async ({ id, ...patch }: Partial<Fields> & { id: string }) => {
    const previous = latest.current.find(t => t.id === id);
    if (!previous) throw new Error('This mark is no longer available.');
    const next = { ...previous, ...patch };
    commit(latest.current.map(t => t.id === id ? next : t));
    return next;
  }, [commit]);
  return { marks, createTrace, updateTrace };
}
