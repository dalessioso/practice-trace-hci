import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useAppState } from '@/lib/appState';
import { usePresencePage } from '@/lib/socket';
import { useSong, useTraceMutations, useTraces } from '@/hooks/queries';
import { useEngine } from '@/audio/useEngine';
import { engine } from '@/audio/engine';
import { pageFor } from '@/lib/music';
import { errorMessage } from '@/lib/api';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { ErrorState, LoadingCard } from '@/components/ui/states';
import { PracticeTakes } from '@/features/practice/PracticeTakes';
import { PracticeTimeline } from '@/features/practice/PracticeTimeline';
import { TraceEditor } from '@/features/practice/TraceEditor';
import { MyTraces } from '@/features/practice/MyTraces';
import { SettingsPopover } from '@/features/practice/SettingsPopover';
import { LoopControls } from '@/features/practice/LoopControls';
import { PartSheetCard } from '@/features/shared/PartSheetCard';
import type { Trace } from '@/lib/types';
import { memberLooks } from '@/lib/members';

/** True when a key event should be left to the focused control. */
function isTypingTarget(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false;
  return !!el.closest('button, audio, summary, a, input, textarea, select, [contenteditable="true"], [role="dialog"], [role="listbox"], [role="menu"], [data-radix-popper-content-wrapper]');
}

export function PracticePage() {
  const { currentSongId, band, membership } = useAppState();
  const songQ = useSong(currentSongId);
  const tracesQ = useTraces(currentSongId, 'mine');
  const m = useTraceMutations(currentSongId ?? '', band?.id);
  const bar = useEngine((s) => s.bar);
  const loop = useEngine((s) => s.loop);
  const [pending, setPending] = useState<Trace | null>(null);
  const [flash, setFlash] = useState(false);
  usePresencePage('practice', currentSongId);

  const song = songQ.data;
  const instrument = membership?.instrument ?? 'OTHER';
  const myAlt = band && membership ? memberLooks(band.members).get(membership.userId)?.alt : false;
  const track = useMemo(() => song?.tracks.find((t) => t.instrument === instrument) ?? song?.tracks[0], [song, instrument]);
  const traces = useMemo(() => tracesQ.data ?? [], [tracesQ.data]);

  const mark = useCallback(() => {
    if (!song) return;
    const pos = engine.getMarkPosition();
    setFlash(true);
    window.setTimeout(() => setFlash(false), 180);
    m.create.mutate(
      { bar: pos.bar, beat: pos.beat },
      {
        onSuccess: (t) => setPending(t),
        onError: (e) => toast.error(`Couldn’t drop a trace: ${errorMessage(e)}`),
      },
    );
  }, [song, m.create.mutate]); // eslint-disable-line react-hooks/exhaustive-deps

  // Space / M mark at the current bar and beat without stopping playback.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code !== 'Space' && e.key.toLowerCase() !== 'm') return;
      if (isTypingTarget(e.target)) return;
      e.preventDefault();
      mark();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mark]);

  if (songQ.isLoading) return <LoadingCard label="Loading song" />;
  if (songQ.error || !song) return <ErrorState error={songQ.error} onRetry={() => songQ.refetch()} />;

  const pageRange = pageFor(bar, song.barCount);
  const markers = traces.map((t) => ({ id: t.id, bar: t.bar, beat: t.beat, instrument, alt: myAlt, label: `You · bar ${t.bar}, beat ${t.beat}${t.isShared ? '' : ' (private)'}` }));

  return (
    <div className="flex flex-col gap-[23px]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Solo practice · {song.title}</p>
          <h1 className="page-title mt-[5px]">Play along and mark hard spots</h1>
        </div>
        <SettingsPopover
          tracks={song.tracks}
          privateCount={traces.filter((t) => !t.isShared).length}
          onResetTraces={async () => {
            await m.clearPrivate.mutateAsync(traces.filter((t) => !t.isShared).map((t) => t.id));
          }}
        />
      </div>

      <section className="card px-[24px] pb-[24px] pt-[21px]" aria-label="Song timeline and marking">
        <PracticeTimeline barCount={song.barCount} sections={song.sections} traces={traces} timeSignature={song.timeSignature} />
        <LoopControls sections={song.sections} barCount={song.barCount} />
        <div className="mt-[18px] flex flex-col items-center">
          <Popover open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
            <PopoverAnchor asChild>
              <button
                onClick={mark}
                onKeyDown={(e) => e.key === ' ' && e.preventDefault()}
                aria-keyshortcuts="Space M"
                className={`flex h-[76px] w-[210px] flex-col items-center justify-center rounded-[12px] bg-brand text-white shadow-[var(--shadow-brand)] transition-transform hover:bg-brand-600 active:scale-[0.98] ${flash ? 'scale-[0.97] bg-brand-700' : ''}`}
              >
                <span className="text-[20px] font-extrabold leading-tight tracking-[-0.01em]">Mark</span>
                <span className="text-[10px] font-medium text-white/85">Drop a Practice Trace</span>
              </button>
            </PopoverAnchor>
            <PopoverContent align="center" side="right" sideOffset={14} onOpenAutoFocus={(e) => e.preventDefault()} className="w-[290px]">
              {pending && (
                <TraceEditor
                  key={pending.id}
                  trace={pending}
                  heading="Trace dropped"
                  saving={m.update.isPending}
                  onSkip={() => setPending(null)}
                  onSave={(patch) =>
                    m.update.mutate(
                      { id: pending.id, ...patch },
                      {
                        onSuccess: () => {
                          setPending(null);
                          if (patch.isShared) toast.success('Trace shared with the band');
                        },
                        onError: (e) => toast.error(errorMessage(e)),
                      },
                    )
                  }
                />
              )}
            </PopoverContent>
          </Popover>
          <p className="mt-[10px] text-[10px] text-muted">
            Press <kbd className="kbd">Space</kbd> or <kbd className="kbd">M</kbd> · foot pedals that send a keystroke work too
          </p>
          <p className="sr-only" aria-live="polite">
            {pending ? `Trace dropped at bar ${pending.bar}, beat ${pending.beat}` : ''}
          </p>
        </div>
      </section>

      <PracticeTakes key={song.id} song={song} instrument={instrument} bar={bar} onSaved={() => void tracesQ.refetch()} />

      <PartSheetCard song={song} track={track} startBar={pageRange.start} endBar={pageRange.end} currentBar={bar} markers={markers} loop={loop} />

      <MyTraces
        songId={song.id}
        bandId={song.bandId}
        traces={traces}
        loading={tracesQ.isLoading}
        error={tracesQ.error}
        onRetry={() => tracesQ.refetch()}
        sections={song.sections}
        instrument={instrument}
        alt={myAlt}
      />
    </div>
  );
}
