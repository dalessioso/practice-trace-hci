// Generates samples/night-drive.mid — a 4-track, 32-bar demo for testing MIDI import.
// Usage: node scripts/make-sample-midi.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { Midi } = require('@tonejs/midi');

const midi = new Midi();
midi.header.setTempo(96);
midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });
midi.header.name = 'Night Drive';
const ppq = midi.header.ppq;
const bar = (b) => (b - 1) * 4 * ppq;
[['Intro', 1], ['Verse', 5], ['Chorus', 13], ['Bridge', 21], ['Outro', 29]].forEach(([text, b]) =>
  midi.header.meta.push({ type: 'marker', text, ticks: bar(b) }),
);
const prog = [57, 53, 48, 55]; // Am F C G
const guitar = midi.addTrack(); guitar.name = 'Lead Guitar'; guitar.instrument.number = 27;
const bass = midi.addTrack(); bass.name = 'Bass'; bass.instrument.number = 33;
const keys = midi.addTrack(); keys.name = 'Piano'; keys.instrument.number = 0;
const drums = midi.addTrack(); drums.name = 'Drums'; drums.channel = 9;
for (let b = 1; b <= 32; b++) {
  const root = prog[Math.floor((b - 1) / 2) % 4];
  for (let e = 0; e < 8; e++) guitar.addNote({ midi: root + 12 + [0, 7, 12, 7, 3, 7, 12, 15][e] - 12 + 12, ticks: bar(b) + e * ppq / 2, durationTicks: ppq / 2, velocity: 0.7 });
  for (let q = 0; q < 4; q++) bass.addNote({ midi: root - 12, ticks: bar(b) + q * ppq, durationTicks: ppq, velocity: 0.8 });
  [0, 3, 7].forEach((i) => keys.addNote({ midi: root + i, ticks: bar(b), durationTicks: 4 * ppq, velocity: 0.5 }));
  for (let e = 0; e < 8; e++) drums.addNote({ midi: 42, ticks: bar(b) + e * ppq / 2, durationTicks: ppq / 4, velocity: 0.5 });
  [0, 2].forEach((q) => drums.addNote({ midi: 36, ticks: bar(b) + q * ppq, durationTicks: ppq / 2, velocity: 0.9 }));
  [1, 3].forEach((q) => drums.addNote({ midi: 38, ticks: bar(b) + q * ppq, durationTicks: ppq / 2, velocity: 0.9 }));
}
writeFileSync(new URL('../samples/night-drive.mid', import.meta.url), Buffer.from(midi.toArray()));
console.log('Wrote samples/night-drive.mid');
