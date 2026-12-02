/**
 * Clustering of shared practice traces into ranked "trouble spots".
 *
 * Algorithm: slide an overlapping 4-bar window across the song and score each window by
 * (distinct members, trace count). Greedily take the best window, grow it by merging every
 * overlapping window with the same member score, then trim the result to the traces it
 * contains. Windows touching a chosen cluster are discarded and the process repeats.
 */
import { sectionAt, type SectionLike } from '../lib/music.js';

export type TraceLike = { bar: number; userId: string };

export type Cluster = {
  startBar: number;
  endBar: number;
  memberCount: number;
  traceCount: number;
  memberIds: string[];
  /** Human label, e.g. "Verse 2 into Bridge" or "Chorus ending". */
  name: string;
  /** "transition" if the cluster spans a section boundary, otherwise "phrase". */
  kind: 'transition' | 'phrase';
  sectionName: string | null;
};

const WINDOW = 4;

type Window = { start: number; end: number; members: number; traces: number };

function score(traces: TraceLike[], start: number, end: number) {
  const inRange = traces.filter((t) => t.bar >= start && t.bar <= end);
  return { inRange, members: new Set(inRange.map((t) => t.userId)).size };
}

/** Builds a readable cluster name from the sections it touches. */
export function nameCluster(sections: SectionLike[], startBar: number, endBar: number) {
  const a = sectionAt(sections, startBar);
  const b = sectionAt(sections, endBar);
  if (a && b && a.name !== b.name) {
    return { name: `${a.name} into ${b.name}`, kind: 'transition' as const, sectionName: b.name };
  }
  const s = a ?? b;
  if (!s) return { name: `Bars ${startBar}–${endBar}`, kind: 'phrase' as const, sectionName: null };
  const mid = (s.startBar + s.endBar) / 2;
  return {
    name: startBar > mid ? `${s.name} ending` : s.name,
    kind: 'phrase' as const,
    sectionName: s.name,
  };
}

/**
 * Computes ranked trouble spots.
 * @param traces shared traces only
 * @param barCount bars in the song
 * @param sections song sections (for naming)
 * @param limit max clusters returned
 * @param minMembers clusters marked by fewer distinct members are dropped
 */
export function computeClusters(
  traces: TraceLike[],
  barCount: number,
  sections: SectionLike[],
  limit = 5,
  minMembers = 1,
): Cluster[] {
  if (traces.length === 0) return [];
  const windows: Window[] = [];
  for (let start = 1; start <= Math.max(1, barCount - WINDOW + 1); start++) {
    const end = Math.min(barCount, start + WINDOW - 1);
    const { inRange, members } = score(traces, start, end);
    if (inRange.length) windows.push({ start, end, members, traces: inRange.length });
  }

  const used = new Set<number>();
  const clusters: Cluster[] = [];
  const ranked = [...windows].sort(
    (a, b) => b.members - a.members || b.traces - a.traces || a.start - b.start,
  );

  for (const best of ranked) {
    if (clusters.length >= limit) break;
    if (best.members < minMembers) break; // ranked by members, so nothing after qualifies
    if (used.has(best.start)) continue;

    let lo = best.start;
    let hi = best.end;
    let grew = true;
    while (grew) {
      grew = false;
      for (const w of windows) {
        if (used.has(w.start) || w.members !== best.members) continue;
        const overlaps = w.start <= hi && w.end >= lo;
        if (overlaps && (w.start < lo || w.end > hi)) {
          lo = Math.min(lo, w.start);
          hi = Math.max(hi, w.end);
          grew = true;
        }
      }
    }

    const inside = traces.filter((t) => t.bar >= lo && t.bar <= hi);
    const bars = inside.map((t) => t.bar);
    const startBar = Math.min(...bars);
    const endBar = Math.min(barCount, Math.max(Math.max(...bars) + 1, startBar + WINDOW - 1));
    const final = traces.filter((t) => t.bar >= startBar && t.bar <= endBar);
    const memberIds = [...new Set(final.map((t) => t.userId))];

    for (const w of windows) if (w.start <= endBar && w.end >= startBar) used.add(w.start);

    clusters.push({
      startBar,
      endBar,
      memberCount: memberIds.length,
      traceCount: final.length,
      memberIds,
      ...nameCluster(sections, startBar, endBar),
    });
  }

  return clusters.sort((a, b) => b.memberCount - a.memberCount || b.traceCount - a.traceCount);
}
