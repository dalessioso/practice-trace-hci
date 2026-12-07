import { Link, useNavigate } from 'react-router-dom';
import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { BarTicks } from '@/components/music/BarTicks';
import { MemberShape } from '@/components/music/MemberShape';
import { SectionRow } from '@/components/music/SectionRow';
import { Tooltip } from '@/components/ui/tooltip';
import { useAppState } from '@/lib/appState';
import { INSTRUMENT_ORDER, INSTRUMENTS, difficultyLabel, memberLooks } from '@/lib/members';
import { parseTimeSignature } from '@/lib/music';
import type { BandMember, Section, Trace } from '@/lib/types';

/** One lane per band member with their shared notes plotted by bar and beat. */
type LaneData = {
  members: BandMember[];
  traces: Trace[];
  sections: Section[];
  barCount: number;
  timeSignature: string;
};

export function Swimlanes({ songId, ...data }: LaneData & { songId: string }) {
  const { user } = useAppState();
  return <RehearsalLanes {...data} viewerId={user?.id}
    passagePath={(start, end) => `/songs/${songId}/rehearsal/${start}-${end}`} />;
}

export function RehearsalLanes({ members, traces, sections, barCount, timeSignature, viewerId, passagePath }: LaneData & {
  viewerId?: string;
  passagePath: (start: number, end: number, beat?: number) => string;
}) {
  const navigate = useNavigate();
  const openSection = (section: Section) => {
    engine.seekToBar(section.startBar);
    navigate(passagePath(section.startBar, section.endBar));
  };
  const bar = useEngine((s) => s.bar);
  const { beatsPerBar } = parseTimeSignature(timeSignature);
  const looks = memberLooks(members);
  const sorted = [...members].sort(
    (a, b) => INSTRUMENT_ORDER.indexOf(a.instrument) - INSTRUMENT_ORDER.indexOf(b.instrument),
  );
  const x = (b: number, beat: number) => (((b - 1) * beatsPerBar + beat - 0.5) / (barCount * beatsPerBar)) * 100;

  return (
    <div className="overflow-x-auto pb-1">
      <div className="min-w-[480px]">
        <div className="flex items-center">
          <div className="w-[120px] shrink-0 sm:w-[168px]">
            <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">Musician</span>
          </div>
          <SectionRow sections={sections} barCount={barCount} inline className="flex-1" onSelect={openSection} />
        </div>
        <ul className="mt-2" aria-label="Shared rehearsal notes by band member">
          {sorted.map((m) => {
            const mine = traces.filter((t) => t.userId === m.userId);
            const isMe = m.userId === viewerId;
            return (
              <li
                key={m.id}
                className="flex min-h-[64px] items-center border-b border-line-soft py-1.5 first:border-t"
              >
                <div className="flex w-[120px] shrink-0 items-center gap-2.5 pr-2 sm:w-[168px]">
                  <MemberShape instrument={m.instrument} alt={looks.get(m.userId)?.alt} size={20} />
                  <div className="min-w-0 leading-tight">
                    <p className="truncate text-[13px] font-bold text-ink">
                      {m.user.displayName}
                      {isMe && <span className="ml-1 text-[11px] font-semibold text-brand-700">(You)</span>}
                    </p>
                    <p className="truncate text-[11.5px] font-medium text-muted">
                      {INSTRUMENTS[m.instrument].label}
                      {mine.length > 0 ? ` · ${mine.length}` : ''}
                    </p>
                  </div>
                </div>
                <div
                  className="relative h-[34px] flex-1 rounded-md"
                  aria-label={`${m.user.displayName}: ${mine.length} shared ${mine.length === 1 ? 'note' : 'notes'}`}
                  role="group"
                >
                  <BarTicks
                    barCount={barCount}
                    className="absolute inset-0 rounded-md bg-[#f6f6fa]"
                    color="rgb(31 32 51 / 0.1)"
                  />
                  {sections.map((section) => {
                    const count = mine.filter((t) => t.bar >= section.startBar && t.bar <= section.endBar).length;
                    return (
                      <button
                        key={section.startBar}
                        onClick={() => openSection(section)}
                        aria-label={`${m.user.displayName}, ${section.name}: ${count} shared ${count === 1 ? 'note' : 'notes'}`}
                        title={`${section.name} (bars ${section.startBar}–${section.endBar}) · ${count} shared ${count === 1 ? 'note' : 'notes'}`}
                        className="absolute inset-y-0 border-r border-white/80 transition-colors hover:bg-black/5"
                        style={{
                          left: `${x(section.startBar, 0.5)}%`,
                          width: `${((section.endBar - section.startBar + 1) / barCount) * 100}%`,
                          background: count
                            ? `color-mix(in srgb, ${INSTRUMENTS[m.instrument].color} ${Math.min(60, 14 + count * 10)}%, transparent)`
                            : undefined,
                        }}
                      />
                    );
                  })}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -inset-y-2.5 w-[1.5px] bg-ink/55"
                    style={{ left: `${((bar - 0.5) / barCount) * 100}%` }}
                  />
                  {mine.map((t) => {
                    const diff = difficultyLabel(t.difficulty);
                    const sec = sections.find((s) => t.bar >= s.startBar && t.bar <= s.endBar)?.name;
                    const label = `${m.user.displayName} · ${sec ? `${sec} · ` : ''}Bar ${t.bar}, beat ${t.beat}${diff ? ` · ${diff}` : ''}${t.note ? ` — “${t.note}”` : ''}`;
                    return (
                      <Tooltip key={t.id} content={label} side="top">
                        <Link
                          to={passagePath(t.bar, t.bar, t.beat)}
                          aria-label={label}
                          onClick={() => engine.seekToTrace(t.bar, t.beat)}
                          className="absolute top-1/2 flex h-[28px] w-[28px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md transition-transform hover:scale-125 focus-visible:scale-125"
                          style={{ left: `clamp(14px, ${x(t.bar, t.beat)}%, calc(100% - 14px))` }}
                        >
                          <MemberShape
                            instrument={m.instrument}
                            alt={looks.get(m.userId)?.alt}
                            variant="solid"
                            size={16}
                          />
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
    </div>
  );
}
