import type { Section } from '@/lib/types';
import { useEngine } from '@/audio/useEngine';
import { cn } from '@/lib/utils';

/**
 * Row of section header boxes ("Intro 1–8", "Verse 1 9–24", …) laid out proportionally to bar count.
 * `inline` renders name and range on one line (Rehearsal), otherwise stacked (Practice).
 */
export function SectionRow({ sections, barCount, inline, className, onSelect }: { sections: Section[]; barCount: number; inline?: boolean; className?: string; onSelect?: (s: Section) => void }) {
  const currentBar = useEngine(s => s.bar);
  if (!sections.length) {
    return <div className={cn('rounded-md bg-chip px-2 py-1.5 text-[10px] text-muted', className)}>No sections yet — add them in the arrangement editor.</div>;
  }
  return (
    <div className={cn('relative', inline ? 'h-[21px]' : 'h-[38px]', className)}>
      {sections.map((s) => {
        const left = ((s.startBar - 1) / barCount) * 100;
        const width = ((s.endBar - s.startBar + 1) / barCount) * 100;
        const Comp = onSelect ? 'button' : 'div';
        return (
          <Comp
            key={`${s.name}-${s.startBar}`}
            {...(onSelect ? { onClick: () => onSelect(s), 'aria-label': `Jump to ${s.name}, bars ${s.startBar} to ${s.endBar}` } : {})}
            className={cn(
              'absolute top-0 h-full overflow-hidden rounded-t-[4px] bg-chip text-left',
              inline ? 'flex items-center gap-1 rounded-[4px] px-1.5' : 'px-[9px] pt-[6px]',
              onSelect && 'hover:bg-brand-50',
              currentBar >= s.startBar && currentBar <= s.endBar && 'bg-brand-100 border-b-2 border-brand',
            )}
            style={{ left: `calc(${left}% + 1.5px)`, width: `calc(${width}% - 3px)` }}
          >
            <span className={cn('block truncate font-semibold text-ink', inline ? 'text-[9px]' : 'text-[10px] leading-[13px]')}>{s.name}</span>
            <span className={cn('block truncate text-muted', inline ? 'text-[8px]' : 'text-[8.5px] leading-[12px]')}>
              {s.startBar}–{s.endBar}
            </span>
          </Comp>
        );
      })}
    </div>
  );
}
