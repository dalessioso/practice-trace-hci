import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ListPlus, Repeat, RotateCw, Square, Users, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { useAppState } from '@/lib/appState';
import { usePresencePage, useSocket } from '@/lib/socket';
import { useClusters, useQueueMutations, useSong, useTraces } from '@/hooks/queries';
import { ErrorState, EmptyState, LoadingCard, Skeleton } from '@/components/ui/states';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button, buttonVariants } from '@/components/ui/button';
import { MemberShape } from '@/components/music/MemberShape';
import { HeatStrip } from '@/features/rehearsal/HeatStrip';
import { Swimlanes } from '@/features/rehearsal/Swimlanes';
import { LoopQueuePanel } from '@/features/rehearsal/LoopQueuePanel';
import { errorMessage } from '@/lib/api';
import { INSTRUMENTS, memberLooks } from '@/lib/members';
import { sectionAt } from '@/lib/music';
import { cn, formatTime, pad2 } from '@/lib/utils';
import type { Cluster, Difficulty, Instrument, Trace } from '@/lib/types';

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

const describe = (c: Cluster, bandSize: number) =>
  `Bars ${c.startBar}–${c.endBar} · ${c.memberCount === bandSize ? `${c.memberCount} of ${bandSize}` : c.memberCount} ${
    c.memberCount === 1 ? 'member' : 'members'
  } marked this ${c.kind}`;

