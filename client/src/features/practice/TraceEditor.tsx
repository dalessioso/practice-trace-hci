import { useState } from 'react';
import { DIFFICULTIES } from '@/lib/members';
import type { Difficulty, Trace } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

/** Difficulty chips + note + share toggle. Used right after marking and when editing from My traces. */
export function TraceEditor({
  trace,
  heading,
  onSave,
  onSkip,
  saving,
  skipLabel = 'Skip',
}: {
  trace: Trace;
  heading: string;
  onSave: (patch: { difficulty: Difficulty | null; note: string | null; isShared: boolean }) => void;
  onSkip: () => void;
  saving?: boolean;
  skipLabel?: string;
}) {
  const [difficulty, setDifficulty] = useState<Difficulty | null>(trace.difficulty);
  const [note, setNote] = useState(trace.note ?? '');
  const [isShared, setShared] = useState(trace.isShared);
  const tooLong = note.length > 500;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!tooLong) onSave({ difficulty, note: note.trim() || null, isShared });
      }}
      className="flex flex-col gap-3"
    >
      <div>
        <p className="eyebrow">{heading}</p>
        <p className="mt-0.5 text-[14px] font-bold">
          Bar {trace.bar}, beat {trace.beat}
        </p>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-[11px] font-semibold text-ink-2">What was hard?</legend>
        <div className="flex flex-wrap gap-1.5">
          {DIFFICULTIES.map((d) => {
            const on = difficulty === d.value;
            return (
              <button
                type="button"
                key={d.value}
                aria-pressed={on}
                onClick={() => setDifficulty(on ? null : d.value)}
                className={cn('h-7 rounded-md border px-2.5 text-[11px] font-semibold transition-colors', on ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink-2 hover:bg-page')}
              >
                {d.label}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="flex flex-col gap-1">
        <label htmlFor={`note-${trace.id}`} className="text-[11px] font-semibold text-ink-2">
          Note <span className="font-normal text-muted">(optional)</span>
        </label>
        <Textarea
          id={`note-${trace.id}`}
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. rushing the syncopation"
          aria-invalid={tooLong || undefined}
          aria-describedby={tooLong ? `note-err-${trace.id}` : undefined}
        />
        {tooLong && (
          <p id={`note-err-${trace.id}`} role="alert" className="text-[11px] text-danger">
            Keep notes under 500 characters ({note.length})
          </p>
        )}
      </div>
      <label className="flex items-center justify-between gap-3 rounded-lg bg-page px-3 py-2">
        <span>
          <span className="block text-[11px] font-semibold">Share with band</span>
          <span className="block text-[10px] text-muted">Shared traces appear in Rehearsal</span>
        </span>
        <Switch checked={isShared} onCheckedChange={setShared} aria-label="Share this trace with the band" />
      </label>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onSkip}>
          {skipLabel}
        </Button>
        <Button size="sm" type="submit" variant="primary" disabled={saving || tooLong}>
          Save
        </Button>
      </div>
    </form>
  );
}
