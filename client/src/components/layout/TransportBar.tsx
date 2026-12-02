import { Pause, Play, Square } from 'lucide-react';
import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { useAppState } from '@/lib/appState';
import { formatTime } from '@/lib/utils';
import { Slider } from '../ui/slider';

/** Persistent bottom transport reflecting Tone.Transport. */
export function TransportBar() {
  const { currentSong } = useAppState();
  const playing = useEngine((s) => s.playing || s.countingIn);
  const seconds = useEngine((s) => s.seconds);
  const duration = useEngine((s) => s.durationSec);
  const bar = useEngine((s) => s.bar);
  const loop = useEngine((s) => s.loop);
  const queue = useEngine((s) => s.queue);
  const tempo = useEngine((s) => s.tempoPercent);
  const countingIn = useEngine((s) => s.countingIn);
  const loadingSamples = useEngine((s) => s.loadingSamples);
  const ready = useEngine((s) => s.ready && s.songId === currentSong?.id);

  let status = 'Reference recording';
  if (queue) {
    const item = queue.items[queue.index];
    status = `Queue ${queue.index + 1}/${queue.items.length} · bars ${item.startBar}–${item.endBar} · rep ${queue.rep + 1}/${item.repetitions}`;
  } else if (loop) status = `Looping bars ${loop.startBar}–${loop.endBar}`;
  if (countingIn) status = 'Counting in…';
  if (loadingSamples) status = 'Loading instruments…';
  if (tempo !== 100 && !countingIn) status += ` · ${tempo}%`;

  return (
    <footer className="z-20 flex h-[76px] shrink-0 items-center gap-4 bg-navy px-4 text-white md:px-[26px]" aria-label="Transport">
      <div className="flex w-[112px] min-w-0 items-center gap-[10px] sm:w-[200px] md:w-[460px]">
        <div aria-hidden className="hidden h-[33px] w-[33px] shrink-0 sm:flex items-center justify-center rounded-[7px] bg-gradient-to-br from-[#7b6cf6] to-[#4b3be0] text-[8.5px] font-bold text-white/80">
          PT
        </div>
        <div className="min-w-0">
          <p className="truncate text-[12.5px] font-bold">{currentSong?.title ?? 'No song selected'}</p>
          <p className="truncate text-[10px] text-white/55" aria-live="polite">
            {status}
          </p>
        </div>
      </div>

      <div className="flex flex-1 items-center gap-[14px]">
        <button
          onClick={() => void engine.toggle()}
          disabled={!ready}
          aria-label={playing ? 'Pause' : 'Play'}
          className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-white text-navy transition-transform hover:scale-105 disabled:opacity-40 focus-visible:outline-white"
        >
          {playing ? <Pause size={15} fill="currentColor" aria-hidden /> : <Play size={15} className="ml-0.5" aria-hidden />}
        </button>
        <button
          onClick={() => engine.stop()}
          disabled={!ready}
          aria-label="Stop"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/85 hover:bg-white/10 disabled:opacity-40 focus-visible:outline-white"
        >
          <Square size={11} strokeWidth={2.2} aria-hidden />
        </button>
        <span className="hidden w-[30px] text-right text-[10.5px] tabular-nums text-white/60 sm:inline">{formatTime(seconds)}</span>
        <Slider
          dark
          className="max-w-[430px] flex-1"
          min={0}
          max={Math.max(1, duration)}
          step={0.1}
          value={[Math.min(seconds, duration)]}
          onValueChange={([v]) => engine.seekToSeconds(v)}
          disabled={!ready}
          thumbLabel="Song position"
          aria-valuetext={`${formatTime(seconds)} of ${formatTime(duration)}, bar ${bar}`}
        />
        <span className="hidden w-[30px] text-[10.5px] tabular-nums text-white/60 sm:inline">{formatTime(Math.round(duration))}</span>
      </div>

      <div className="flex w-[44px] flex-col items-end leading-none" aria-label={`Bar ${bar}`}>
        <span className="text-[19px] font-bold tabular-nums">{bar}</span>
        <span className="mt-[3px] text-[7px] font-semibold tracking-[0.12em] text-white/55">BAR</span>
      </div>
    </footer>
  );
}
