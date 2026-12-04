import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Trash2, Share2 } from 'lucide-react';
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
import { Flag } from 'lucide-react';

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
      <div className="flex flex-wrap items-end justify-between gap-3 px-5 pb-[11px] pt-[20px]">
        <div>
          <h2 id="my-traces" className="mt-[3px] text-[18px] font-extrabold tracking-[-0.02em]">
            My traces
          </h2>
        </div>
        <div className="flex items-center gap-3">
          {privateCount > 0 && (
            <Button
              size="sm"
              variant="soft"
              disabled={m.shareAll.isPending}
              onClick={() =>
                m.shareAll.mutate(true, {
                  onSuccess: (r) => toast.success(`Shared ${r.updated} ${r.updated === 1 ? 'trace' : 'traces'} with the band`),
                  onError: (e) => toast.error(errorMessage(e)),
                })
              }
            >
              <Share2 size={12} aria-hidden /> Share all
            </Button>
          )}
          <span className="text-[10px] text-muted">
            {traces.length} {traces.length === 1 ? 'mark' : 'marks'}
            {traces.length > 0 && ` · ${traces.length - privateCount} shared`}
          </span>
        </div>
      </div>
      <div className="px-5 pb-[18px]">
        {loading ? (
          <div role="status" className="space-y-2 border-t border-line pt-3">
            <span className="sr-only">Loading your traces…</span>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={onRetry} className="border-0 shadow-none" />
        ) : traces.length === 0 ? (
          <div className="border-t border-line">
            <EmptyState icon={<Flag size={17} aria-hidden />} title="No traces yet" body="Mark a bar above. Your newest note will appear here, ready to share with the band." />
          </div>
        ) : (
          <ul className="border-t border-line">
            {newestFirst.map((t) => {
              const section = sectionAt(sections, t.bar);
              const diff = difficultyLabel(t.difficulty);
              return (
                <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line-soft py-3 last:border-0">
                  <div className="min-w-0 grow basis-[220px]">
                    <button className="inline-flex items-center gap-2 rounded text-left text-xs font-bold hover:text-brand" onClick={() => engine.seekToTrace(t.bar, t.beat)} aria-label={`Go to bar ${t.bar}, beat ${t.beat}`}>
                      <MemberShape instrument={instrument} alt={alt} size={13} />
                      {section?.name && section.name + ' · '}Bar {t.bar}, beat {t.beat}
                    </button>
                    {t.note && <p className="mt-1 break-words text-[13px] text-ink">{t.note}</p>}
                    {diff && <span className="chip mt-1 bg-brand-50 text-brand-700">{diff}</span>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {t.isShared && <Link to={`/songs/${songId}/rehearsal/${t.bar}-${t.bar}`} className="rounded px-1 text-xs font-semibold text-brand hover:underline">View in rehearsal</Link>}
                    <label className="flex items-center gap-2 text-xs font-semibold text-ink-2">
                      <span>{t.isShared ? 'Shared' : 'Share with band'}</span>
                      <Switch
                        checked={t.isShared}
                        aria-label={`Share bar ${t.bar} beat ${t.beat} with the band`}
                        onCheckedChange={(isShared) => m.update.mutate({ id: t.id, isShared }, { onError: (e) => toast.error(errorMessage(e)) })}
                      />
                    </label>
                    <Popover open={editing === t.id} onOpenChange={(o) => setEditing(o ? t.id : null)}>
                      <PopoverTrigger asChild>
                        <Button size={t.note ? "icon" : "sm"} variant="ghost" aria-label={`Edit trace at bar ${t.bar}, beat ${t.beat}`}>
                          <Pencil size={13} aria-hidden />{!t.note && 'Add note'}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent>
                        <TraceEditor
                          barCount={barCount}
                          beatsPerBar={beatsPerBar}
                          trace={t}
                          heading="Edit trace"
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
                      size="icon"
                      variant="ghost"
                      className="text-subtle hover:text-danger"
                      aria-label={`Delete trace at bar ${t.bar}, beat ${t.beat}`}
                      onClick={() =>
                        m.remove.mutate(t.id, {
                          onSuccess: () =>
                            toast(`Deleted trace at bar ${t.bar}`, {
                              action: { label: 'Undo', onClick: () => m.create.mutate({ bar: t.bar, beat: t.beat, difficulty: t.difficulty, note: t.note, isShared: t.isShared }) },
                            }),
                          onError: (e) => toast.error(errorMessage(e)),
                        })
                      }
                    >
                      <Trash2 size={14} aria-hidden />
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
