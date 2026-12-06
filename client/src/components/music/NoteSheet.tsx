/**
 * SVG staff-notation renderer for one part over a bar range.
 * - View mode: click (or Enter on) a bar to seek there.
 * - Edit mode: click empty staff space to add a note; select a note and use
 *   ↑/↓ (pitch, Shift = octave), ←/→ (move by half a beat), Delete (remove).
 */
import { useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { Instrument, Note } from '@/lib/types';
import { EngravedNotes } from './EngravedNotes';
import { MemberShape } from './MemberShape';
import { cn } from '@/lib/utils';

export type SheetMarker = { id: string; bar: number; beat: number; instrument: Instrument; label: string; alt?: boolean };

type Props = {
  notes: Note[];
  instrument: Instrument;
  startBar: number;
  endBar: number;
  beatsPerBar: number;
  timeSignature: string;
  currentBar?: number;
  selectedBar?: number;
  playbackPositionQ?: number;
  loop?: { startBar: number; endBar: number } | null;
  markers?: SheetMarker[];
  cues?: { bar: number; text: string }[];
  editable?: boolean;
  onChange?: (notes: Note[], changedNote?: Note) => void;
  onBarClick?: (bar: number) => void;
  newNoteDuration?: number;
  ariaLabel: string;
};

const W = 1176;
const H = 176;
const BAR_NUM_Y = 11;
const TOP = 22;
const BOTTOM = 172;
const STAFF_TOP = 71;
const GAP = 9.5;
const STAFF_BOTTOM = STAFF_TOP + GAP * 4;
const HEAD_X = 67; // where bars start (after clef + time signature)
const STEP = GAP / 2;

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const WHITE_PC = [0, 2, 4, 5, 7, 9, 11];
/** semitone -> [diatonic index within octave, sharp?] */
const PC_TO_DIATONIC: [number, boolean][] = [
  [0, false], [0, true], [1, false], [1, true], [2, false], [3, false], [3, true], [4, false], [4, true], [5, false], [5, true], [6, false],
];

const diatonic = (midi: number) => {
  const [d, sharp] = PC_TO_DIATONIC[midi % 12];
  return { index: Math.floor(midi / 12) * 7 + d, sharp };
};
const fromDiatonic = (index: number) => Math.floor(index / 7) * 12 + WHITE_PC[((index % 7) + 7) % 7];
export const noteName = (midi: number) => {
  const [d, sharp] = PC_TO_DIATONIC[midi % 12];
  return `${LETTERS[d]}${sharp ? '♯' : ''}${Math.floor(midi / 12) - 1}`;
};

/** Diatonic index of the bottom staff line per clef. */
function clefFor(instrument: Instrument) {
  if (instrument === 'BASS') return { glyph: '𝄢', bottom: diatonic(43).index, glyphY: STAFF_TOP + GAP * 1.95, size: 34 }; // G2
  if (instrument === 'DRUMS') return { glyph: null, bottom: diatonic(64).index, glyphY: 0, size: 0 };
  return { glyph: '𝄞', bottom: diatonic(64).index, glyphY: STAFF_BOTTOM + 8.5, size: 43 }; // E4
}

/** Drums: GM note -> display pitch + x-head. */
function drumDisplay(midi: number) {
  if (midi === 35 || midi === 36) return { midi: 65, x: false }; // F4 kick
  if (midi === 38 || midi === 40 || midi === 37) return { midi: 72, x: false }; // C5 snare
  if (midi === 49 || midi === 57) return { midi: 81, x: true }; // A5 crash
  if (midi === 51) return { midi: 77, x: true };
  return { midi: 79, x: true }; // G5 hat
}

const durationName = (d: number) => (d >= 4 ? 'whole' : d >= 2 ? 'half' : d >= 1 ? 'quarter' : d >= 0.5 ? 'eighth' : 'sixteenth');

export function NoteSheet({
  notes,
  instrument,
  startBar,
  endBar,
  beatsPerBar,
  timeSignature,
  currentBar,
  selectedBar,
  playbackPositionQ,
  loop,
  markers = [],
  cues = [],
  editable,
  onChange,
  onBarClick,
  newNoteDuration = 0.5,
  ariaLabel,
}: Props) {
  const bars = Math.max(1, endBar - startBar + 1);
  const barW = (W - HEAD_X) / bars;
  const pad = Math.min(16, barW * 0.12);
  const clef = clefFor(instrument);
  const [selected, setSelected] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [tsTop, tsBottom] = timeSignature.split('/');
  const quarterPerBeat = 4 / Number(tsBottom || 4);
  const barQuarters = beatsPerBar * quarterPerBeat;

  const barX = (bar: number) => HEAD_X + (bar - startBar) * barW;
  const beatX = (bar: number, beatQ: number) => barX(bar) + pad + (beatQ / barQuarters) * (barW - pad * 2);
  const yFor = (midi: number) => STAFF_BOTTOM - (diatonic(midi).index - clef.bottom) * STEP;

  // Live playback marker position across bars/beats
  const livePos = useMemo(() => {
    if (playbackPositionQ !== undefined) {
      const b = Math.floor(playbackPositionQ / barQuarters) + 1;
      const qInBar = Math.max(0, playbackPositionQ - (b - 1) * barQuarters);
      if (b < startBar || b > endBar) return null;
      return { bar: b, x: barX(b) + (qInBar / barQuarters) * barW };
    }
    if (currentBar !== undefined && currentBar >= startBar && currentBar <= endBar) {
      return { bar: currentBar, x: barX(currentBar) + 4 };
    }
    return null;
  }, [playbackPositionQ, currentBar, barQuarters, startBar, endBar, barW]); // eslint-disable-line react-hooks/exhaustive-deps

  // Notes in range with their original index (for editing)
  const visible = useMemo(
    () =>
      notes
        .map((n, i) => ({ n, i }))
        .filter(({ n }) => n.bar >= startBar && n.bar <= endBar)
        .map(({ n, i }) => {
          const disp = instrument === 'DRUMS' ? drumDisplay(n.midi) : { midi: n.midi, x: false };
          return { n, i, dispMidi: disp.midi, xHead: disp.x };
        }),
    [notes, startBar, endBar, instrument],
  );

  // Group into chords for shared stems
  const chords = useMemo(() => {
    const map = new Map<string, typeof visible>();
    for (const v of visible) {
      const k = `${v.n.bar}:${v.n.beat}`;
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(v);
    }
    return [...map.values()];
  }, [visible]);

  const commit = (next: Note[], changed?: Note) => onChange?.(next.sort((a, b) => a.bar - b.bar || a.beat - b.beat || a.midi - b.midi), changed);

  const svgPoint = (e: MouseEvent) => {
    const rect = svgRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * W, y: ((e.clientY - rect.top) / rect.height) * H };
  };

  const onBackgroundClick = (e: MouseEvent<SVGRectElement>, bar: number) => {
    if (!editable) return onBarClick?.(bar);
    const { x, y } = svgPoint(e);
    const rel = (x - barX(bar) - pad) / (barW - pad * 2);
    const beat = Math.min(barQuarters - newNoteDuration, Math.max(0, Math.round((rel * barQuarters) / 0.5) * 0.5));
    const steps = Math.round((STAFF_BOTTOM - y) / STEP);
    let midi = fromDiatonic(clef.bottom + steps);
    if (instrument === 'DRUMS') midi = y < STAFF_TOP ? 42 : y < STAFF_TOP + GAP * 2 ? 38 : 36;
    const added = { bar, beat, midi: Math.min(108, Math.max(21, midi)), duration: newNoteDuration, velocity: 0.8 };
    commit([...notes, added], added);
    setSelected(null);
  };

  const onNoteKey = (e: KeyboardEvent, idx: number) => {
    if (!editable) return;
    const n = notes[idx];
    let next: Note | null | undefined;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const dir = e.key === 'ArrowUp' ? 1 : -1;
      const d = diatonic(n.midi).index + dir * (e.shiftKey ? 7 : 1);
      next = { ...n, midi: Math.min(108, Math.max(21, fromDiatonic(d))) };
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const beat = n.beat + (e.key === 'ArrowRight' ? 0.5 : -0.5);
      if (beat >= 0 && beat + n.duration <= barQuarters) next = { ...n, beat };
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      next = null;
    } else return;
    e.preventDefault();
    e.stopPropagation();
    if (next === undefined) return;
    const copy = [...notes];
    if (next === null) {
      copy.splice(idx, 1);
      setSelected(null);
      commit(copy);
    } else {
      copy[idx] = next;
      onChange?.(copy, next);
    }
  };

  // Marker stacking
  const markerPos = useMemo(() => {
    const seen = new Map<string, number>();
    return markers
      .filter((m) => m.bar >= startBar && m.bar <= endBar)
      .map((m) => {
        const key = `${m.bar}:${m.beat}`;
        const k = seen.get(key) ?? 0;
        seen.set(key, k + 1);
        return { m, stack: k };
      });
  }, [markers, startBar, endBar]);

  const ledger = (y: number) => {
    const lines: number[] = [];
    for (let ly = STAFF_BOTTOM + GAP; ly <= y + 0.1; ly += GAP) lines.push(ly);
    for (let ly = STAFF_TOP - GAP; ly >= y - 0.1; ly -= GAP) lines.push(ly);
    return lines;
  };

  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full select-none" role="group" aria-label={ariaLabel}>
      {/* loop tint */}
      {loop && loop.endBar >= startBar && loop.startBar <= endBar && (
        <g aria-hidden>
          <rect x={barX(Math.max(loop.startBar, startBar))} y={TOP} width={(Math.min(loop.endBar, endBar) - Math.max(loop.startBar, startBar) + 1) * barW} height={BOTTOM - TOP} fill="var(--color-brand-50)" />
          <rect x={barX(Math.max(loop.startBar, startBar))} y={TOP} width={(Math.min(loop.endBar, endBar) - Math.max(loop.startBar, startBar) + 1) * barW} height={2} fill="var(--color-brand-200)" />
          <rect x={barX(Math.max(loop.startBar, startBar))} y={BOTTOM - 2} width={(Math.min(loop.endBar, endBar) - Math.max(loop.startBar, startBar) + 1) * barW} height={2} fill="var(--color-brand-200)" />
        </g>
      )}
      {/* selected bar (distinct ink dashed frame) */}
      {selectedBar !== undefined && selectedBar >= startBar && selectedBar <= endBar && (
        <g aria-hidden data-testid="selected-bar-marker">
          <rect
            x={barX(selectedBar) + 1}
            y={TOP + 1}
            width={barW - 2}
            height={BOTTOM - TOP - 2}
            fill="rgb(22 22 29 / 0.045)"
            stroke="var(--color-ink)"
            strokeWidth={1.6}
            strokeDasharray="5 3"
          />
        </g>
      )}
      {/* live playback bar highlight + continuous time-following playhead line */}
      {livePos && (
        <g aria-hidden data-testid="playback-marker">
          <rect x={barX(livePos.bar)} y={TOP} width={barW} height={BOTTOM - TOP} fill="var(--color-brand-100)" opacity={0.42} />
          <line x1={livePos.x} x2={livePos.x} y1={TOP - 4} y2={BOTTOM} stroke="var(--color-brand)" strokeWidth={2.5} />
          <polygon points={`${livePos.x - 5},${TOP - 5} ${livePos.x + 5},${TOP - 5} ${livePos.x},${TOP + 2}`} fill="var(--color-brand)" />
        </g>
      )}

      {/* staff */}
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={0} x2={W} y1={STAFF_TOP + i * GAP} y2={STAFF_TOP + i * GAP} stroke="#7b7d8e" strokeWidth={1} aria-hidden />
      ))}
      {clef.glyph ? (
        <text x={4} y={clef.glyphY} fontSize={clef.size} fontFamily="var(--font-music)" fill="#2b2d40" aria-hidden>
          {clef.glyph}
        </text>
      ) : (
        <g aria-hidden>
          <rect x={14} y={STAFF_TOP + GAP} width={4} height={GAP * 2} fill="#2b2d40" />
          <rect x={22} y={STAFF_TOP + GAP} width={4} height={GAP * 2} fill="#2b2d40" />
        </g>
      )}
      <g fontWeight={800} fontSize={20} fill="#2b2d40" textAnchor="middle" aria-hidden fontFamily="Georgia, 'Times New Roman', serif">
        <text x={HEAD_X - 24} y={STAFF_TOP + GAP * 2 - 1.5}>{tsTop}</text>
        <text x={HEAD_X - 24} y={STAFF_BOTTOM - 1.5}>{tsBottom}</text>
      </g>

      {/* bars */}
      {Array.from({ length: bars }, (_, k) => {
        const bar = startBar + k;
        const x = barX(bar);
        const isSelBar = selectedBar === bar;
        return (
          <g key={bar}>
            <text
              x={x + 8}
              y={BAR_NUM_Y}
              fontSize={10.5}
              fill={isSelBar ? 'var(--color-ink)' : 'var(--color-muted)'}
              fontWeight={isSelBar ? 700 : 500}
              aria-hidden
            >
              {isSelBar ? `${bar} (selected)` : bar}
            </text>
            <rect
              x={x}
              y={TOP}
              width={barW}
              height={BOTTOM - TOP}
              fill="transparent"
              role={editable ? undefined : 'button'}
              tabIndex={editable || !onBarClick ? -1 : 0}
              aria-label={editable ? undefined : `Go to bar ${bar}`}
              className={cn('outline-none', !editable && onBarClick && 'cursor-pointer', editable && 'cursor-crosshair')}
              onClick={(e) => onBackgroundClick(e, bar)}
              onKeyDown={(e) => {
                if (!editable && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  e.stopPropagation();
                  onBarClick?.(bar);
                }
              }}
            />
            <line x1={x} x2={x} y1={TOP} y2={BOTTOM} stroke={k === 0 ? '#2b2d40' : '#4a4c5e'} strokeWidth={k === 0 ? 2 : 1} aria-hidden />
          </g>
        );
      })}
      <line x1={W - 0.5} x2={W - 0.5} y1={TOP} y2={BOTTOM} stroke="#4a4c5e" strokeWidth={1} aria-hidden />

      {/* cues */}
      {cues
        .filter((c) => c.bar >= startBar && c.bar <= endBar)
        .map((c, i) => (
          <g key={`${c.bar}-${i}`} aria-label={`Cue at bar ${c.bar}: ${c.text}`} role="note">
            <title>{`Cue · bar ${c.bar}: ${c.text}`}</title>
            <rect x={barX(c.bar) + 4} y={BOTTOM - 17} width={Math.min(barW - 8, 9 + c.text.length * 5.2)} height={13} rx={3} fill="var(--color-navy)" opacity={0.9} />
            <text x={barX(c.bar) + 8} y={BOTTOM - 7.5} fontSize={8.5} fill="#fff" fontWeight={600}>
              {c.text.length * 5.2 > barW - 16 ? `${c.text.slice(0, Math.max(3, Math.floor((barW - 22) / 5.2)))}…` : c.text}
            </text>
          </g>
        ))}

      {/* notes */}
      {!editable && <EngravedNotes chords={chords} instrument={instrument} startBar={startBar} barW={barW} quarters={barQuarters} />}
      {editable && chords.map((chord) => {
        const first = chord[0].n;
        const cx = beatX(first.bar, first.beat) + 6;
        const ys = chord.map((c) => yFor(c.dispMidi));
        const lowY = Math.max(...ys);
        const highY = Math.min(...ys);
        const dur = first.duration;
        const hollow = dur >= 2;
        const stem = dur < 4;
        const stemX = cx + 5.1;
        const stemTop = highY - 29;
        const flags = dur < 0.5 ? 2 : dur < 1 ? 1 : 0;
        return (
          <g key={`${first.bar}:${first.beat}`}>
            {stem && <line x1={stemX} x2={stemX} y1={lowY - 1} y2={stemTop} stroke="#2b2d40" strokeWidth={1.2} aria-hidden />}
            {Array.from({ length: flags }, (_, f) => (
              <path key={f} d={`M${stemX} ${stemTop + f * 5} q 0.5 3.5 5 5.5 q 1.8 2.2 -0.6 6.5 q 1.2 -4.2 -4.4 -7`} fill="#2b2d40" aria-hidden />
            ))}
            {chord.map(({ n, i, dispMidi, xHead }) => {
              const y = yFor(dispMidi);
              const sharp = instrument !== 'DRUMS' && diatonic(n.midi).sharp;
              const isSel = editable && selected === i;
              const label = `${instrument === 'DRUMS' ? 'Drum hit' : noteName(n.midi)} ${durationName(n.duration)} note, bar ${n.bar}, beat ${Math.floor(n.beat / quarterPerBeat) + 1}`;
              return (
                <g
                  key={i}
                  role={editable ? 'button' : undefined}
                  tabIndex={editable ? 0 : undefined}
                  aria-label={editable ? `${label}. Arrow keys move, Delete removes.` : undefined}
                  aria-pressed={editable ? isSel : undefined}
                  onFocus={() => editable && setSelected(i)}
                  onClick={(e) => {
                    if (!editable) return;
                    e.stopPropagation();
                    setSelected(i);
                  }}
                  onKeyDown={(e) => onNoteKey(e, i)}
                  className={cn(editable && 'cursor-pointer focus:outline-none')}
                >
                  {ledger(y).map((ly) => (
                    <line key={ly} x1={cx - 8} x2={cx + 8} y1={ly} y2={ly} stroke="#7b7d8e" strokeWidth={1} aria-hidden />
                  ))}
                  {sharp && (
                    <text x={cx - 15} y={y + 4} fontSize={13} fill="#2b2d40" aria-hidden>
                      ♯
                    </text>
                  )}
                  {isSel && <circle cx={cx} cy={y} r={9} fill="none" stroke="var(--color-brand)" strokeWidth={2} />}
                  {xHead ? (
                    <path d={`M${cx - 4} ${y - 4} L${cx + 4} ${y + 4} M${cx + 4} ${y - 4} L${cx - 4} ${y + 4}`} stroke="#2b2d40" strokeWidth={1.6} />
                  ) : (
                    <ellipse
                      cx={cx}
                      cy={y}
                      rx={5.9}
                      ry={4.2}
                      transform={`rotate(-22 ${cx} ${y})`}
                      fill={hollow ? '#fff' : isSel ? 'var(--color-brand)' : '#2b2d40'}
                      stroke={isSel ? 'var(--color-brand)' : '#2b2d40'}
                      strokeWidth={hollow ? 1.5 : 0.5}
                    />
                  )}
                  <title>{label}</title>
                </g>
              );
            })}
          </g>
        );
      })}

      {/* trace markers */}
      {markerPos.map(({ m, stack }) => {
        const cx = beatX(m.bar, (m.beat - 1) * quarterPerBeat) + 6;
        const size = 11;
        return <MemberShape key={m.id} instrument={m.instrument} alt={m.alt} variant="solid" size={size} x={cx - size / 2 + stack * 8} y={TOP + 4} title={m.label} />;
      })}
    </svg>
  );
}
