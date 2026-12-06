import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { SectionRow } from '@/components/music/SectionRow';
import { BarTicks } from '@/components/music/BarTicks';
import type { Section, Trace } from '@/lib/types';
import { parseTimeSignature } from '@/lib/music';

/**
 * Whole-song overview: section headers, bar grid, the user's trace dots and the playhead.
 * The grid is a slider: click/drag or use arrow keys (←/→ one bar, PageUp/PageDown 8 bars) to seek.
 */
export function PracticeTimeline({
  barCount,
  sections,
  traces,
  timeSignature,
}: {
  barCount: number;
  sections: Section[];
  traces: Trace[];
  timeSignature: string;
}) {
  const positionQ = useEngine((s) => s.positionQ);
  const bar = useEngine((s) => s.bar);
  const loop = useEngine((s) => s.loop);
  const { quarterPerBar, beatsPerBar } = parseTimeSignature(timeSignature);
  const pct = Math.min(100, (positionQ / (barCount * quarterPerBar)) * 100);
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const seekFromPointer = (e: PointerEvent) => {
    const rect = ref.current!.getBoundingClientRect();
    const frac = Math.min(0.9999, Math.max(0, (e.clientX - rect.left) / rect.width));
    const q = frac * barCount * quarterPerBar;
    const b = Math.floor(q / quarterPerBar) + 1;
    engine.seekToBar(b);
  };

  const onKey = (e: KeyboardEvent) => {
    const map: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 8, PageDown: -8 };
    if (e.key in map) {
      e.preventDefault();
      engine.seekToBar(bar + map[e.key]);
    } else if (e.key === 'Home') {
      e.preventDefault();
      engine.seekToBar(1);
    } else if (e.key === 'End') {
      e.preventDefault();
      engine.seekToBar(barCount);
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-[13px] text-muted">
        <span>Click a section or bar to jump</span>
        <span className="font-mono font-semibold tabular-nums text-ink-2">
          Bar {bar} of {barCount}
        </span>
      </div>
      <SectionRow sections={sections} barCount={barCount} onSelect={(s) => engine.seekToBar(s.startBar)} />
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label="Song position by bar"
        aria-valuemin={1}
        aria-valuemax={barCount}
        aria-valuenow={bar}
        aria-valuetext={`Bar ${bar} of ${barCount}`}
        onKeyDown={onKey}
        onPointerDown={(e) => {
          dragging.current = true;
          (e.target as Element).setPointerCapture?.(e.pointerId);
          seekFromPointer(e);
        }}
        onPointerMove={(e) => dragging.current && seekFromPointer(e)}
        onPointerUp={() => (dragging.current = false)}
        className="relative h-[56px] cursor-pointer touch-none overflow-visible rounded-b-[6px] border border-t-0 border-line bg-page"
      >
        <div aria-hidden className="absolute inset-y-0 left-0 bg-brand-50/75" style={{ width: `${pct}%` }} />
        {loop && (
          <div
            aria-hidden
            className="absolute inset-y-0 border-x-2 border-brand-200 bg-brand-100/65"
            style={{
              left: `${((loop.startBar - 1) / barCount) * 100}%`,
              width: `${((loop.endBar - loop.startBar + 1) / barCount) * 100}%`,
            }}
          />
        )}
        <BarTicks barCount={barCount} className="absolute inset-0" />
        {traces.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              engine.seekToTrace(t.bar, t.beat);
            }}
            aria-label={`Jump to bar ${t.bar}, beat ${t.beat}${t.isShared ? ' (shared)' : ' (private)'}`}
            title={`Bar ${t.bar}, beat ${t.beat}${t.isShared ? ' (shared)' : ' (private)'}`}
            className="absolute bottom-[4px] flex h-[24px] w-[24px] -translate-x-1/2 items-center justify-center rounded-full focus-visible:outline-2"
            style={{
              left: `${(((t.bar - 1) * beatsPerBar + (t.beat - 0.5)) / (barCount * beatsPerBar)) * 100}%`,
            }}
          >
            <span
              aria-hidden
              className="h-[10px] w-[10px] rounded-full border-2 border-white shadow-[0_0_0_1px_var(--color-line)]"
              style={{ background: t.isShared ? 'var(--color-brand)' : 'var(--color-ink-2)' }}
            />
          </button>
        ))}
        <div aria-hidden className="pointer-events-none absolute -top-[8px] bottom-0 w-[2px] -translate-x-1/2 bg-brand" style={{ left: `${pct}%` }}>
          <span className="absolute -left-[6px] top-0 h-3.5 w-3.5 rounded-full border-2 border-white bg-brand shadow" />
        </div>
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[12px] text-muted tabular-nums">
        <span>Bar 1</span>
        <span>Bar {barCount}</span>
      </div>
    </div>
  );
}
