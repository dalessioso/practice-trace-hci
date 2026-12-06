import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Headphones, ListPlus, Repeat, RotateCw, Square, Users, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { useAppState } from '@/lib/appState';
import { usePresencePage, useSocket } from '@/lib/socket';
import { useClusters, useQueueMutations, useSong, useTraces } from '@/hooks/queries';
import { engine } from '@/audio/engine';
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
import { cn, formatTime } from '@/lib/utils';
import type { Difficulty, Instrument, Trace } from '@/lib/types';
import { NotFoundPage } from './NotFoundPage';

function plainCue(t: Trace): string {
  if (t.note?.trim()) return t.note.trim();
  const map: Record<Difficulty, string> = {
    TIMING: 'Timing check',
    NOTES: 'Check notes or fingering',
    ENTRANCE: 'Entrance cue',
    TRANSITION: 'Section transition',
  };
  return t.difficulty ? map[t.difficulty] : 'Marked for another pass';
}

export function RehearsalDetailPage() {
  const { range: rangeParam } = useParams();
  const { currentSongId, band, membership, user } = useAppState();
  const { syncState, reconnect } = useSocket();
  const songQ = useSong(currentSongId);
  const sharedQ = useTraces(currentSongId, 'shared');
  const clustersQ = useClusters(currentSongId);
  const queue = useQueueMutations(currentSongId ?? '');

  const bar = useEngine((s) => s.bar);
  const beat = useEngine((s) => s.beat);
  const positionQ = useEngine((s) => s.positionQ);
  const seconds = useEngine((s) => s.seconds);
  const durationSec = useEngine((s) => s.durationSec);
  const playing = useEngine((s) => s.playing || s.countingIn);
  const engineLoop = useEngine((s) => s.loop);

  const [tab, setTab] = useState<Instrument | null>(null);
  usePresencePage('rehearsal-detail', currentSongId);

  const song = songQ.data;
  const range = song ? parseRange(rangeParam, song.barCount) : null;
  const [selectedBar, setSelectedBar] = useState<number | undefined>(range?.start);
  useEffect(() => {
    setSelectedBar(range?.start);
  }, [range?.start, range?.end]);

  const loop = useBandLoop(currentSongId ?? '', range?.start ?? 1, range?.end ?? 1);
  const instruments = useMemo(
    () =>
      song
        ? [...new Set(song.tracks.map((t) => t.instrument))].sort(
            (a, b) => INSTRUMENT_ORDER.indexOf(a) - INSTRUMENT_ORDER.indexOf(b),
          )
        : [],
    [song],
  );

  if (songQ.isLoading) return <LoadingCard label="Loading bars" />;
  if (songQ.error || !song || !band) return <ErrorState error={songQ.error} onRetry={() => songQ.refetch()} />;
  if (!range) {
    return (
      <NotFoundPage
        title="Invalid bar range"
        body={`Bar ranges look like 55-64 and must be within 1–${song.barCount}.`}
      />
    );
  }

  const selected =
    tab ??
    (instruments.includes(membership?.instrument as Instrument)
      ? (membership!.instrument as Instrument)
      : instruments[0]);

  const looks = memberLooks(band.members);
  const inRange = (sharedQ.data ?? []).filter((t) => t.bar >= range.start && t.bar <= range.end);
  const memberIds = [...new Set(inRange.map((t) => t.userId))];
  const cluster = clustersQ.data?.find((c) => c.startBar === range.start && c.endBar === range.end);
  const surroundingCluster = clustersQ.data?.find(
    (c) => c.startBar <= range.start && c.endBar >= range.end && (c.startBar !== range.start || c.endBar !== range.end),
  );
  const a = sectionAt(song.sections, range.start);
  const b = sectionAt(song.sections, range.end);
  const kind = cluster?.kind ?? (a && b && a.name !== b.name ? 'transition' : 'phrase');
  const sectionName = cluster?.sectionName ?? b?.name ?? a?.name ?? 'Custom range';
  const liveSection = sectionAt(song.sections, bar) ?? a;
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
  const legend = [...band.members].sort(
    (x, y) => INSTRUMENT_ORDER.indexOf(x.instrument) - INSTRUMENT_ORDER.indexOf(y.instrument),
  );

  const isAnyBandLoopActive = !!engineLoop?.band && playing;
  const modeStatusText = loop.active
    ? `Band loop synced · ${loop.startedBy ? `Started by ${loop.startedBy}` : 'Active'} · Either musician can stop`
    : loop.soloActive
      ? 'Playing on your device only'
      : isAnyBandLoopActive
        ? `Band loop active on bars ${engineLoop?.startBar}–${engineLoop?.endBar}`
        : playing
          ? 'Playing on your device'
          : 'Ready to play';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/songs/${song.id}/rehearsal`}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line bg-card px-3 text-[13px] font-semibold text-ink-2 hover:bg-page hover:text-ink"
            >
              <ArrowLeft size={14} aria-hidden /> Rehearsal
            </Link>
            {a && (range.start !== a.startBar || range.end !== a.endBar) && (
              <Link
                to={`/songs/${song.id}/rehearsal/${a.startBar}-${a.endBar}`}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-line bg-card px-3 text-[13px] font-semibold text-brand-700 hover:bg-brand-50"
              >
                Full {a.name} ({a.startBar}–{a.endBar})
              </Link>
            )}
            {surroundingCluster && (
              <Link
                to={`/songs/${song.id}/rehearsal/${surroundingCluster.startBar}-${surroundingCluster.endBar}`}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-line bg-card px-3 text-[13px] font-semibold text-brand-700 hover:bg-brand-50"
              >
                Trouble spot ({surroundingCluster.startBar}–{surroundingCluster.endBar})
              </Link>
            )}
          </div>

          <h1 className="page-title mt-4">
            {song.title} · {range.start === range.end ? `Bar ${range.start}` : `Bars ${range.start}–${range.end}`}
          </h1>
          <p className="mt-1 text-[14px] text-muted">
            {sectionName}
            {memberIds.length > 0 &&
              ` · ${memberIds.length === bandSize ? `${memberIds.length} of ${bandSize}` : memberIds.length} ${
                memberIds.length === 1 ? 'member' : 'members'
              } marked this ${kind}`}
          </p>
        </div>

        {/* Distinct "Loop with band" vs "Play on my device" transport */}
        <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:items-end">
          <div className="flex flex-wrap items-center gap-2">
            {loop.active ? (
              <Button size="lg" variant="danger" onClick={() => loop.stop()} aria-pressed={true}>
                <Square size={14} aria-hidden /> Stop band loop
              </Button>
            ) : (
              <Button size="lg" variant="primary" disabled={syncState !== 'connected'} onClick={() => void loop.start()} aria-pressed={false}>
                <Users size={16} aria-hidden /> Loop with band
              </Button>
            )}

            <Button
              size="lg"
              variant="outline"
              aria-pressed={loop.soloActive}
              onClick={() => (loop.soloActive ? loop.stop() : void loop.startSolo())}
            >
              <Headphones size={15} aria-hidden />
              {loop.soloActive ? 'Stop solo play' : 'Play on my device'}
            </Button>

            <Button
              size="lg"
              variant="ghost"
              disabled={queue.add.isPending}
              onClick={() =>
                queue.add.mutate(
                  {
                    startBar: range.start,
                    endBar: range.end,
                    tempoPercent: 80,
                    repetitions: 4,
                    label: cluster?.name ?? `${sectionName} · bar ${range.start}`,
                  },
                  {
                    onSuccess: () =>
                      toast.success(
                        range.start === range.end
                          ? `Queued bar ${range.start}`
                          : `Queued bars ${range.start}–${range.end}`,
                      ),
                    onError: (e) => toast.error(errorMessage(e)),
                  },
                )
              }
            >
              <ListPlus size={15} aria-hidden /> Queue
            </Button>
          </div>
          <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink-2" aria-live="polite">
            <Repeat size={13} className={loop.active ? 'text-brand-700' : 'text-muted'} aria-hidden />
            {modeStatusText}
          </p>
        </div>
      </div>

      {syncState === 'offline' && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-card px-4 py-3 text-[13.5px]"
        >
          <div className="flex items-center gap-2 text-ink-2">
            <WifiOff size={15} className="shrink-0 text-danger" aria-hidden />
            <span>Band sync is offline. You can still play on your device.</span>
          </div>
          <Button size="md" variant="outline" onClick={reconnect}>
            <RotateCw size={14} aria-hidden /> Retry sync
          </Button>
        </div>
      )}

      {/* Shared notes for these bars */}
      {inRange.length > 0 && (
        <section className="card px-5 py-4" aria-labelledby="shared-notes">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="shared-notes" className="text-[17px] font-bold text-ink">
              Shared notes ({inRange.length})
            </h2>
            <span className="text-[12.5px] text-muted">Jump moves the selected bar to that cue</span>
          </div>
          <ul className="mt-2 divide-y divide-line-soft">
            {inRange.map((t) => {
              const look = looks.get(t.userId);
              const instrument = (look?.instrument ?? 'OTHER') as Instrument;
              const isMe = t.userId === user?.id;
              return (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 last:pb-1">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className="mt-1 shrink-0">
                      <MemberShape instrument={instrument} alt={look?.alt} variant="solid" size={16} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] text-ink-2">
                        <span className="font-bold text-ink">
                          {t.user.displayName}
                          {isMe ? ' (You)' : ''}
                        </span>
                        {' · '}
                        <span>{INSTRUMENTS[instrument].label}</span>
                        {' · '}
                        <span className="font-mono font-semibold text-ink tabular-nums">
                          {sectionAt(song.sections, t.bar)?.name ?? sectionName} · Bar {t.bar}.{t.beat}
                        </span>
                      </p>
                      <p className="mt-1 break-words text-[15px] font-medium text-ink">{plainCue(t)}</p>
                    </div>
                  </div>
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => {
                      setSelectedBar(t.bar);
                      engine.seekToTrace(t.bar, t.beat);
                      toast.message(`Selected bar ${t.bar}, beat ${t.beat}`);
                    }}
                  >
                    Jump to bar {t.bar}
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Instrument tabs + persistent section/elapsed time */}
      <div className="flex flex-col gap-3 border-y border-line py-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="Instrument part" className="flex flex-wrap gap-2">
          {instruments.map((i) => {
            const on = i === selected;
            const partCount = inRange.filter((t) => looks.get(t.userId)?.instrument === i).length;
            return (
              <button
                key={i}
                role="tab"
                aria-selected={on}
                onClick={() => setTab(i)}
                className={cn(
                  'flex min-h-[44px] items-center gap-2 rounded-lg border px-3.5 text-[13.5px] font-bold transition-colors whitespace-nowrap',
                  on ? 'border-brand bg-brand-50 text-brand-700' : 'border-line bg-card text-ink hover:bg-page',
                )}
              >
                <MemberShape instrument={i} size={15} />
                <span>{INSTRUMENTS[i].label}</span>
                {partCount > 0 && <span className="font-mono text-[12px] text-muted">({partCount})</span>}
              </button>
            );
          })}
        </div>

        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] tabular-nums"
          aria-live="polite"
          aria-label="Current playback section and elapsed time"
        >
          <span className="font-bold text-ink">
            {liveSection ? `${liveSection.name}` : 'Full song'}
          </span>
          <span aria-hidden className="text-subtle">·</span>
          <span className="font-mono font-medium text-ink-2">
            {formatTime(seconds)} / {formatTime(durationSec || song.durationSec)}
          </span>
          <span aria-hidden className="text-subtle">·</span>
          <span className="font-mono font-bold text-brand-700">
            Bar {bar}.{beat}
          </span>
          {selectedBar !== undefined && (
            <>
              <span aria-hidden className="text-subtle">·</span>
              <span className="font-mono text-[13px] text-muted">Selected bar {selectedBar}</span>
            </>
          )}
        </div>
      </div>

      <div role="tabpanel" aria-label={`${INSTRUMENTS[selected ?? 'OTHER'].label} part`}>
        {(instruments.length ? instruments : [undefined]).map((instrument) => {
          const track = song.tracks.find((t) => t.instrument === instrument);
          return (
            <PartSheetCard
              key={`${instrument ?? 'none'}-${track?.id ?? 'no-part'}`}
              active={selected === instrument}
              song={song}
              track={track}
              startBar={range.start}
              endBar={range.end}
              currentBar={bar >= range.start && bar <= range.end ? bar : undefined}
              selectedBar={selectedBar}
              playbackPositionQ={positionQ}
              onBarSelect={setSelectedBar}
              markers={markers}
              loop={loop.active || loop.soloActive ? { startBar: range.start, endBar: range.end } : null}
            />
          );
        })}
        <ul className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-2" aria-label="Band member marker legend">
          {legend.map((m) => (
            <li key={m.id} className="flex items-center gap-2 text-[12.5px] font-medium text-ink-2">
              <MemberShape instrument={m.instrument} alt={looks.get(m.userId)?.alt} size={14} />
              {m.user.displayName} · {INSTRUMENTS[m.instrument].label}
            </li>
          ))}
        </ul>
      </div>

      <LoopQueuePanel songId={song.id} barCount={song.barCount} defaultRange={range} />
    </div>
  );
}
