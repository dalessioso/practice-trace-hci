import type { Trace } from '@/lib/types';

/** Per-bar shared difficulty: distinct members marking within a 4-bar neighbourhood. */
export function HeatStrip({ traces, barCount, bandSize }: { traces: Trace[]; barCount: number; bandSize: number }) {
  const heat = Array.from({ length: barCount }, (_, i) => {
    const bar = i + 1;
    return new Set(traces.filter((t) => t.bar >= bar - 1 && t.bar <= bar + 2).map((t) => t.userId)).size;
  });
  const max = Math.max(1, bandSize);
  const peak = heat.indexOf(Math.max(...heat)) + 1;
  return (
    <div
      role="img"
      aria-label={traces.length ? `Heat across the song. Most shared difficulty around bar ${peak}.` : 'Heat across the song. No shared traces yet.'}
      className="flex h-[11px] overflow-hidden rounded-full"
    >
      {heat.map((h, i) => (
        <span
          key={i}
          className="h-full flex-1"
          style={{ background: h === 0 ? 'var(--color-brand-100)' : `color-mix(in srgb, var(--color-brand) ${Math.round(18 + (h / max) * 72)}%, var(--color-brand-100))` }}
        />
      ))}
    </div>
  );
}
