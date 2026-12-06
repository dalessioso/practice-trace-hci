import { useState, type FormEvent } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, ListMusic, Play, Square, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useQueue, useQueueMutations } from '@/hooks/queries';
import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { errorMessage } from '@/lib/api';
import type { QueueItem } from '@/lib/types';
import { cn } from '@/lib/utils';

function NumberCell({
  value,
  min,
  max,
  step = 1,
  suffix,
  label,
  onCommit,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  label: string;
  onCommit: (v: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setDraft(String(value));
  }
  const n = Number(draft);
  const invalid = !Number.isInteger(n) || n < min || n > max;
  const commit = () => {
    if (invalid) {
      toast.error(`${label} must be ${min}–${max}`);
      setDraft(String(value));
    } else if (n !== value) onCommit(n);
  };
  return (
    <label className="flex items-center gap-1.5 text-[12.5px] font-medium text-muted">
      <span className="sr-only">{label}</span>
      <Input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={step}
        value={draft}
        aria-invalid={invalid || undefined}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        className="h-9 w-[64px] px-2 text-center font-mono text-[13px] tabular-nums"
      />
      {suffix}
    </label>
  );
}

function Row({
  item,
  songId,
  active,
  rep,
  barCount,
}: {
  item: QueueItem;
  songId: string;
  active: boolean;
  rep?: number;
  barCount: number;
}) {
  const m = useQueueMutations(songId);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const onErr = (e: unknown) => toast.error(errorMessage(e));
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex flex-wrap items-center gap-3 border-b border-line-soft bg-white px-2 py-3 last:border-0',
        isDragging && 'relative z-10 rounded-lg shadow-[var(--shadow-pop)]',
        active && 'rounded-lg bg-brand-50',
      )}
    >
      <button
        {...attributes}
        {...listeners}
        aria-label={`Reorder bars ${item.startBar}–${item.endBar}. Press space, then arrow keys.`}
        className="flex h-10 w-8 cursor-grab items-center justify-center rounded-md text-muted hover:bg-page hover:text-ink active:cursor-grabbing"
      >
        <GripVertical size={15} aria-hidden />
      </button>
      <div className="min-w-[190px] flex-1">
        <div className="flex flex-wrap items-center gap-2 text-[13.5px] font-bold text-ink">
          Bars
          <NumberCell
            value={item.startBar}
            min={1}
            max={item.endBar}
            label="Start bar"
            onCommit={(startBar) => m.update.mutate({ id: item.id, startBar }, { onError: onErr })}
          />
          –
          <NumberCell
            value={item.endBar}
            min={item.startBar}
            max={barCount}
            label="End bar"
            onCommit={(endBar) => m.update.mutate({ id: item.id, endBar }, { onError: onErr })}
          />
          {active && (
            <span className="ml-1 rounded bg-brand px-2 py-0.5 text-[11px] font-bold text-white">
              Rep {(rep ?? 0) + 1}/{item.repetitions}
            </span>
          )}
        </div>
        {item.label && <p className="mt-1 text-[12px] font-medium text-muted">{item.label}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <NumberCell
          value={item.tempoPercent}
          min={50}
          max={150}
          step={5}
          suffix="% tempo"
          label="Target tempo percent"
          onCommit={(tempoPercent) => m.update.mutate({ id: item.id, tempoPercent }, { onError: onErr })}
        />
        <NumberCell
          value={item.repetitions}
          min={1}
          max={50}
          suffix="reps"
          label="Repetitions"
          onCommit={(repetitions) => m.update.mutate({ id: item.id, repetitions }, { onError: onErr })}
        />
        <Button
          size="icon"
          variant="ghost"
          className="text-muted hover:text-danger"
          aria-label={`Remove bars ${item.startBar}–${item.endBar} from queue`}
          onClick={() => m.remove.mutate(item.id, { onError: onErr })}
        >
          <Trash2 size={15} aria-hidden />
        </Button>
      </div>
    </li>
  );
}

