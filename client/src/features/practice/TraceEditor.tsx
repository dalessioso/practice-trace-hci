import { useState } from 'react';
import { DIFFICULTIES } from '@/lib/members';
import type { Difficulty, Trace } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

/** Difficulty chips + note + share toggle. Used right after marking and when editing from My traces. */
export function TraceEditor({
  trace,
  heading,
  barCount,
  beatsPerBar,
  onSave,
  onSkip,
  saving,
  skipLabel = 'Skip',
}: {
  trace: Trace;
  heading: string;
  barCount: number;
  beatsPerBar: number;
  onSave: (patch: { bar: number; beat: number; difficulty: Difficulty | null; note: string | null; isShared: boolean }) => void;
  onSkip: () => void;
  saving?: boolean;
  skipLabel?: string;
}) {
  const [bar, setBar] = useState(String(trace.bar));
  const [beat, setBeat] = useState(String(trace.beat));
  const [difficulty, setDifficulty] = useState<Difficulty | null>(trace.difficulty);
  const [note, setNote] = useState(trace.note ?? '');
  const [isShared, setShared] = useState(trace.isShared);
  const tooLong = note.length > 500;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!tooLong) onSave({ bar: Number(bar), beat: Number(beat), difficulty, note: note.trim() || null, isShared });
      }}
      className="flex flex-col gap-3"
    >
      <div>
        <p className="eyebrow">{heading}</p>
        <div className="mt-2 flex gap-3">
          <label className="text-xs font-semibold">Bar
            <Input type="number" required min={1} max={barCount} value={bar} onChange={e => setBar(e.target.value)} className="mt-1 w-20" />
          </label>
          <label className="text-xs font-semibold">Beat
            <Input type="number" required min={1} max={beatsPerBar} value={beat} onChange={e => setBeat(e.target.value)} className="mt-1 w-20" />
          </label>
        </div>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-[12.5px] font-semibold text-ink-2">Focus area</legend>
        <div className="flex flex-wrap gap-1.5">
          {DIFFICULTIES.map((d) => {
            const on = difficulty === d.value;
            return (
              <button
                type="button"
                key={d.value}
                aria-pressed={on}
                onClick={() => setDifficulty(on ? null : d.value)}
                className={cn('min-h-[36px] rounded-md border px-3 text-[12.5px] font-semibold transition-colors', on ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink-2 hover:bg-page')}
              >
                {d.label}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="flex flex-col gap-1">
        <label htmlFor={`note-${trace.id}`} className="text-[12.5px] font-semibold text-ink-2">
          Note <span className="font-normal text-muted">(optional)</span>
        </label>
        <Textarea
          id={`note-${trace.id}`}
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Wait for the kick before the guitar enters."
          aria-invalid={tooLong || undefined}
          aria-describedby={tooLong ? `note-err-${trace.id}` : undefined}
        />
        {tooLong && (
          <p id={`note-err-${trace.id}`} role="alert" className="text-[12px] text-danger">
            Keep notes under 500 characters ({note.length})
          </p>
        )}
      </div>
      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg bg-page px-3 py-2.5">
        <span>
          <span className="block text-[13px] font-semibold text-ink">Share with band</span>
          <span className="block text-[12px] text-muted">Shared notes appear in Rehearsal</span>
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
