import { useLayoutEffect, useRef } from 'react';
import { Accidental, Renderer, Stave, StaveNote, TickContext } from 'vexflow';
import type { Note, Instrument } from '@/lib/types';

type Head = { n: Note; dispMidi: number; xHead: boolean };
const pitches = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];

// Draw on the timeline's beat coordinates so markers, clicks and playback stay aligned.
export function EngravedNotes({
  chords,
  instrument,
  startBar,
  barW,
  quarters,
}: {
  chords: Head[][];
  instrument: Instrument;
  startBar: number;
  barW: number;
  quarters: number;
}) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = host.current!;
    el.replaceChildren();
    const renderer = new Renderer(el, Renderer.Backends.SVG);
    renderer.resize(1176, 176);
    const ctx = renderer.getContext();
    const stave = new Stave(0, 71, 1176, {
      spacing_between_lines_px: 9.5,
      space_above_staff_ln: 0,
    });
    const clef = instrument === 'BASS' ? 'bass' : 'treble';
    for (const chord of chords) {
      const { bar, beat, duration } = chord[0].n;
      const heads = [...chord].sort((a, b) => a.dispMidi - b.dispMidi);
      const keys = heads.map(
        ({ dispMidi, xHead }) =>
          pitches[dispMidi % 12] + '/' + (Math.floor(dispMidi / 12) - 1) + (xHead ? '/x2' : ''),
      );
      const note = new StaveNote({
        clef,
        keys,
        auto_stem: true,
        duration:
          duration >= 4
            ? 'w'
            : duration >= 2
              ? 'h'
              : duration >= 1
                ? 'q'
                : duration >= 0.5
                  ? '8'
                  : '16',
      });
      note.setStave(stave).setContext(ctx);
      keys.forEach((key, i) => {
        if (key.includes('#')) note.addModifier(new Accidental('#'), i);
      });
      const tick = new TickContext().addTickable(note).preFormat().setX(0);
      const pad = Math.min(16, barW * 0.12);
      const x = 67 + (bar - startBar) * barW + pad + (beat / quarters) * (barW - pad * 2);
      tick.setX(x - note.getAbsoluteX());
      note.draw();
    }
    return () => el.replaceChildren();
  }, [chords, instrument, startBar, barW, quarters]);
  return (
    <foreignObject x={0} y={0} width={1176} height={176} pointerEvents="none" aria-hidden>
      <div ref={host} />
    </foreignObject>
  );
}
