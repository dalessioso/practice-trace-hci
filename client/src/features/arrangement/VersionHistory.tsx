import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { History, Eye, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { useVersion, useVersions, qk } from '@/hooks/queries';
import { api, errorMessage } from '@/lib/api';
import { relativeTime } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/confirm';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { SectionRow } from '@/components/music/SectionRow';
import { MemberShape } from '@/components/music/MemberShape';
import { INSTRUMENTS } from '@/lib/members';
import type { Song, VersionSummary } from '@/lib/types';

function Preview({ song, versionId, onClose, onRestore }: { song: Song; versionId: string; onClose: () => void; onRestore: () => void }) {
  const v = useVersion(song.id, versionId);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent wide>
        <DialogHeader eyebrow="Version preview" title={v.data?.label ?? 'Loading…'} description={v.data ? `Saved by ${v.data.author.displayName} · ${new Date(v.data.createdAt).toLocaleString()}` : undefined} />
        {v.isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : v.error ? (
          <ErrorState error={v.error} onRetry={() => v.refetch()} className="border-0 shadow-none" />
        ) : (
          v.data && (
            <div className="flex flex-col gap-5">
              <div>
                <p className="eyebrow mb-2">Sections</p>
                <SectionRow sections={v.data.snapshot.sections} barCount={song.barCount} />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <p className="eyebrow mb-2">Tracks</p>
                  <ul className="space-y-1.5">
                    {v.data.snapshot.tracks.map((t) => (
                      <li key={t.id} className="flex items-center gap-2 text-[12px]">
                        <MemberShape instrument={t.instrument} size={12} />
                        <span className="font-semibold">{t.name}</span>
                        <span className="text-muted">· {INSTRUMENTS[t.instrument].label}</span>
                        {t.notes && <span className="ml-auto text-[10px] text-muted">{t.notes.length} notes</span>}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="eyebrow mb-2">Cues</p>
                  {v.data.snapshot.cues.length ? (
                    <ul className="space-y-1.5">
                      {v.data.snapshot.cues.map((c) => (
                        <li key={c.id} className="text-[12px]">
                          <span className="font-semibold">Bar {c.bar}</span> · {c.text}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[12px] text-muted">No cues</p>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={onClose}>
                  Close
                </Button>
                <Button variant="primary" onClick={onRestore}>
                  <RotateCcw size={13} aria-hidden /> Restore this version
                </Button>
              </div>
            </div>
          )
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Arrangement snapshots with preview and restore. Restores are themselves recorded as versions. */
export function VersionHistory({ song, dirty }: { song: Song; dirty: boolean }) {
  const q = useVersions(song.id);
  const qc = useQueryClient();
  const [preview, setPreview] = useState<string | null>(null);
  const [restoring, setRestoring] = useState<VersionSummary | null>(null);
  const restore = useMutation({
    mutationFn: (id: string) => api(`/songs/${song.id}/versions/${id}/restore`, { method: 'POST' }),
    onSuccess: async () => {
      await Promise.all([qc.invalidateQueries({ queryKey: qk.song(song.id) }), qc.invalidateQueries({ queryKey: qk.versions(song.id) })]);
      toast.success('Version restored');
      setRestoring(null);
      setPreview(null);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <section className="card" aria-labelledby="history">
      <div className="px-5 pb-3 pt-5">
        <p className="eyebrow text-[9.5px]">Every save is a snapshot</p>
        <h2 id="history" className="mt-[3px] text-[18px] font-extrabold tracking-[-0.02em]">
          Version history
        </h2>
      </div>
      <div className="border-t border-line px-5 pb-4">
        {q.isLoading ? (
          <div className="space-y-2 pt-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} className="border-0 shadow-none" />
        ) : !q.data?.length ? (
          <EmptyState icon={<History size={17} aria-hidden />} title="No versions yet" body="Save the arrangement to create the first snapshot." />
        ) : (
          <ol className="relative">
            {q.data.map((v, i) => (
              <li key={v.id} className="flex items-start gap-3 border-b border-line-soft py-3 last:border-0">
                <span aria-hidden className={`mt-1 h-2 w-2 shrink-0 rounded-full ${i === 0 ? 'bg-brand' : 'bg-line'}`} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-bold">
                    {v.label}
                    {i === 0 && <span className="ml-1.5 rounded bg-brand-50 px-1.5 py-0.5 text-[9px] font-bold text-brand">Latest</span>}
                  </p>
                  <p className="text-[10.5px] text-muted">
                    {v.author.displayName} · <time dateTime={v.createdAt} title={new Date(v.createdAt).toLocaleString()}>{relativeTime(v.createdAt)}</time>
                  </p>
                </div>
                <Button size="icon" variant="ghost" aria-label={`Preview ${v.label}`} onClick={() => setPreview(v.id)}>
                  <Eye size={14} aria-hidden />
                </Button>
                <Button size="icon" variant="ghost" aria-label={`Restore ${v.label}`} onClick={() => setRestoring(v)}>
                  <RotateCcw size={14} aria-hidden />
                </Button>
              </li>
            ))}
          </ol>
        )}
      </div>
      {preview && (
        <Preview
          song={song}
          versionId={preview}
          onClose={() => setPreview(null)}
          onRestore={() => {
            const v = q.data?.find((x) => x.id === preview);
            if (v) setRestoring(v);
          }}
        />
      )}
      <ConfirmDialog
        open={!!restoring}
        onOpenChange={(o) => !o && setRestoring(null)}
        title={`Restore “${restoring?.label}”?`}
        description={`Sections, cues, track names, instruments and notes go back to this version for the whole band. The current arrangement stays in history.${dirty ? ' Your unsaved edits will be discarded.' : ''}`}
        confirmLabel="Restore"
        busy={restore.isPending}
        onConfirm={() => restoring && restore.mutate(restoring.id)}
      />
    </section>
  );
}
