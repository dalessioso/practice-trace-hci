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
export function PracticeTimeline({ barCount, sections, traces, timeSignature }: { barCount: number; sections: Section[]; traces: Trace[]; timeSignature: string }) {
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
        className="relative h-[51px] cursor-pointer touch-none overflow-visible rounded-b-[4px] bg-[#f7f7fa]"
      >
        <div aria-hidden className="absolute inset-y-0 left-0 bg-brand-50" style={{ width: `${pct}%` }} />
        {loop && (
          <div
            aria-hidden
            className="absolute inset-y-0 border-x-2 border-brand-200 bg-brand-100/60"
            style={{ left: `${((loop.startBar - 1) / barCount) * 100}%`, width: `${((loop.endBar - loop.startBar + 1) / barCount) * 100}%` }}
          />
        )}
        <BarTicks barCount={barCount} className="absolute inset-0" />
        {traces.map((t) => (
          <span
            key={t.id}
            aria-hidden
            className="absolute bottom-[8px] h-[7px] w-[7px] -translate-x-1/2 rounded-full border-[1.5px] border-white bg-guitar shadow-[0_0_0_1px_var(--color-brand-200)]"
            style={{ left: `${(((t.bar - 1) * beatsPerBar + (t.beat - 0.5)) / (barCount * beatsPerBar)) * 100}%`, background: t.isShared ? 'var(--color-brand)' : 'var(--color-brand-200)' }}
            title={`Bar ${t.bar}, beat ${t.beat}`}
          />
        ))}
        <div aria-hidden className="absolute -top-[10px] bottom-0 w-[2px] -translate-x-1/2 bg-brand" style={{ left: `${pct}%` }}>
          <span className="absolute -left-[5px] top-0 h-3 w-3 rounded-full border-2 border-white bg-brand shadow" />
        </div>
      </div>
      <div className="mt-[6px] flex justify-between text-[9px] text-muted">
        <span>Bar 1</span>
        <span>Bar {barCount}</span>
      </div>
    </div>
  );
}
