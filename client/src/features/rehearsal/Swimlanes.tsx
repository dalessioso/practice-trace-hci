import { Link, useNavigate } from 'react-router-dom';
import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { BarTicks } from '@/components/music/BarTicks';
import { MemberShape } from '@/components/music/MemberShape';
import { SectionRow } from '@/components/music/SectionRow';
import { Tooltip } from '@/components/ui/tooltip';
import { INSTRUMENT_ORDER, INSTRUMENTS, difficultyLabel, memberLooks } from '@/lib/members';
import { parseTimeSignature } from '@/lib/music';
import type { BandMember, Section, Trace } from '@/lib/types';

/** One lane per member with their shared traces plotted by bar and beat. */
export function Swimlanes({ songId, members, traces, sections, barCount, timeSignature }: { songId: string; members: BandMember[]; traces: Trace[]; sections: Section[]; barCount: number; timeSignature: string }) {
  const navigate = useNavigate();
  const passagePath = (start: number, end: number) => `/songs/${songId}/rehearsal/${start}-${end}`;
  const openSection = (section: Section) => {
    engine.seekToBar(section.startBar);
    navigate(passagePath(section.startBar, section.endBar));
  };
  const bar = useEngine((s) => s.bar);
  const { beatsPerBar } = parseTimeSignature(timeSignature);
  const looks = memberLooks(members);
  const sorted = [...members].sort((a, b) => INSTRUMENT_ORDER.indexOf(a.instrument) - INSTRUMENT_ORDER.indexOf(b.instrument));
  const x = (b: number, beat: number) => (((b - 1) * beatsPerBar + beat - 0.5) / (barCount * beatsPerBar)) * 100;

  return (
    <div>
      <div className="flex">
        <div className="w-[96px] shrink-0 sm:w-[150px]" />
        <SectionRow sections={sections} barCount={barCount} inline className="flex-1" onSelect={openSection} />
      </div>
      <ul className="mt-[6px]" aria-label="Shared traces by member">
        {sorted.map((m) => {
          const mine = traces.filter((t) => t.userId === m.userId);
          return (
            <li key={m.id} className="flex h-[61px] items-center border-b border-line-soft first:border-t">
              <div className="flex w-[96px] shrink-0 items-center gap-[9px] sm:w-[150px]">
                <MemberShape instrument={m.instrument} alt={looks.get(m.userId)?.alt} size={21} />
                <div className="leading-tight">
                  <p className="text-[11px] font-bold">{m.user.displayName}</p>
                  <p className="text-[9px] text-muted">{INSTRUMENTS[m.instrument].label}</p>
                </div>
              </div>
              <div className="relative h-[30px] flex-1" aria-label={`${m.user.displayName}: ${mine.length} shared ${mine.length === 1 ? 'trace' : 'traces'}`} role="group">
                <BarTicks barCount={barCount} className="absolute inset-0 bg-[#f8f8fa]" color="rgb(31 32 51 / 0.08)" />
                {sections.map(section => {
                  const count = mine.filter(t => t.bar >= section.startBar && t.bar <= section.endBar).length;
                  return <button key={section.startBar} onClick={() => openSection(section)}
                    aria-label={`${m.user.displayName}, ${section.name}: ${count} shared traces`}
                    title={`${section.name} · ${count} shared traces`}
                    className="absolute inset-y-0 border-r border-white/70"
                    style={{left:x(section.startBar,0.5)+'%', width:((section.endBar-section.startBar+1)/barCount)*100+'%',
                      background:count ? `color-mix(in srgb, ${INSTRUMENTS[m.instrument].color} ${Math.min(65,12+count*9)}%, transparent)` : undefined}} />;
                })}
                <span aria-hidden className="pointer-events-none absolute -inset-y-[15px] w-px bg-ink-2/60" style={{ left: `${((bar - 0.5) / barCount) * 100}%` }} />
                {mine.map((t) => {
                  const diff = difficultyLabel(t.difficulty);
                  const label = `${m.user.displayName} · bar ${t.bar}, beat ${t.beat}${diff ? ` · ${diff}` : ''}${t.note ? ` — ${t.note}` : ''}`;
                  return (
                    <Tooltip key={t.id} content={label} side="top">
                      <Link
                        to={passagePath(t.bar, t.bar)}
                        aria-label={label}
                        onClick={() => engine.seekToTrace(t.bar, t.beat)}
                        className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-sm transition-transform hover:scale-125"
                        style={{ left: `clamp(10px, ${x(t.bar, t.beat)}%, calc(100% - 10px))` }}
                      >
                        <MemberShape instrument={m.instrument} alt={looks.get(m.userId)?.alt} variant="solid" size={15} />
                      </Link>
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
