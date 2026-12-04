import { Link } from 'react-router-dom';
import { ListPlus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useAppState } from '@/lib/appState';
import { usePresencePage } from '@/lib/socket';
import { useClusters, useQueueMutations, useSong, useTraces } from '@/hooks/queries';
import { ErrorState, EmptyState, LoadingCard, Skeleton } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { HeatStrip } from '@/features/rehearsal/HeatStrip';
import { Swimlanes } from '@/features/rehearsal/Swimlanes';
import { LoopQueuePanel } from '@/features/rehearsal/LoopQueuePanel';
import { errorMessage } from '@/lib/api';
import { pad2 } from '@/lib/utils';
import { sectionAt } from '@/lib/music';
import type { Cluster } from '@/lib/types';

const describe = (c: Cluster, bandSize: number) =>
  `Bars ${c.startBar}–${c.endBar} · ${c.memberCount === bandSize ? `${c.memberCount} of ${bandSize}` : c.memberCount} ${c.memberCount === 1 ? 'member' : 'members'} marked this ${c.kind}`;

export function RehearsalPage() {
  const { currentSongId, band } = useAppState();
  const songQ = useSong(currentSongId);
  const sharedQ = useTraces(currentSongId, 'shared');
  const clustersQ = useClusters(currentSongId);
  const queue = useQueueMutations(currentSongId ?? '');
  usePresencePage('rehearsal', currentSongId);

  if (songQ.isLoading) return <LoadingCard label="Loading rehearsal" />;
  if (songQ.error || !songQ.data || !band) return <ErrorState error={songQ.error} onRetry={() => songQ.refetch()} />;
  const song = songQ.data;
  const traces = sharedQ.data ?? [];
  const clusters = clustersQ.data ?? [];
  const top = clusters[0];
  const bandSize = band.members.length;
  const detailPath = (c: Cluster) => `/songs/${song.id}/rehearsal/${c.startBar}-${c.endBar}`;
  const addToQueue = (c: Cluster) =>
    queue.add.mutate(
      { startBar: c.startBar, endBar: c.endBar, tempoPercent: 80, repetitions: 4, label: c.name },
      { onSuccess: () => toast.success(`Queued ${c.name}`), onError: (e) => toast.error(errorMessage(e)) },
    );

  return (
    <div className="flex flex-col gap-[23px]">
      <div>
        <p className="eyebrow">Band view · {song.title}</p>
        <h1 className="page-title mt-[5px]">Rehearsal</h1>
        <p className="mt-[8px] text-[12.5px] text-muted">Read the traces your bandmates shared, then loop a passage together.</p>
      </div>

      <section className="card px-5 pb-5 pt-5" aria-label="Combined timeline">
        {clustersQ.isLoading ? (
          <Skeleton className="h-[52px] w-full rounded-[10px]" />
        ) : clustersQ.error ? (
          <ErrorState error={clustersQ.error} onRetry={() => clustersQ.refetch()} className="border-0 shadow-none" />
        ) : top ? (
          <div className="flex items-center gap-[12px] rounded-[10px] bg-brand-50 px-4 py-[11px]">
            <span aria-hidden className="flex h-[30px] w-[30px] items-center justify-center rounded-[7px] bg-brand text-white">
              <Users size={13} />
            </span>
            <div className="flex-1">
              <p className="text-[13px] font-bold">
                {top.memberCount} of {bandSize} members struggled here
              </p>
              <p className="text-[10px] text-muted">
                {top.name} · bars {top.startBar}–{top.endBar}
              </p>
            </div>
            <Link to={detailPath(top)} className="rounded text-[11px] font-bold text-brand hover:underline">
              Rehearse these bars →
            </Link>
          </div>
        ) : (
          <div className="rounded-[10px] bg-page px-4 py-3 text-[12px] text-muted">{traces.length ? 'Select a shared mark below to rehearse it. A trouble spot appears when more than one musician marks nearby bars.' : 'No shared traces yet. Share a mark from Practice to see it here.'}</div>
        )}

        <div className="mt-[19px] flex justify-between">
          <span className="eyebrow text-[9px]">More shared difficulty</span>
          <span className="eyebrow text-[9px]">Heat across the song</span>
        </div>
        <div className="mt-[7px]">
          <HeatStrip traces={traces} barCount={song.barCount} bandSize={bandSize} />
        </div>

        <div className="mt-[14px]">
          {sharedQ.error ? (
            <ErrorState error={sharedQ.error} onRetry={() => sharedQ.refetch()} className="border-0 shadow-none" />
          ) : (
            <Swimlanes songId={song.id} members={band.members} traces={traces} sections={song.sections} barCount={song.barCount} timeSignature={song.timeSignature} />
          )}
        </div>
        {traces.length > 0 && (
          <details className="mt-3 border-t border-line pt-3">
            <summary className="cursor-pointer text-sm font-semibold">Read shared traces ({traces.length})</summary>
            <ul className="mt-2 max-h-64 divide-y divide-line-soft overflow-auto">
              {[...traces].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(t => {
                const section = sectionAt(song.sections, t.bar);
                return (
                  <li key={t.id}>
                    <Link to={`/songs/${song.id}/rehearsal/${t.bar}-${t.bar}`} className="block rounded-md px-1 py-2 hover:bg-brand-50">
                      <span className="text-xs font-semibold text-brand-700">{t.user.displayName} · {section && section.name + ' · '}Bar {t.bar}, beat {t.beat}</span>
                      <span className="mt-0.5 block break-words text-sm">{t.note || 'Marked for rehearsal'}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </details>
        )}
      </section>

      <section className="card" aria-labelledby="trouble-spots">
        <div className="px-5 pb-[12px] pt-[20px]">
          <p className="eyebrow text-[9.5px]">Ranked by shared marks</p>
          <h2 id="trouble-spots" className="mt-[3px] text-[18px] font-extrabold tracking-[-0.02em]">
            Top trouble spots
          </h2>
        </div>
        <div className="px-5 pb-[10px]">
          {clustersQ.isLoading ? (
            <div className="space-y-2 border-t border-line py-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : clusters.length === 0 ? (
            <div className="border-t border-line">
              <EmptyState title="No trouble spots yet" body="Trouble spots are computed from shared traces in overlapping 4-bar windows, ranked by how many members marked them." />
            </div>
          ) : (
            <ol className="border-t border-line">
              {clusters.map((c, i) => (
                <li key={`${c.startBar}-${c.endBar}`} className="flex min-h-[58px] items-center gap-4 border-b border-line-soft py-2 last:border-0">
                  <span className="w-[26px] pl-1 text-[11px] font-semibold tabular-nums text-muted">{pad2(i + 1)}</span>
                  <div className="flex-1">
                    <p className="text-[12px] font-bold">{c.name}</p>
                    <p className="text-[10px] text-muted">{describe(c, bandSize)}</p>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => addToQueue(c)} aria-label={`Add ${c.name} to the loop queue`}>
                    <ListPlus size={13} aria-hidden /> Add to queue
                  </Button>
                  <Link to={detailPath(c)} className="w-[56px] rounded text-right text-[10.5px] font-bold text-brand hover:underline" aria-label={`Open ${c.name}, bars ${c.startBar} to ${c.endBar}`}>
                    Open →
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <LoopQueuePanel songId={song.id} barCount={song.barCount} defaultRange={top ? { start: top.startBar, end: top.endBar } : undefined} />
    </div>
  );
}