export function RehearsalPage() {
  const { currentSongId, songs, setCurrentSong, band, user } = useAppState();
  const navigate = useNavigate();
  const { syncState, syncError, reconnect } = useSocket();
  const songQ = useSong(currentSongId);
  const sharedQ = useTraces(currentSongId, 'shared');
  const clustersQ = useClusters(currentSongId);
  const queue = useQueueMutations(currentSongId ?? '');
  const bar = useEngine((s) => s.bar);
  const beat = useEngine((s) => s.beat);
  const seconds = useEngine((s) => s.seconds);
  const loop = useEngine((s) => s.loop);
  const playing = useEngine((s) => s.playing || s.countingIn);
  const [sectionFilter, setSectionFilter] = useState<number | null>(null);
  const [showAllNotes, setShowAllNotes] = useState(false);

  usePresencePage('rehearsal', currentSongId);

  const song = songQ.data;
  const traces = useMemo(() => sharedQ.data ?? [], [sharedQ.data]);
  const sortedTraces = useMemo(
    () => [...traces].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [traces],
  );

  const filteredTraces = useMemo(() => {
    if (!song || sectionFilter === null) return sortedTraces;
    const sec = song.sections.find((s) => s.startBar === sectionFilter);
    if (!sec) return sortedTraces;
    return sortedTraces.filter((t) => t.bar >= sec.startBar && t.bar <= sec.endBar);
  }, [song, sortedTraces, sectionFilter]);

  if (songQ.isLoading) return <LoadingCard label="Loading rehearsal" />;
  if (songQ.error || !songQ.data || !band || !song) return <ErrorState error={songQ.error} onRetry={() => songQ.refetch()} />;

  const clusters = clustersQ.data ?? [];
  const top = clusters[0];
  const latestTrace = sortedTraces[0];
  const bandSize = band.members.length;
  const looks = memberLooks(band.members);
  const currentSection = sectionAt(song.sections, bar);
  const isBandLoop = !!loop?.band && playing;

  const detailPath = (c: Cluster) => `/songs/${song.id}/rehearsal/${c.startBar}-${c.endBar}`;
  const addToQueue = (c: Cluster) =>
    queue.add.mutate(
      { startBar: c.startBar, endBar: c.endBar, tempoPercent: 80, repetitions: 4, label: c.name },
      { onSuccess: () => toast.success(`Queued ${c.name}`), onError: (e) => toast.error(errorMessage(e)) },
    );

  const visibleTraces = showAllNotes ? filteredTraces : filteredTraces.slice(0, 8);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">{song.title} · Rehearsal</h1>
          <p className="mt-1 text-[13.5px] text-muted tabular-nums">
            {currentSection ? `${currentSection.name} · ` : ''}Bar {bar}.{beat} · {formatTime(seconds)} / {formatTime(song.durationSec)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {songs.length > 1 && (
            <div className="md:hidden">
              <Select
                value={song.id}
                onValueChange={(id) => {
                  setCurrentSong(id);
                  navigate(`/songs/${id}/rehearsal`);
                }}
              >
                <SelectTrigger aria-label="Switch song" className="min-h-[44px] w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {songs.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {isBandLoop && (
            <Button size="lg" variant="danger" onClick={() => engine.stopLoop()}>
              <Square size={14} aria-hidden /> Stop band loop
            </Button>
          )}
        </div>
      </div>

      {/* Honest Connection State Recovery */}
      {syncState === 'offline' && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-card px-4 py-3 text-[13.5px]"
        >
          <div className="flex items-center gap-2.5 text-ink-2">
            <WifiOff size={16} className="shrink-0 text-danger" aria-hidden />
            <span>
              {syncError ?? 'Live band sync is offline.'} Shared notes still load, and you can retry connecting to sync band loops.
            </span>
          </div>
          <Button size="lg" variant="outline" onClick={reconnect}>
            <RotateCw size={14} aria-hidden /> Retry sync
          </Button>
        </div>
      )}

      {/* Priority Spotlight */}
      {clustersQ.isLoading ? (
        <Skeleton className="h-[64px] w-full rounded-[10px]" />
      ) : clustersQ.error ? (
        <ErrorState error={clustersQ.error} onRetry={() => clustersQ.refetch()} />
      ) : top ? (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-brand-200 bg-brand-50/55 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-3">
            <Users size={18} className="shrink-0 text-brand-700" aria-hidden />
            <div>
              <p className="text-[15px] font-bold text-ink">
                {top.name} · Bars {top.startBar}–{top.endBar}
              </p>
              <p className="text-[13px] text-ink-2">
                {top.memberCount} of {bandSize} musicians marked this {top.kind}
              </p>
            </div>
          </div>
          <Link to={detailPath(top)} className={buttonVariants({ variant: 'primary', size: 'lg' })}>
            Open bars {top.startBar}–{top.endBar} <ArrowRight size={15} aria-hidden />
          </Link>
        </div>
      ) : latestTrace ? (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-brand-200 bg-brand-50/55 px-4 py-3.5 sm:px-5">
          <div>
            <p className="text-[15px] font-bold text-ink">
              {latestTrace.user.displayName} marked Bar {latestTrace.bar}
            </p>
            <p className="text-[13.5px] text-ink-2">{plainCue(latestTrace)}</p>
          </div>
          <Link
            to={`/songs/${song.id}/rehearsal/${latestTrace.bar}-${latestTrace.bar}`}
            className={buttonVariants({ variant: 'primary', size: 'lg' })}
          >
            Open bar {latestTrace.bar} <ArrowRight size={15} aria-hidden />
          </Link>
        </div>
      ) : null}

      {/* Main Split: Density Timeline + Swimlanes alongside Readable Shared Notes */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.95fr)] xl:items-start">
        <section className="card px-4 pb-5 pt-5 sm:px-5" aria-label="Density timeline and musician lanes">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[17px] font-bold text-ink">Band timeline</h2>
            <span className="text-[12.5px] text-muted">Tap a shape to open that bar</span>
          </div>
          <div className="mt-3">
            <HeatStrip traces={traces} barCount={song.barCount} bandSize={bandSize} />
          </div>
          <div className="mt-4">
            {sharedQ.error ? (
              <ErrorState error={sharedQ.error} onRetry={() => sharedQ.refetch()} className="border-0 shadow-none" />
            ) : (
              <Swimlanes
                songId={song.id}
                members={band.members}
                traces={traces}
                sections={song.sections}
                barCount={song.barCount}
                timeSignature={song.timeSignature}
              />
            )}
          </div>
        </section>

        <section className="card px-4 pb-5 pt-5 sm:px-5" aria-labelledby="band-shared-notes">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="band-shared-notes" className="text-[17px] font-bold text-ink">
              Shared notes ({filteredTraces.length})
            </h2>
          </div>

          {song.sections.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter shared notes by section">
              <button
                type="button"
                aria-pressed={sectionFilter === null}
                onClick={() => setSectionFilter(null)}
                className={cn(
                  'min-h-[40px] rounded-md border px-3 text-[13px] font-semibold transition-colors',
                  sectionFilter === null
                    ? 'border-brand bg-brand-50 text-brand-700'
                    : 'border-line bg-white text-ink-2 hover:bg-page',
                )}
              >
                All
              </button>
              {song.sections.map((sec) => {
                const count = sortedTraces.filter((t) => t.bar >= sec.startBar && t.bar <= sec.endBar).length;
                if (!count) return null;
                const active = sectionFilter === sec.startBar;
                return (
                  <button
                    key={`${sec.name}-${sec.startBar}`}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSectionFilter(sec.startBar)}
                    className={cn(
                      'min-h-[40px] rounded-md border px-3 text-[13px] font-semibold transition-colors',
                      active
                        ? 'border-brand bg-brand-50 text-brand-700'
                        : 'border-line bg-white text-ink-2 hover:bg-page',
                    )}
                  >
                    {sec.name} ({count})
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-3 border-t border-line">
            {sharedQ.isLoading ? (
              <div role="status" className="space-y-3 pt-3">
                <span className="sr-only">Loading shared notes…</span>
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : filteredTraces.length === 0 ? (
              <EmptyState
                title="No shared notes yet"
                body="When a bandmate shares a bar from Practice, it appears here with its section, bar, and cue."
              />
            ) : (
              <>
                <ul className="divide-y divide-line-soft">
                  {visibleTraces.map((t) => {
                    const sec = sectionAt(song.sections, t.bar);
                    const look = looks.get(t.userId);
                    const instrument = (look?.instrument ?? 'OTHER') as Instrument;
                    const isMine = t.userId === user?.id;
                    return (
                      <li key={t.id} className="flex flex-wrap items-start justify-between gap-3 py-3.5">
                        <div className="flex min-w-[200px] flex-1 items-start gap-2.5">
                          <span className="mt-1 shrink-0">
                            <MemberShape instrument={instrument} alt={look?.alt} variant="solid" size={16} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] text-ink-2">
                              <span className="font-bold text-ink">
                                {t.user.displayName}
                                {isMine ? ' (You)' : ''}
                              </span>
                              {' · '}
                              <span>{INSTRUMENTS[instrument].label}</span>
                              {' · '}
                              <span className="font-mono font-semibold text-ink tabular-nums">
                                {sec ? `${sec.name} · ` : ''}Bar {t.bar}.{t.beat}
                              </span>
                            </p>
                            <p className="mt-1 break-words text-[15px] font-medium leading-snug text-ink">
                              {plainCue(t)}
                            </p>
                          </div>
                        </div>
                        <Link
                          to={`/songs/${song.id}/rehearsal/${t.bar}-${t.bar}`}
                          onClick={() => engine.seekToTrace(t.bar, t.beat)}
                          className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'shrink-0')}
                        >
                          <Repeat size={14} aria-hidden /> Bar {t.bar}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                {filteredTraces.length > 8 && (
                  <div className="border-t border-line-soft pt-3">
                    <Button size="lg" variant="outline" onClick={() => setShowAllNotes((v) => !v)}>
                      {showAllNotes ? 'Show fewer' : `Show all ${filteredTraces.length} notes`}
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      {/* Trouble Spots */}
      <section className="card" aria-labelledby="trouble-spots">
        <div className="px-5 pb-3 pt-5">
          <h2 id="trouble-spots" className="text-[17px] font-bold text-ink">
            Trouble spots
          </h2>
        </div>
        <div className="px-5 pb-3">
          {clustersQ.isLoading ? (
            <div className="space-y-2 border-t border-line py-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : clusters.length === 0 ? (
            <div className="border-t border-line">
              <EmptyState
                title="No trouble spots yet"
                body="Trouble spots appear when more than one musician marks nearby bars."
              />
            </div>
          ) : (
            <ol className="border-t border-line">
              {clusters.map((c, i) => (
                <li
                  key={`${c.startBar}-${c.endBar}`}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft py-3.5 last:border-0"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <span className="w-[28px] shrink-0 font-mono text-[13px] font-bold tabular-nums text-muted">
                      {pad2(i + 1)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-bold text-ink">{c.name}</p>
                      <p className="mt-0.5 text-[13px] text-muted">{describe(c, bandSize)}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="lg"
                      variant="ghost"
                      onClick={() => addToQueue(c)}
                      aria-label={`Add ${c.name} to the loop queue`}
                    >
                      <ListPlus size={15} aria-hidden /> Queue
                    </Button>
                    <Link
                      to={detailPath(c)}
                      className={buttonVariants({ variant: 'outline', size: 'lg' })}
                      aria-label={`Open ${c.name}, bars ${c.startBar} to ${c.endBar}`}
                    >
                      Open bars {c.startBar}–{c.endBar} →
                    </Link>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <LoopQueuePanel
        songId={song.id}
        barCount={song.barCount}
        defaultRange={top ? { start: top.startBar, end: top.endBar } : undefined}
      />
    </div>
  );
}
