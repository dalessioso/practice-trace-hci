import { useEffect, useState, type FormEvent } from 'react';
import { Headphones, Repeat } from 'lucide-react';
import { toast } from 'sonner';
import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { sectionAt } from '@/lib/music';
import type { Section } from '@/lib/types';

/** Solo measure looping: plays only on the musician's device. */
export function LoopControls({ sections, barCount }: { sections: Section[]; barCount: number }) {
  const bar = useEngine((s) => s.bar);
  const loop = useEngine((s) => s.loop);
  const queue = useEngine((s) => s.queue);
  const current = sectionAt(sections, bar);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  useEffect(() => {
    if (loop) {
      setFrom(String(loop.startBar));
      setTo(String(loop.endBar));
    } else if (current) {
      setFrom(String(current.startBar));
      setTo(String(current.endBar));
    }
  }, [loop?.startBar, loop?.endBar, current?.startBar, current?.endBar]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = (s: number, e: number) => {
    if (queue) engine.stopQueue();
    void engine.loopRange(s, e, { band: false, origin: 'me' });
  };

  const onSubmit = (ev: FormEvent) => {
    ev.preventDefault();
    const s = Number(from);
    const e = Number(to);
    if (!Number.isInteger(s) || !Number.isInteger(e) || s < 1 || e > barCount || e < s) {
      toast.error(`Pick bars between 1 and ${barCount}, with the end on or after the start`);
      return;
    }
    start(s, e);
  };

  const isSoloLoop = !!loop && !loop.band && !queue;

  return (
    <form
      onSubmit={onSubmit}
      className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-4"
      aria-label="Play loop on my device"
    >
      <div className="flex items-center gap-2 text-[13.5px] font-semibold text-ink-2">
        <Headphones size={16} className="text-muted" aria-hidden />
        <span>Play on my device</span>
        <span className="hidden text-[13px] font-normal text-muted sm:inline">· Solo loop</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="loop-from">
          From bar
        </label>
        <Input
          id="loop-from"
          inputMode="numeric"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="h-11 w-[68px] px-2 text-center font-mono text-[14px] tabular-nums"
        />
        <span className="text-[13px] text-muted">to</span>
        <label className="sr-only" htmlFor="loop-to">
          To bar
        </label>
        <Input
          id="loop-to"
          inputMode="numeric"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="h-11 w-[68px] px-2 text-center font-mono text-[14px] tabular-nums"
        />
        {isSoloLoop ? (
          <>
            <Button size="lg" type="submit" variant="soft">
              Update solo loop
            </Button>
            <Button size="lg" variant="outline" onClick={() => engine.stopLoop()}>
              Stop solo loop
            </Button>
          </>
        ) : (
          <>
            <Button size="lg" type="submit" variant="outline">
              <Repeat size={15} aria-hidden /> Loop bars
            </Button>
            {current && (
              <Button size="lg" variant="outline" onClick={() => start(current.startBar, current.endBar)}>
                Loop {current.name}
              </Button>
            )}
          </>
        )}
      </div>
    </form>
  );
}
