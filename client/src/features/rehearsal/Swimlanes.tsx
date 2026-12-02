import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { BarTicks } from '@/components/music/BarTicks';
import { MemberShape } from '@/components/music/MemberShape';
import { SectionRow } from '@/components/music/SectionRow';
import { Tooltip } from '@/components/ui/tooltip';
import { INSTRUMENT_ORDER, INSTRUMENTS, difficultyLabel } from '@/lib/members';
import { parseTimeSignature } from '@/lib/music';
import type { BandMember, Section, Trace } from '@/lib/types';

/** One lane per member with their shared traces plotted by bar and beat. */
export function Swimlanes({ members, traces, sections, barCount, timeSignature }: { members: BandMember[]; traces: Trace[]; sections: Section[]; barCount: number; timeSignature: string }) {
  const bar = useEngine((s) => s.bar);
  const { beatsPerBar } = parseTimeSignature(timeSignature);
  const sorted = [...members].sort((a, b) => INSTRUMENT_ORDER.indexOf(a.instrument) - INSTRUMENT_ORDER.indexOf(b.instrument));
  const x = (b: number, beat: number) => (((b - 1) * beatsPerBar + beat - 0.5) / (barCount * beatsPerBar)) * 100;

  return (
    <div>
      <div className="flex">
        <div className="w-[150px] shrink-0" />
        <SectionRow sections={sections} barCount={barCount} inline className="flex-1" />
      </div>
      <ul className="mt-[6px]" aria-label="Shared traces by member">
        {sorted.map((m) => {
          const mine = traces.filter((t) => t.userId === m.userId);
          return (
            <li key={m.id} className="flex h-[61px] items-center border-b border-line-soft first:border-t">
              <div className="flex w-[150px] shrink-0 items-center gap-[9px]">
                <MemberShape instrument={m.instrument} size={21} />
                <div className="leading-tight">
                  <p className="text-[11px] font-bold">{m.user.displayName}</p>
                  <p className="text-[9px] text-muted">{INSTRUMENTS[m.instrument].label}</p>
                </div>
              </div>
              <div className="relative h-[30px] flex-1" aria-label={`${m.user.displayName}: ${mine.length} shared ${mine.length === 1 ? 'trace' : 'traces'}`} role="group">
                <BarTicks barCount={barCount} className="absolute inset-0 bg-[#f8f8fa]" color="rgb(31 32 51 / 0.08)" />
                <span aria-hidden className="absolute -inset-y-[15px] w-px bg-ink-2/60" style={{ left: `${((bar - 0.5) / barCount) * 100}%` }} />
                {mine.map((t) => {
                  const diff = difficultyLabel(t.difficulty);
                  const label = `${m.user.displayName} · bar ${t.bar}, beat ${t.beat}${diff ? ` · ${diff}` : ''}${t.note ? ` — ${t.note}` : ''}`;
                  return (
                    <Tooltip key={t.id} content={label} side="top">
                      <button
                        aria-label={label}
                        onClick={() => engine.seekToBar(t.bar)}
                        className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-sm transition-transform hover:scale-125"
                        style={{ left: `${x(t.bar, t.beat)}%` }}
                      >
                        <MemberShape instrument={m.instrument} variant="solid" size={m.instrument === 'KEYS' ? 15 : 13} wide={m.instrument !== 'KEYS'} />
                      </button>
                    </Tooltip>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