/** Shared band loop queue: add ranges, set tempo/reps, drag to reorder, run in order. */
export function LoopQueuePanel({
  songId,
  barCount,
  defaultRange,
}: {
  songId: string;
  barCount: number;
  defaultRange?: { start: number; end: number };
}) {
  const q = useQueue(songId);
  const m = useQueueMutations(songId);
  const run = useEngine((s) => s.queue);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const [form, setForm] = useState({
    start: String(defaultRange?.start ?? 1),
    end: String(defaultRange?.end ?? Math.min(barCount, 8)),
    tempo: '80',
    reps: '4',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const items = q.data?.items ?? [];

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const ids = items.map((i) => i.id);
    const next = arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)));
    m.reorder.mutate(next, { onError: (err) => toast.error(errorMessage(err)) });
  };

  const onAdd = (e: FormEvent) => {
    e.preventDefault();
    const s = Number(form.start);
    const en = Number(form.end);
    const t = Number(form.tempo);
    const r = Number(form.reps);
    if (![s, en, t, r].every(Number.isInteger)) return setFormError('Use whole numbers');
    if (s < 1 || en > barCount || en < s) return setFormError(`Bars must be within 1–${barCount}, end after start`);
    if (t < 50 || t > 150) return setFormError('Tempo must be 50–150%');
    if (r < 1 || r > 50) return setFormError('Repetitions must be 1–50');
    setFormError(null);
    m.add.mutate(
      { startBar: s, endBar: en, tempoPercent: t, repetitions: r, label: null },
      { onSuccess: () => toast.success(`Queued bars ${s}–${en}`), onError: (err) => setFormError(errorMessage(err)) },
    );
  };

  const runningId = run ? run.items[run.index]?.id : null;

  return (
    <section className="card" aria-labelledby="loop-queue">
      <div className="flex flex-wrap items-end justify-between gap-3 px-5 pb-3.5 pt-5">
        <div>
          <h2 id="loop-queue" className="text-[17px] font-bold text-ink">
            Loop queue
          </h2>
          <p className="mt-1 text-[13px] text-muted">
            Queue passages to play sequentially on your device at target tempos.
          </p>
        </div>
        <div className="flex gap-2">
          {items.length > 0 && !run && (
            <Button
              size="lg"
              variant="ghost"
              onClick={() => m.clear.mutate(undefined, { onError: (e) => toast.error(errorMessage(e)) })}
            >
              Clear
            </Button>
          )}
          {run ? (
            <Button size="lg" variant="danger" onClick={() => engine.stop()}>
              <Square size={12} aria-hidden /> Stop queue
            </Button>
          ) : (
            <Button size="lg" variant="outline" disabled={!items.length} onClick={() => void engine.runQueue(items)}>
              <Play size={14} aria-hidden /> Run queue
            </Button>
          )}
        </div>
      </div>
      <div className="border-t border-line px-5 pb-5">
        {q.isLoading ? (
          <div role="status" className="space-y-2 pt-3">
            <span className="sr-only">Loading queue…</span>
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} className="border-0 shadow-none" />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<ListMusic size={18} aria-hidden />}
            title="Queue is empty"
            body="Add trouble spots or any bar range. Running the queue plays each item at its tempo for its repetitions, then moves on."
          />
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
              <ol className="pt-1" aria-label="Queued loops in play order">
                {items.map((item) => (
                  <Row
                    key={item.id}
                    item={item}
                    songId={songId}
                    active={item.id === runningId}
                    rep={run?.rep}
                    barCount={barCount}
                  />
                ))}
              </ol>
            </SortableContext>
          </DndContext>
        )}
        <form
          onSubmit={onAdd}
          noValidate
          className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-line-soft bg-page px-3.5 py-3"
          aria-label="Add a custom bar range"
        >
          <span className="w-full text-[12.5px] font-bold text-ink-2 sm:w-auto sm:self-center">Add custom range</span>
          {(
            [
              ['start', 'From bar'],
              ['end', 'To bar'],
              ['tempo', 'Tempo %'],
              ['reps', 'Reps'],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="flex flex-col gap-1 text-[11.5px] font-semibold text-muted">
              {label}
              <Input
                inputMode="numeric"
                value={form[k]}
                onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                className="h-9 w-[72px] px-2 text-center font-mono text-[13px] tabular-nums"
                aria-invalid={!!formError || undefined}
              />
            </label>
          ))}
          <Button type="submit" size="md" variant="soft" disabled={m.add.isPending}>
            Add to queue
          </Button>
          {formError && (
            <p role="alert" className="w-full text-[12px] font-medium text-danger">
              {formError}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
