/**
 * Music-time helpers shared by the seed, MIDI import and clustering.
 */

export type Note = {
  /** 1-based bar number */
  bar: number;
  /** Position inside the bar, in beats (quarter notes), 0-based, fractional allowed */
  beat: number;
  /** MIDI pitch */
  midi: number;
  /** Length in beats */
  duration: number;
  /** 0..1 */
  velocity: number;
};

export type SectionLike = { name: string; startBar: number; endBar: number };

export const COLD_MORNING_SECTIONS = [
  { name: 'Intro', startBar: 1, endBar: 8 },
  { name: 'Verse 1', startBar: 9, endBar: 24 },
  { name: 'Chorus', startBar: 25, endBar: 40 },
  { name: 'Verse 2', startBar: 41, endBar: 56 },
  { name: 'Bridge', startBar: 57, endBar: 64 },
  { name: 'Final chorus', startBar: 65, endBar: 80 },
];
/** Parses "4/4" into numerator/denominator. */
export function parseTimeSignature(ts: string): { beatsPerBar: number; beatUnit: number } {
  const [n, d] = ts.split('/').map(Number);
  return { beatsPerBar: n || 4, beatUnit: d || 4 };
}

/** Song length in seconds for a constant-tempo song. */
export function durationFor(barCount: number, bpm: number, timeSignature = '4/4'): number {
  const { beatsPerBar, beatUnit } = parseTimeSignature(timeSignature);
  const quarterPerBar = beatsPerBar * (4 / beatUnit);
  return Math.round((barCount * quarterPerBar * 60) / bpm);
}

/** Returns the section that contains `bar`, if any. */
export function sectionAt<T extends SectionLike>(sections: T[], bar: number): T | undefined {
  return sections.find((s) => bar >= s.startBar && bar <= s.endBar);
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];

/** Chord roots (scale degrees) per section type, 2 bars per chord. */
const PROGRESSIONS: Record<string, number[]> = {
  intro: [0, 5, 3, 4],
  verse: [0, 5, 3, 4],
  chorus: [3, 4, 0, 5],
  bridge: [5, 3, 0, 4],
  default: [0, 3, 4, 0],
};

function progressionFor(sectionName: string): number[] {
  const key = Object.keys(PROGRESSIONS).find((k) => sectionName.toLowerCase().includes(k));
  return PROGRESSIONS[key ?? 'default'];
}

function degreeToMidi(root: number, degree: number, octave: number) {
  const oct = Math.floor(degree / 7);
  return root + 12 * (octave + oct) + MAJOR[((degree % 7) + 7) % 7];
}

/**
 * Generates a deterministic demo arrangement for an instrument, so seeded songs
 * have playable parts and readable note sheets without needing a MIDI upload.
 */
export function generateDemoPart(
  instrument: 'GUITAR' | 'BASS' | 'DRUMS' | 'KEYS',
  barCount: number,
  sections: SectionLike[],
  keyRoot = 0, // C
): Note[] {
  const notes: Note[] = [];
  for (let bar = 1; bar <= barCount; bar++) {
    const section = sectionAt(sections, bar) ?? { name: 'default', startBar: 1, endBar: barCount };
    const prog = progressionFor(section.name);
    const chordIdx = Math.floor((bar - section.startBar) / 2) % prog.length;
    const deg = prog[chordIdx];
    const busy = /chorus|bridge/i.test(section.name);

    if (instrument === 'GUITAR') {
      // Eighth-note arpeggio, shape varies by bar parity (matches the prototype's note sheet).
      const shape = bar % 2 === 0 ? [0, 2, 4, 7, 4, 2, 4, 7] : [0, 4, 2, 4, 7, 4, 2, 0];
      shape.forEach((step, i) =>
        notes.push({
          bar,
          beat: i * 0.5,
          midi: degreeToMidi(keyRoot + 60, deg + step, i % 3 === 1 ? 0 : 0),
          duration: 0.5,
          velocity: i % 2 === 0 ? 0.8 : 0.6,
        }),
      );
    } else if (instrument === 'BASS') {
      const pattern = busy ? [0, 1, 2, 3] : [0, 2];
      pattern.forEach((beat, i) =>
        notes.push({
          bar,
          beat,
          midi: degreeToMidi(keyRoot + 36, deg + (busy && i === 2 ? 4 : 0), 0),
          duration: busy ? 1 : 2,
          velocity: 0.85,
        }),
      );
    } else if (instrument === 'DRUMS') {
      // GM drum map: 36 kick, 38 snare, 42 closed hat, 49 crash
      if (bar === section.startBar) notes.push({ bar, beat: 0, midi: 49, duration: 1, velocity: 0.8 });
      for (let e = 0; e < 8; e++) notes.push({ bar, beat: e * 0.5, midi: 42, duration: 0.5, velocity: e % 2 ? 0.45 : 0.6 });
      notes.push({ bar, beat: 0, midi: 36, duration: 1, velocity: 0.95 });
      notes.push({ bar, beat: busy ? 2.5 : 2, midi: 36, duration: 1, velocity: 0.85 });
      notes.push({ bar, beat: 1, midi: 38, duration: 1, velocity: 0.9 });
      notes.push({ bar, beat: 3, midi: 38, duration: 1, velocity: 0.9 });
    } else {
      // KEYS: sustained triads, two per bar
      [0, 2].forEach((beat) =>
        [0, 2, 4].forEach((step) =>
          notes.push({
            bar,
            beat,
            midi: degreeToMidi(keyRoot + 60, deg + step, 0),
            duration: 2,
            velocity: 0.55,
          }),
        ),
      );
    }
  }
  return notes;
}
