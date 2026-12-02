/**
 * Client-side MIDI parsing with @tonejs/midi.
 * Converts tick positions to (bar, beat) using the file's time-signature map, so
 * every note is anchored to the bar grid regardless of tempo.
 */
import { Midi } from '@tonejs/midi';
import type { Instrument, Note, Section } from './types';

export type ParsedTrack = {
  key: string;
  name: string;
  instrumentName: string;
  channel: number;
  noteCount: number;
  guess: Instrument;
  notes: Note[];
};

export type ParsedMidi = {
  title: string;
  bpm: number;
  timeSignature: string;
  barCount: number;
  tempoChanges: number;
  meterChanges: number;
  sections: Section[];
  tracks: ParsedTrack[];
};

type Seg = { ticks: number; num: number; den: number; startBar: number; ticksPerBar: number };

function guessInstrument(t: { name: string; instrument: { family: string; name: string; percussion: boolean }; channel: number }): Instrument {
  const name = `${t.name} ${t.instrument.name}`.toLowerCase();
  if (t.instrument.percussion || t.channel === 9 || /drum|perc|kit/.test(name)) return 'DRUMS';
  if (t.instrument.family === 'bass' || /bass/.test(name)) return 'BASS';
  if (t.instrument.family === 'guitar' || /guitar|gtr/.test(name)) return 'GUITAR';
  if (['piano', 'organ', 'synth lead', 'synth pad', 'chromatic percussion'].includes(t.instrument.family) || /key|piano|synth|organ|pad/.test(name)) return 'KEYS';
  return 'OTHER';
}

/**
 * Parses a .mid file.
 * @throws Error with a user-facing message if the file is not usable
 */
export function parseMidi(buffer: ArrayBuffer, filename: string): ParsedMidi {
  let midi: Midi;
  try {
    midi = new Midi(buffer);
  } catch {
    throw new Error('That file isn’t a valid MIDI file.');
  }
  const ppq = midi.header.ppq;
  const tsEvents = [...midi.header.timeSignatures].sort((a, b) => a.ticks - b.ticks);
  if (!tsEvents.length || tsEvents[0].ticks > 0) tsEvents.unshift({ ticks: 0, timeSignature: [4, 4] } as (typeof tsEvents)[number]);

  // Build the measure map.
  const segs: Seg[] = [];
  for (const ev of tsEvents) {
    const [num, den] = ev.timeSignature;
    const ticksPerBar = (ppq * num * 4) / den;
    const prev = segs[segs.length - 1];
    if (prev && prev.ticks === ev.ticks) segs.pop();
    const last = segs[segs.length - 1];
    const startBar = last ? last.startBar + Math.ceil((ev.ticks - last.ticks) / last.ticksPerBar) : 1;
    segs.push({ ticks: ev.ticks, num, den, startBar, ticksPerBar });
  }
  const locate = (ticks: number) => {
    let s = segs[0];
    for (const seg of segs) if (seg.ticks <= ticks) s = seg;
    const rel = ticks - s.ticks;
    const bar = s.startBar + Math.floor(rel / s.ticksPerBar);
    const beat = (rel % s.ticksPerBar) / ppq;
    return { bar, beat: Math.round(beat * 1000) / 1000 };
  };

  const tracks: ParsedTrack[] = midi.tracks
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => t.notes.length > 0)
    .map(({ t, i }) => {
      const notes: Note[] = t.notes.map((n) => {
        const { bar, beat } = locate(n.ticks);
        return {
          bar,
          beat,
          midi: n.midi,
          duration: Math.max(0.125, Math.round((n.durationTicks / ppq) * 1000) / 1000),
          velocity: Math.round(n.velocity * 100) / 100,
        };
      });
      return {
        key: `track-${i}`,
        name: t.name || t.instrument.name || `Track ${i + 1}`,
        instrumentName: t.instrument.name,
        channel: t.channel,
        noteCount: notes.length,
        guess: guessInstrument(t),
        notes,
      };
    });

  if (!tracks.length) throw new Error('This MIDI file has no notes.');

  const barCount = Math.max(...tracks.flatMap((t) => t.notes.map((n) => n.bar)));
  const [num, den] = segs[0].num ? [segs[0].num, segs[0].den] : [4, 4];

  // Marker meta events become sections.
  const markers = (midi.header.meta ?? [])
    .filter((m) => m.type === 'marker' || m.type === 'cuePoint')
    .map((m) => ({ text: m.text.trim(), bar: locate(m.ticks).bar }))
    .filter((m) => m.text)
    .sort((a, b) => a.bar - b.bar);
  const sections: Section[] = markers.map((m, i) => ({
    name: m.text.slice(0, 40),
    startBar: m.bar,
    endBar: i + 1 < markers.length ? Math.max(m.bar, markers[i + 1].bar - 1) : barCount,
  }));

  const title = (midi.header.name || filename.replace(/\.midi?$/i, '')).trim().slice(0, 100) || 'Untitled';

  return {
    title,
    bpm: Math.round(midi.header.tempos[0]?.bpm ?? 120),
    timeSignature: `${num}/${den}`,
    barCount,
    tempoChanges: Math.max(0, midi.header.tempos.length - 1),
    meterChanges: Math.max(0, segs.length - 1),
    sections,
    tracks,
  };
}
