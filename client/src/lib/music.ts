import type { Section } from './types';

export function parseTimeSignature(ts: string) {
  const [n, d] = ts.split('/').map(Number);
  const beatsPerBar = n || 4;
  const beatUnit = d || 4;
  return { beatsPerBar, beatUnit, quarterPerBar: beatsPerBar * (4 / beatUnit) };
}

export function sectionAt(sections: Section[], bar: number) {
  return sections.find((s) => bar >= s.startBar && bar <= s.endBar);
}

/** Seconds from song start to the start of `bar` at the original tempo. */
export function barToSeconds(bar: number, bpm: number, ts: string) {
  return ((bar - 1) * parseTimeSignature(ts).quarterPerBar * 60) / bpm;
}

/** The 8-bar page (1-8, 9-16, …) that contains `bar`, clamped to the song. */
export function pageFor(bar: number, barCount: number, size = 8) {
  const start = Math.floor((bar - 1) / size) * size + 1;
  return { start, end: Math.min(barCount, start + size - 1) };
}

/** Parses "55-64" route params. */
export function parseRange(range: string | undefined, barCount: number) {
  const m = /^(\d+)-(\d+)$/.exec(range ?? '');
  if (!m) return null;
  const start = Math.max(1, Number(m[1]));
  const end = Math.min(barCount, Number(m[2]));
  return end >= start ? { start, end } : null;
}
