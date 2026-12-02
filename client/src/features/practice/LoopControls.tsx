import { useEffect, useState, type FormEvent } from 'react';
import { Repeat } from 'lucide-react';
import { toast } from 'sonner';
import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { sectionAt } from '@/lib/music';
import type { Section } from '@/lib/types';

/** Solo measure looping: loop the current section or any bar range. */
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
    void engine.loopRange(s, e);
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

  return (
    <form onSubmit={onSubmit} className="mt-[14px] flex flex-wrap items-center justify-center gap-2" aria-label="Loop bars">
      <Repeat size={13} className="text-muted" aria-hidden />
      <span className="text-[11px] font-semibold text-ink-2">Loop bars</span>
      <label className="sr-only" htmlFor="loop-from">
        From bar
      </label>
      <Input id="loop-from" inputMode="numeric" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 w-[56px] px-2 text-center text-[12px]" />
      <span className="text-[11px] text-muted">to</span>
      <label className="sr-only" htmlFor="loop-to">
        To bar
      </label>
      <Input id="loop-to" inputMode="numeric" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 w-[56px] px-2 text-center text-[12px]" />
      {loop && !queue ? (
        <>
          <Button size="sm" type="submit" variant="soft">
            Update loop
          </Button>
          <Button size="sm" variant="outline" onClick={() => engine.stopLoop()}>
            Stop loop
          </Button>
        </>
      ) : (
        <>
          <Button size="sm" type="submit" variant="soft">
            Loop
          </Button>
          {current && (
            <Button size="sm" variant="ghost" onClick={() => start(current.startBar, current.endBar)}>
              Loop {current.name}
            </Button>
          )}
        </>
      )}
    </form>
  );
}
