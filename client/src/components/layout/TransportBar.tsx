import { Headphones, Pause, Play, Repeat, Square, Users } from 'lucide-react';
import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { useAppState } from '@/lib/appState';
import { useSong } from '@/hooks/queries';
import { sectionAt } from '@/lib/music';
import { cn, formatTime } from '@/lib/utils';
import { Slider } from '../ui/slider';

/** Persistent bottom transport distinguishing "Play on your device" from "Loop with band". */
export function TransportBar() {
  const { currentSong } = useAppState();
  const songQ = useSong(currentSong?.id);
  const playing = useEngine((s) => s.playing || s.countingIn);
  const seconds = useEngine((s) => s.seconds);
  const duration = useEngine((s) => s.durationSec);
  const bar = useEngine((s) => s.bar);
  const beat = useEngine((s) => s.beat);
  const loop = useEngine((s) => s.loop);
  const queue = useEngine((s) => s.queue);
  const tempo = useEngine((s) => s.tempoPercent);
  const countingIn = useEngine((s) => s.countingIn);
  const loadingSamples = useEngine((s) => s.loadingSamples);
  const ready = useEngine((s) => s.ready && s.songId === currentSong?.id);

  const sections = songQ.data?.sections ?? currentSong?.sections ?? [];
  const currentSection = sectionAt(sections, bar);
  const isBandLoop = !!loop?.band;
  const isSoloLoop = !!loop && !loop.band && !queue;

  let scopeLabel = 'On your device';
  let detailLabel = currentSection ? currentSection.name : 'Full song';

  if (queue) {
    const item = queue.items[queue.index];
    scopeLabel = 'Queue on your device';
    detailLabel = `${queue.index + 1}/${queue.items.length} · Bars ${item.startBar}–${item.endBar} · Rep ${queue.rep + 1}/${item.repetitions}`;
  } else if (isBandLoop) {
    scopeLabel = 'Loop with band · synced';
    detailLabel = `${loop.startBar === loop.endBar ? `Bar ${loop.startBar}` : `Bars ${loop.startBar}–${loop.endBar}`}${loop.startedBy ? ` · ${loop.startedBy}` : ''}`;
  } else if (isSoloLoop) {
    scopeLabel = 'Loop on your device';
    detailLabel = `${loop.startBar === loop.endBar ? `Bar ${loop.startBar}` : `Bars ${loop.startBar}–${loop.endBar}`}`;
  }

  if (countingIn) detailLabel = 'Counting in…';
  if (loadingSamples) detailLabel = 'Loading instruments…';
  if (tempo !== 100 && !countingIn && !loadingSamples) detailLabel += ` · ${tempo}%`;

  return (
    <footer
      className={cn(
        'z-20 flex h-[64px] shrink-0 items-center gap-3 px-3 text-white transition-colors sm:px-5 md:h-[74px] md:gap-5 md:px-7',
        isBandLoop ? 'border-t-2 border-brand bg-[#232049]' : 'border-t border-white/10 bg-navy',
      )}
      aria-label="Transport"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:max-w-[330px] md:max-w-[400px]">
        <div
          aria-hidden
          className={cn(
            'hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white sm:flex',
            isBandLoop || queue ? 'bg-brand' : 'bg-white/10 text-white/90',
          )}
        >
          {isBandLoop ? <Users size={16} /> : isSoloLoop || queue ? <Repeat size={16} /> : <Headphones size={16} />}
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-bold sm:text-[14px]">
            {currentSong?.title ?? 'No song selected'}
          </p>
          <p className="truncate text-[12px] text-white/80" aria-live="polite">
            <span className="font-semibold text-white">{scopeLabel}</span> · {detailLabel}
          </p>
          {ready && <p className="font-mono text-[11px] tabular-nums text-white/80 md:hidden">{formatTime(seconds)} / {formatTime(duration)}</p>}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:flex-1 sm:gap-3.5">
        <button
          onClick={() => isBandLoop ? engine.stopLoop() : void engine.toggle()}
          disabled={!ready}
          aria-label={isBandLoop ? 'Stop shared playback' : playing || loadingSamples ? 'Pause' : 'Play on my device'}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-navy transition-transform hover:scale-105 disabled:opacity-40 focus-visible:outline-white"
        >
          {playing || loadingSamples ? <Pause size={17} fill="currentColor" aria-hidden /> : <Play size={17} className="ml-0.5" aria-hidden />}
        </button>
        <button
          onClick={() => isBandLoop ? engine.stopLoop() : engine.stop()}
          disabled={!ready}
          aria-label="Stop"
          className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white/85 hover:bg-white/15 disabled:opacity-40 focus-visible:outline-white sm:flex"
        >
          <Square size={14} strokeWidth={2.4} aria-hidden />
        </button>

        <span className="hidden w-[44px] text-right font-mono text-[12px] tabular-nums text-white/85 md:inline">
          {formatTime(seconds)}
        </span>
        <Slider
          dark
          className="hidden max-w-[380px] flex-1 sm:flex"
          min={0}
          max={Math.max(1, duration)}
          step={0.1}
          value={[Math.min(seconds, duration)]}
          onValueChange={([v]) => engine.seekToSeconds(v)}
          disabled={!ready}
          thumbLabel="Song position"
          aria-valuetext={`${formatTime(seconds)} of ${formatTime(duration)}, ${currentSection ? `${currentSection.name}, ` : ''}bar ${bar}`}
        />
        <span className="hidden w-[44px] font-mono text-[12px] tabular-nums text-white/85 md:inline">
          {formatTime(Math.round(duration))}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        {isBandLoop && (
          <button
            onClick={() => engine.stopLoop()}
            className="min-h-[44px] rounded-lg border border-white/30 bg-white/15 px-3 text-[12.5px] font-bold text-white hover:bg-white/25 focus-visible:outline-white whitespace-nowrap"
          >
            Stop band loop
          </button>
        )}
        {isSoloLoop && (
          <button
            onClick={() => engine.stopLoop()}
            className="hidden min-h-[44px] rounded-lg border border-white/20 bg-white/10 px-3 text-[12.5px] font-semibold text-white/95 hover:bg-white/20 focus-visible:outline-white md:inline-flex md:items-center whitespace-nowrap"
          >
            Stop solo loop
          </button>
        )}
        <div className="flex flex-col items-end leading-none" aria-label={`Bar ${bar}, beat ${beat}`}>
          <span className="font-mono text-[18px] font-bold tabular-nums sm:text-[20px]">
            {bar}
            <span className="text-[13px] font-medium text-white/70">.{beat}</span>
          </span>
          <span className="mt-1 text-[11px] font-medium text-white/75 whitespace-nowrap">
            {currentSection ? currentSection.name : 'Bar'}
          </span>
        </div>
      </div>
    </footer>
  );
}
