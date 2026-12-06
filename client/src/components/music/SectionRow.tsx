import type { Section } from '@/lib/types';
import { useEngine } from '@/audio/useEngine';
import { cn } from '@/lib/utils';

/**
 * Row of section header boxes ("Intro 1–8", "Verse 1 9–24", …) laid out proportionally to bar count.
 * `inline` renders name and range on one line (Rehearsal), otherwise stacked (Practice).
 */
export function SectionRow({ sections, barCount, inline, className, onSelect }: { sections: Section[]; barCount: number; inline?: boolean; className?: string; onSelect?: (s: Section) => void }) {
  const currentBar = useEngine((s) => s.bar);
  if (!sections.length) {
    return <div className={cn('rounded-md bg-chip px-3 py-2 text-[12px] text-muted', className)}>No sections yet — add them in the arrangement editor.</div>;
  }
  return (
    <div className={cn('relative', inline ? 'h-[30px]' : 'h-[48px]', className)}>
      {sections.map((s) => {
        const left = ((s.startBar - 1) / barCount) * 100;
        const width = ((s.endBar - s.startBar + 1) / barCount) * 100;
        const Comp = onSelect ? 'button' : 'div';
        const active = currentBar >= s.startBar && currentBar <= s.endBar;
        return (
          <Comp
            key={`${s.name}-${s.startBar}`}
            {...(onSelect ? { type: 'button' as const, onClick: () => onSelect(s), 'aria-label': `Jump to ${s.name}, bars ${s.startBar} to ${s.endBar}` } : {})}
            className={cn(
              'absolute top-0 h-full overflow-hidden rounded-t-[6px] border border-transparent bg-chip text-left transition-colors',
              inline ? 'flex items-center gap-1.5 rounded-[5px] px-2' : 'px-2.5 pt-1.5',
              onSelect && 'hover:border-brand-200 hover:bg-brand-50',
              active && 'border-b-2 border-b-brand bg-brand-100',
            )}
            style={{ left: `calc(${left}% + 1.5px)`, width: `calc(${width}% - 3px)` }}
          >
            <span className={cn('block truncate font-bold text-ink', inline ? 'text-[11px]' : 'text-[12px] leading-[15px]')}>{s.name}</span>
            <span className={cn('block truncate font-mono tabular-nums text-muted', inline ? 'text-[10.5px]' : 'text-[11px] leading-[14px]')}>
              {s.startBar}–{s.endBar}
            </span>
          </Comp>
        );
      })}
    </div>
  );
}
