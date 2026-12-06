import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Flag, Lock, Pencil, Share2, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { MemberShape } from '@/components/music/MemberShape';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { difficultyLabel } from '@/lib/members';
import { sectionAt } from '@/lib/music';
import type { Instrument, Section, Trace } from '@/lib/types';
import { useTraceMutations } from '@/hooks/queries';
import { errorMessage } from '@/lib/api';
import { engine } from '@/audio/engine';
import { TraceEditor } from './TraceEditor';

export function MyTraces({
  songId,
  bandId,
  traces,
  loading,
  error,
  onRetry,
  sections,
  barCount,
  beatsPerBar,
  instrument,
  alt,
}: {
  songId: string;
  bandId: string;
  traces: Trace[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  sections: Section[];
  barCount: number;
  beatsPerBar: number;
  instrument: Instrument;
  alt?: boolean;
}) {
  const m = useTraceMutations(songId, bandId);
  const [editing, setEditing] = useState<string | null>(null);
  const privateCount = traces.filter((t) => !t.isShared).length;

  const newestFirst = useMemo(() => [...traces].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [traces]);

  return (
    <section className="card" aria-labelledby="my-traces">
      <div className="flex flex-wrap items-baseline justify-between gap-3 px-5 pb-3 pt-5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id="my-traces" className="text-[18px] font-bold tracking-[-0.015em] text-ink">
            My notes
          </h2>
          <span className="text-[13px] font-medium text-muted tabular-nums">
            {traces.length} {traces.length === 1 ? 'note' : 'notes'}
            {traces.length > 0 && ` · ${traces.length - privateCount} shared`}
          </span>
        </div>
        {privateCount > 0 && (
          <Button
            size="lg"
            variant="outline"
            disabled={m.shareAll.isPending}
            onClick={() =>
              m.shareAll.mutate(true, {
                onSuccess: (r) => toast.success(`Shared ${r.updated} ${r.updated === 1 ? 'note' : 'notes'} with the band`),
                onError: (e) => toast.error(errorMessage(e)),
              })
            }
          >
            <Share2 size={14} aria-hidden /> Share all ({privateCount})
          </Button>
        )}
      </div>
      <div className="px-5 pb-5">
        {loading ? (
          <div role="status" className="space-y-2.5 border-t border-line pt-3">
            <span className="sr-only">Loading your notes…</span>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={onRetry} className="border-0 shadow-none" />
        ) : traces.length === 0 ? (
          <div className="border-t border-line">
            <EmptyState
              icon={<Flag size={18} aria-hidden />}
              title="No notes yet"
              body="Tap Mark this bar while you play. Everything stays private until you choose to share."
            />
          </div>
        ) : (
          <ul className="divide-y divide-line-soft border-t border-line">
            {newestFirst.map((t) => {
              const section = sectionAt(sections, t.bar);
              const diff = difficultyLabel(t.difficulty);
              return (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0 flex-1 basis-[240px]">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px]">
                      <button
                        type="button"
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-md px-1.5 text-left font-bold text-ink hover:bg-brand-50 hover:text-brand-700"
                        onClick={() => engine.seekToTrace(t.bar, t.beat)}
                        aria-label={`Jump to ${section?.name ?? ''} bar ${t.bar}, beat ${t.beat}`}
                      >
                        <MemberShape instrument={instrument} alt={alt} size={15} />
                        <span className="tabular-nums">
                          {section?.name ? `${section.name} · ` : ''}Bar {t.bar}, beat {t.beat}
                        </span>
                      </button>
                      <span aria-hidden className="text-subtle">·</span>
                      <span className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-2">
                        {t.isShared ? <Users size={13} className="text-brand-700" aria-hidden /> : <Lock size={13} className="text-muted" aria-hidden />}
                        {t.isShared ? 'Shared' : 'Private'}
                      </span>
                      {diff && (
                        <>
                          <span aria-hidden className="text-subtle">·</span>
                          <span className="text-[13px] font-medium text-muted">{diff}</span>
                        </>
                      )}
                    </div>
                    <p className="mt-1 pl-1.5 break-words text-[15px] text-ink">
                      {t.note || <span className="text-muted">Marked bar (no note written)</span>}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {t.isShared && (
                      <Link
                        to={`/songs/${songId}/rehearsal/${t.bar}-${t.bar}`}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-3 text-[13px] font-bold text-brand-700 hover:bg-brand-50"
                      >
                        Rehearse <ArrowRight size={14} aria-hidden />
                      </Link>
                    )}
                    <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-line bg-page px-3 text-[13px] font-semibold text-ink-2 hover:bg-white">
                      <span>{t.isShared ? 'Shared' : 'Share'}</span>
                      <Switch
                        checked={t.isShared}
                        aria-label={`Share bar ${t.bar} beat ${t.beat} with the band`}
                        onCheckedChange={(isShared) =>
                          m.update.mutate({ id: t.id, isShared }, { onError: (e) => toast.error(errorMessage(e)) })
                        }
                      />
                    </label>
                    <Popover open={editing === t.id} onOpenChange={(o) => setEditing(o ? t.id : null)}>
                      <PopoverTrigger asChild>
                        <Button size="lg" variant="outline" aria-label={`Edit trace at bar ${t.bar}, beat ${t.beat}`}>
                          <Pencil size={14} aria-hidden />
                          {!t.note && <span>Add note</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[min(340px,calc(100vw-2rem))]">
                        <TraceEditor
                          barCount={barCount}
                          beatsPerBar={beatsPerBar}
                          trace={t}
                          heading="Edit note"
                          skipLabel="Cancel"
                          saving={m.update.isPending}
                          onSkip={() => setEditing(null)}
                          onSave={(patch) =>
                            m.update.mutate(
                              { id: t.id, ...patch },
                              { onSuccess: () => setEditing(null), onError: (e) => toast.error(errorMessage(e)) },
                            )
                          }
                        />
                      </PopoverContent>
                    </Popover>
                    <Button
                      size="lg"
                      variant="ghost"
                      className="min-w-[44px] px-2 text-muted hover:text-danger"
                      aria-label={`Delete trace at bar ${t.bar}, beat ${t.beat}`}
                      onClick={() =>
                        m.remove.mutate(t.id, {
                          onSuccess: () =>
                            toast(`Deleted trace at bar ${t.bar}`, {
                              action: {
                                label: 'Undo',
                                onClick: () =>
                                  m.create.mutate({
                                    bar: t.bar,
                                    beat: t.beat,
                                    difficulty: t.difficulty,
                                    note: t.note,
                                    isShared: t.isShared,
                                  }),
                              },
                            }),
                          onError: (e) => toast.error(errorMessage(e)),
                        })
                      }
                    >
                      <Trash2 size={15} aria-hidden />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
