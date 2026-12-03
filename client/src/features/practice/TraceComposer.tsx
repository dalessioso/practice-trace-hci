import { useCallback, useEffect, useRef, useState } from 'react';
import { BookmarkPlus } from 'lucide-react';
import { toast } from 'sonner';
import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useTraceMutations } from '@/hooks/queries';
import { errorMessage } from '@/lib/api';
import { sectionAt } from '@/lib/music';
import type { Song } from '@/lib/types';

export function TraceComposer({ song }: { song: Song }) {
  const { create } = useTraceMutations(song.id, song.bandId);
  const bar = useEngine((s) => s.bar);
  const beat = useEngine((s) => s.beat);
  const [note, setNote] = useState('');
  const [anchor, setAnchor] = useState<{ bar: number; beat: number } | null>(null);
  const [receipt, setReceipt] = useState('');
  const sending = useRef(false);
  const position = anchor ?? { bar, beat };
  const section = sectionAt(song.sections, position.bar);

  const save = useCallback(
    (quickMark = false) => {
      if (sending.current) return;
      const point = quickMark ? engine.getMarkPosition() : (anchor ?? engine.getMarkPosition());
      sending.current = true;
      create.mutate(
        { ...point, note: quickMark ? null : note.trim() || null },
        {
          onSuccess: (trace) => {
            if (!quickMark) {
              setNote('');
              setAnchor(null);
            }
            setReceipt(`Saved privately at bar ${trace.bar}, beat ${trace.beat}.`);
          },
          onError: (e) => toast.error(errorMessage(e)),
          onSettled: () => {
            sending.current = false;
          },
        },
      );
    },
    [anchor, note, create.mutate],
  );

  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      const space = e.code === 'Space';
      if (
        e.defaultPrevented ||
        e.repeat ||
        e.isComposing ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        (!space && e.key.toLowerCase() !== 'm')
      )
        return;
      const target = e.target;
      if (
        !(target instanceof HTMLElement) ||
        target.closest(
          'input, textarea, select, audio, [contenteditable=true], [role=dialog], [role=menu], [role=listbox], [data-radix-popper-content-wrapper]',
        )
      )
        return;
      if (
        space &&
        target.closest(
          'button, a, summary, [role=switch], [role=slider], [role=tab], [role=combobox]',
        )
      )
        return;
      e.preventDefault();
      save(true);
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [save]);

  return (
    <form
      aria-label="New practice trace"
      className="rounded-xl border border-brand-100 bg-brand-50 p-4 sm:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <label htmlFor="practice-note" className="text-[16px] font-bold text-ink">
          Leave a practice note
        </label>
        <span className="text-xs font-semibold text-brand-700 tabular-nums">
          {section?.name} {section && '· '}Bar {position.bar}, beat {position.beat}
        </span>
      </div>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <Input
          id="practice-note"
          className="h-11 sm:min-w-0 sm:flex-1"
          value={note}
          maxLength={500}
          readOnly={create.isPending}
          placeholder="What should the band revisit? (optional)"
          onChange={(e) => {
            const text = e.target.value;
            if (text && !anchor) setAnchor(engine.getMarkPosition());
            if (!text) setAnchor(null);
            setNote(text);
            setReceipt('');
          }}
        />
        <Button variant="primary" type="submit" className="h-11" disabled={create.isPending}>
          <BookmarkPlus size={17} aria-hidden />
          {create.isPending ? 'Saving…' : note.trim() ? 'Save trace' : 'Mark this bar'}
        </Button>
      </div>
      <p className="mt-2 text-xs text-ink-2">
        Press <kbd className="kbd">M</kbd> to mark a bar while playing. You choose which traces to
        share.
      </p>
      <p
        role="status"
        className={receipt ? 'mt-2 text-xs font-semibold text-brand-700' : 'sr-only'}
      >
        {receipt}
      </p>
    </form>
  );
}
