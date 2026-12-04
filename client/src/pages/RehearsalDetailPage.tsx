import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ListPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAppState } from '@/lib/appState';
import { usePresencePage } from '@/lib/socket';
import { useClusters, useQueueMutations, useSong, useTraces } from '@/hooks/queries';
import { useEngine } from '@/audio/useEngine';
import { ErrorState, LoadingCard } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { MemberShape } from '@/components/music/MemberShape';
import { PartSheetCard } from '@/features/shared/PartSheetCard';
import { LoopQueuePanel } from '@/features/rehearsal/LoopQueuePanel';
import { useBandLoop } from '@/features/rehearsal/useBandLoop';
import { INSTRUMENT_ORDER, INSTRUMENTS, memberLooks } from '@/lib/members';
import { parseRange, sectionAt } from '@/lib/music';
import { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { Instrument } from '@/lib/types';
import { NotFoundPage } from './NotFoundPage';

export function RehearsalDetailPage() {
  const { range: rangeParam } = useParams();
  const { currentSongId, band, membership } = useAppState();
  const songQ = useSong(currentSongId);
  const sharedQ = useTraces(currentSongId, 'shared');
  const clustersQ = useClusters(currentSongId);
  const queue = useQueueMutations(currentSongId ?? '');
  const bar = useEngine((s) => s.bar);
  const [tab, setTab] = useState<Instrument | null>(null);
  usePresencePage('rehearsal-detail', currentSongId);

  const song = songQ.data;
  const range = song ? parseRange(rangeParam, song.barCount) : null;
  const loop = useBandLoop(currentSongId ?? '', range?.start ?? 1, range?.end ?? 1);
  const instruments = useMemo(
    () => (song ? [...new Set(song.tracks.map((t) => t.instrument))].sort((a, b) => INSTRUMENT_ORDER.indexOf(a) - INSTRUMENT_ORDER.indexOf(b)) : []),
    [song],
  );

  if (songQ.isLoading) return <LoadingCard label="Loading bars" />;
  if (songQ.error || !song || !band) return <ErrorState error={songQ.error} onRetry={() => songQ.refetch()} />;
  if (!range) return <NotFoundPage title="Invalid bar range" body={`Bar ranges look like 55-64 and must be within 1–${song.barCount}.`} />;

  const selected = tab ?? (instruments.includes(membership?.instrument as Instrument) ? (membership!.instrument as Instrument) : instruments[0]);

  const looks = memberLooks(band.members);
  const inRange = (sharedQ.data ?? []).filter((t) => t.bar >= range.start && t.bar <= range.end);
  const memberIds = [...new Set(inRange.map((t) => t.userId))];
  const cluster = clustersQ.data?.find((c) => c.startBar === range.start && c.endBar === range.end);
  const a = sectionAt(song.sections, range.start);
  const b = sectionAt(song.sections, range.end);
  const kind = cluster?.kind ?? (a && b && a.name !== b.name ? 'transition' : 'phrase');
  const sectionName = cluster?.sectionName ?? b?.name ?? a?.name ?? 'Custom range';
  const bandSize = band.members.length;
  const markers = inRange.map((t) => {
    const look = looks.get(t.userId);
    return {
      id: t.id,
      bar: t.bar,
      beat: t.beat,
      instrument: (look?.instrument ?? 'OTHER') as Instrument,
      alt: look?.alt,
      label: `${t.user.displayName} · bar ${t.bar}, beat ${t.beat}${t.note ? ` — ${t.note}` : ''}`,
    };
  });
  const legend = [...band.members].sort((x, y) => INSTRUMENT_ORDER.indexOf(x.instrument) - INSTRUMENT_ORDER.indexOf(y.instrument));

  return (
    <div className="flex flex-col gap-[23px]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to={`/songs/${song.id}/rehearsal`} className="rounded text-[11px] font-bold text-brand hover:underline">
            ← Combined timeline
          </Link>
          <p className="eyebrow mt-[13px]">Rehearsal detail · {sectionName}</p>
          <h1 className="page-title mt-[3px]">
            {range.start === range.end ? `Bar ${range.start}` : `Bars ${range.start}–${range.end}`}
          </h1>
          <p className="mt-[8px] text-[12.5px] text-muted">
            {memberIds.length === 0
              ? 'No shared traces in these bars yet'
              : `${memberIds.length === bandSize ? `${memberIds.length} of ${bandSize}` : memberIds.length} ${memberIds.length === 1 ? 'member' : 'members'} marked this ${kind}`}
          </p>
        </div>
        <div className="flex items-center gap-2 pt-[38px]">
          <Button
            size="lg"
            variant="ghost"
            onClick={() =>
              queue.add.mutate(
                { startBar: range.start, endBar: range.end, tempoPercent: 80, repetitions: 4, label: cluster?.name ?? null },
                { onSuccess: () => toast.success(`Queued bars ${range.start}–${range.end}`), onError: (e) => toast.error(errorMessage(e)) },
              )
            }
          >
            <ListPlus size={14} aria-hidden /> Queue these bars
          </Button>
          <Button size="lg" variant="primary" onClick={() => (loop.active ? loop.stop() : void loop.start())} aria-pressed={loop.active}>
            {loop.active ? 'Stop loop' : 'Loop these bars as a band'}
          </Button>
        </div>
      </div>

      {inRange.length > 0 && (
        <section className="card px-5 py-4" aria-labelledby="shared-notes">
          <h2 id="shared-notes" className="text-base font-bold">Shared practice traces</h2>
          <ul className="mt-2 divide-y divide-line-soft">
            {inRange.map(t => (
              <li key={t.id} className="py-2">
                <p className="text-xs font-semibold text-ink-2">{t.user.displayName} · Bar {t.bar}, beat {t.beat}</p>
                <p className="mt-1 break-words text-sm">{t.note || 'Marked for rehearsal'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div role="tablist" aria-label="Instrument part" className="flex flex-wrap gap-[8px]">
        {instruments.map((i) => {
          const on = i === selected;
          return (
            <button
              key={i}
              role="tab"
              aria-selected={on}
              onClick={() => setTab(i)}
              className={cn(
                'flex h-[37px] w-[104px] items-center gap-[9px] rounded-[8px] border px-[13px] text-[11px] font-bold transition-colors',
                on ? 'border-brand-200 bg-brand-50 text-brand-700' : 'border-line bg-white text-ink hover:bg-page',
              )}
            >
              <MemberShape instrument={i} size={14} />
              {INSTRUMENTS[i].label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" aria-label={`${INSTRUMENTS[selected ?? 'OTHER'].label} part`}>
        {(instruments.length ? instruments : [undefined]).map(instrument => {
          const track = song.tracks.find(t => t.instrument === instrument);
          return <PartSheetCard
            key={track?.id ?? 'no-part'}
            active={selected === instrument}
            song={song}
            track={track}
            startBar={range.start}
            endBar={range.end}
            currentBar={bar >= range.start && bar <= range.end ? bar : undefined}
            markers={markers}
            loop={loop.active ? { startBar: range.start, endBar: range.end } : null}
          />;
        })}
        <ul className="mt-[13px] flex flex-wrap justify-center gap-x-5 gap-y-2" aria-label="Legend">
          {legend.map((m) => (
            <li key={m.id} className="flex items-center gap-[6px] text-[10px] text-ink-2">
              <MemberShape instrument={m.instrument} alt={looks.get(m.userId)?.alt} size={13} />
              {m.user.displayName} · {INSTRUMENTS[m.instrument].label}
            </li>
          ))}
        </ul>
      </div>

      <LoopQueuePanel songId={song.id} barCount={song.barCount} defaultRange={range} />
    </div>
  );
}
