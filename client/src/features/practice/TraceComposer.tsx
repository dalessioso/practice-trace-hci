import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  Minus,
  Plus,
  RotateCw,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useTraceMutations } from '@/hooks/queries';
import { errorMessage } from '@/lib/api';
import { DIFFICULTIES } from '@/lib/members';
import { parseTimeSignature, sectionAt } from '@/lib/music';
import type { Difficulty, Song, Trace } from '@/lib/types';
import { cn } from '@/lib/utils';

type Fields = Pick<Trace, 'bar' | 'beat' | 'difficulty' | 'isShared' | 'note'>;
type Draft = Omit<Fields, 'note'> & { note: string };
type SaveStatus = 'saving' | 'saved' | 'dirty' | 'error';

type MarkEntry = {
  draft: Draft;
  saved: Trace | null;
  pending: Promise<void> | null;
  timer?: ReturnType<typeof setTimeout>;
};
type MarkView = Draft & { id?: string; savedIsShared: boolean; status: SaveStatus; errorMsg?: string };

// Patch only edited fields. Other views can also edit the same saved trace.
function changes(draft: Draft, saved: Trace): Partial<Fields> {
  const patch: Partial<Fields> = {};
  const note = draft.note.trim() || null;
  if (note !== saved.note) patch.note = note;
  if (draft.bar !== saved.bar) patch.bar = draft.bar;
  if (draft.beat !== saved.beat) patch.beat = draft.beat;
  if (draft.difficulty !== saved.difficulty) patch.difficulty = draft.difficulty;
  if (draft.isShared !== saved.isShared) patch.isShared = draft.isShared;
  return patch;
}

export function TraceComposer({ song }: { song: Song }) {
  const { create, update } = useTraceMutations(song.id, song.bandId);
  return <TraceComposerForm song={song} createTrace={create.mutateAsync} updateTrace={update.mutateAsync}
    saving={create.isPending || update.isPending} rehearsalLink={(bar) => `/songs/${song.id}/rehearsal/${bar}-${bar}`} />;
}

export function TraceComposerForm({ song, createTrace, updateTrace, saving, rehearsalLink }: {
  song: Pick<Song, 'title' | 'barCount' | 'timeSignature' | 'sections'>;
  createTrace: (fields: Fields) => Promise<Trace>;
  updateTrace: (patch: Partial<Fields> & { id: string }) => Promise<Trace>;
  saving?: boolean;
  rehearsalLink: (bar: number, beat: number) => string;
}) {
  const liveBar = useEngine((s) => s.bar);
  const liveBeat = useEngine((s) => s.beat);
  const playing = useEngine((s) => s.playing);
  const { beatsPerBar } = parseTimeSignature(song.timeSignature);

  const [mark, setMark] = useState<MarkView | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [manualBar, setManualBar] = useState(liveBar);
  const [manualBeat, setManualBeat] = useState(liveBeat);
  const [manualDiff, setManualDiff] = useState<Difficulty | null>(null);
  const active = useRef<MarkEntry | null>(null);
  const mounted = useRef(true);

  const display = useCallback((entry: MarkEntry, status: SaveStatus, errorMsg?: string) => {
    if (!mounted.current || active.current !== entry) return;
    setMark({ ...entry.draft, id: entry.saved?.id, savedIsShared: entry.saved?.isShared ?? false, status, errorMsg });
  }, []);

  // Each mark has its own serialized writer. A slow POST can finish after the musician
  // marks another bar; edits made in the meantime still belong to the original mark.
  const save = useCallback((entry: MarkEntry): Promise<void> => {
    clearTimeout(entry.timer);
    if (entry.pending) return entry.pending;
    if (entry.saved && !Object.keys(changes(entry.draft, entry.saved)).length) {
      display(entry, 'saved');
      return Promise.resolve();
    }
    display(entry, 'saving');
    async function write() {
      try {
        while (true) {
          const draft = entry.draft;
          const last = entry.saved;
          const patch = last ? changes(draft, last) : null;
          if (last && patch && !Object.keys(patch).length) break;
          const saved = last && patch
            ? await updateTrace({ id: last.id, ...patch })
            : await createTrace({ ...draft, note: draft.note.trim() || null });
          entry.saved = saved;
          // Reconcile server-side edits for fields that were untouched by this request,
          // while preserving anything the musician changed after the request started.
          const latest = entry.draft;
          entry.draft = {
            bar: latest.bar === draft.bar ? saved.bar : latest.bar,
            beat: latest.beat === draft.beat ? saved.beat : latest.beat,
            difficulty: latest.difficulty === draft.difficulty ? saved.difficulty : latest.difficulty,
            isShared: latest.isShared === draft.isShared ? saved.isShared : latest.isShared,
            note: latest.note === draft.note && draft.note.trim() !== (saved.note ?? '') ? saved.note ?? '' : latest.note,
          };
        }
        display(entry, 'saved');
      } catch (err) {
        const message = errorMessage(err);
        display(entry, 'error', message);
        if (active.current !== entry || !mounted.current) toast.error(`Could not save bar ${entry.draft.bar}: ${message}`);
      } finally {
        entry.pending = null;
      }
    }
    entry.pending = write();
    return entry.pending;
  }, [createTrace, updateTrace, display]);

  // Flush on navigation as well as blur, including when removing a focused input
  // does not dispatch a blur event. The network write can finish after unmount.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (active.current) void save(active.current);
    };
  }, [save]);

  const clampBar = (value: number) => Math.min(song.barCount, Math.max(1, Math.round(value)));
  const clampBeat = (value: number) => Math.min(beatsPerBar, Math.max(1, Math.round(value)));

  const markBarAt = useCallback((bar: number, beat: number, difficulty: Difficulty | null = null) => {
    if (active.current) void save(active.current);
    const draft = { bar, beat, note: '', difficulty, isShared: false };
    const entry: MarkEntry = { draft, saved: null, pending: null };
    active.current = entry;
    setManualBar(bar);
    setManualBeat(beat);
    setManualDiff(difficulty);
    void save(entry);
  }, [save]);

  const markCurrentBar = useCallback(() => {
    const pos = engine.getMarkPosition();
    markBarAt(pos.bar, pos.beat);
  }, [markBarAt]);

  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.isComposing || e.metaKey || e.altKey || e.ctrlKey) return;
      if (e.key.toLowerCase() !== 'm') return;
      const target = e.target;
      if (!(target instanceof HTMLElement) || target.isContentEditable || target.closest(
        'input, textarea, select, audio, [role=dialog], [role=menu], [role=listbox], [data-radix-popper-content-wrapper]',
      )) return;
      e.preventDefault();
      markCurrentBar();
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [markCurrentBar]);

  const liveSection = sectionAt(song.sections, liveBar);
  const frozenSection = sectionAt(song.sections, mark?.bar ?? manualBar);
  const saveActive = () => {
    if (active.current) void save(active.current);
  };

  const changeNote = (note: string) => {
    const entry = active.current;
    if (!entry) return;
    entry.draft = { ...entry.draft, note };
    display(entry, 'dirty');
    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => void save(entry), 650);
  };

  const toggleShare = async () => {
    const entry = active.current;
    if (!entry) return;
    const isShared = !entry.draft.isShared;
    entry.draft = { ...entry.draft, isShared };
    display(entry, 'saving');
    await save(entry);
    if (entry.saved?.isShared === isShared && active.current === entry) {
      toast.success(isShared ? `Shared bar ${entry.saved.bar} with the band` : `Made bar ${entry.saved.bar} private`);
    }
  };

  const updateCoordinate = (nextBar: number, nextBeat: number) => {
    const bar = clampBar(nextBar);
    const beat = clampBeat(nextBeat);
    const entry = active.current;
    if (entry) {
      entry.draft = { ...entry.draft, bar, beat };
      display(entry, 'saving');
      void save(entry);
    } else {
      setManualBar(bar);
      setManualBeat(beat);
    }
  };

  const updateDifficulty = (difficulty: Difficulty | null) => {
    const entry = active.current;
    if (entry) {
      entry.draft = { ...entry.draft, difficulty };
      display(entry, 'saving');
      void save(entry);
    } else {
      setManualDiff(difficulty);
    }
  };

  const activeBar = mark ? mark.bar : manualBar;
  const activeBeat = mark ? mark.beat : manualBeat;
  const activeDiff = mark ? mark.difficulty : manualDiff;

  return (
    <section aria-label="Mark a bar while practicing" className="card p-4 sm:p-6">
      {/* Primary One-Tap Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="text-[16px] font-bold text-ink">
              {liveSection?.name ?? song.title}
            </span>
            <span aria-hidden className="text-subtle">·</span>
            <span className="font-mono text-[15px] font-semibold tabular-nums text-ink-2">
              Bar {liveBar}.{liveBeat}
            </span>
            {playing && (
              <>
                <span aria-hidden className="text-subtle">·</span>
                <span className="text-[13px] font-medium text-brand-700">Playing</span>
              </>
            )}
          </div>
          <p className="mt-1 text-[13.5px] text-muted">
            Saves your current bar privately in one tap without stopping playback.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="lg"
          onClick={markCurrentBar}
          className="min-h-[48px] w-full shrink-0 px-6 text-[15px] sm:w-auto"
          aria-label={`Mark this bar (${liveSection?.name ? `${liveSection.name}, ` : ''}bar ${liveBar}, beat ${liveBeat})`}
        >
          <BookmarkPlus size={18} aria-hidden />
          <span>Mark this bar</span>
          <kbd className="kbd ml-1 hidden border-white/30 bg-white/15 text-white sm:inline-flex">M</kbd>
        </Button>
      </div>

      {/* Captured Mark Card — coordinates stay frozen while transport keeps advancing */}
      {mark && (
        <div className="mt-5 border-t border-line pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-[14px] font-bold text-ink tabular-nums">
                Marked: {frozenSection?.name ? `${frozenSection.name} · ` : ''}Bar {mark.bar}, beat {mark.beat}
              </span>
              <span aria-hidden className="text-subtle">·</span>
              <span className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-2">
                {mark.savedIsShared ? <Users size={14} className="text-brand-700" aria-hidden /> : <Lock size={14} className="text-muted" aria-hidden />}
                {mark.savedIsShared ? 'Shared with band' : 'Private to you'}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[13px]" role="status" aria-live="polite">
              {mark.status === 'saving' && <span className="font-medium text-muted">Saving…</span>}
              {mark.status === 'saved' && (
                <span className="inline-flex items-center gap-1 font-semibold text-success">
                  <Check size={14} aria-hidden /> Saved
                </span>
              )}
              {mark.status === 'dirty' && <span className="font-medium text-muted">Unsaved note</span>}
              {mark.status === 'error' && (
                <span className="inline-flex items-center gap-1 font-semibold text-danger">
                  <AlertCircle size={14} aria-hidden /> Not saved
                </span>
              )}
            </div>
          </div>

          {/* Inline Optional Note + Share Action */}
          <form
            className="mt-3 flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              saveActive();
            }}
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label htmlFor="practice-note" className="sr-only">
                Optional note for bar {mark.bar}
              </label>
              <Input
                id="practice-note"
                value={mark.note}
                maxLength={500}
                placeholder='Optional note (e.g. "Wait for the kick before the guitar enters.")'
                onChange={(e) => changeNote(e.target.value)}
                onBlur={(e) => {
                  // The form buttons commit the latest draft themselves. Keeping the
                  // controls in place through pointer-up preserves a one-click share.
                  if (!e.currentTarget.form?.contains(e.relatedTarget)) saveActive();
                }}
                className="min-h-[44px] flex-1 bg-white text-[15px]"
              />
              <div className="flex flex-wrap items-center gap-2">
                {mark.status === 'error' && (
                  <Button
                    type="button"
                    size="lg"
                    variant="outline"
                    onClick={saveActive}
                    className="border-danger text-danger hover:bg-danger-50"
                  >
                    <RotateCw size={15} aria-hidden /> Retry save
                  </Button>
                )}
                <Button
                  type="button"
                  size="lg"
                  variant={mark.isShared ? 'outline' : 'soft'}
                  aria-pressed={mark.isShared}
                  onClick={() => void toggleShare()}
                >
                  {mark.isShared ? (
                    <>
                      <Lock size={15} aria-hidden /> Make private
                    </>
                  ) : (
                    <>
                      <Users size={15} aria-hidden /> Share with band
                    </>
                  )}
                </Button>
                {mark.status === 'dirty' && (
                  <Button type="submit" size="lg" variant="outline" disabled={saving}>
                    Save note
                  </Button>
                )}
                {mark.isShared && mark.savedIsShared && mark.id && (
                  <Link
                    to={rehearsalLink(mark.bar, mark.beat)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-[13.5px] font-bold text-brand-700 hover:bg-brand-50 whitespace-nowrap"
                  >
                    Open bar {mark.bar} in Rehearsal <ArrowRight size={15} aria-hidden />
                  </Link>
                )}
              </div>
            </div>

            {mark.status === 'error' && mark.errorMsg && (
              <p role="alert" className="text-[13px] font-medium text-danger">
                Could not save bar {mark.bar}: {mark.errorMsg}. Your draft is still here — tap Retry save.
              </p>
            )}
          </form>
        </div>
      )}

      {/* Expandable Edit Details (manual bar/beat & tags tucked out of first-screen sight) */}
      <div className="mt-4 border-t border-line-soft pt-3">
        <button
          type="button"
          aria-expanded={detailsOpen}
          onClick={() => setDetailsOpen((o) => !o)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-[13.5px] font-semibold text-ink-2 hover:bg-page"
        >
          {detailsOpen ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
          Edit details
          <span className="font-normal text-muted">
            (bar, beat, tag)
          </span>
        </button>

        {detailsOpen && (
          <div className="mt-3 flex flex-col gap-4 border-t border-line-soft pt-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5">
                <label htmlFor="detail-bar-input" className="mr-1 text-[13px] font-semibold text-ink-2">
                  Bar
                </label>
                <button
                  type="button"
                  aria-label="Previous bar"
                  onClick={() => updateCoordinate(activeBar - 1, activeBeat)}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-white text-ink hover:bg-page"
                >
                  <Minus size={15} aria-hidden />
                </button>
                <Input
                  id="detail-bar-input"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={song.barCount}
                  value={activeBar}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 1) updateCoordinate(v, activeBeat);
                  }}
                  className="h-11 w-[74px] px-2 text-center font-mono text-[14px] font-bold tabular-nums"
                />
                <button
                  type="button"
                  aria-label="Next bar"
                  onClick={() => updateCoordinate(activeBar + 1, activeBeat)}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-white text-ink hover:bg-page"
                >
                  <Plus size={15} aria-hidden />
                </button>
              </div>

              <div className="flex items-center gap-1.5" role="group" aria-label="Beat in bar">
                <span className="mr-1 text-[13px] font-semibold text-ink-2">Beat</span>
                {Array.from({ length: beatsPerBar }, (_, idx) => idx + 1).map((b) => {
                  const selected = activeBeat === b;
                  return (
                    <button
                      key={b}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => updateCoordinate(activeBar, b)}
                      className={cn(
                        'h-11 min-w-[44px] rounded-lg border px-2 font-mono text-[14px] font-bold tabular-nums transition-colors',
                        selected
                          ? 'border-brand bg-brand-50 text-brand-700'
                          : 'border-line bg-white text-ink-2 hover:bg-page',
                      )}
                    >
                      {b}
                    </button>
                  );
                })}
              </div>

              {!mark && (
                <Button
                  type="button"
                  variant="soft"
                  size="lg"
                  onClick={() => void markBarAt(manualBar, manualBeat, manualDiff)}
                >
                  Mark bar {manualBar}.{manualBeat}
                </Button>
              )}
            </div>

            <fieldset>
              <legend className="mb-2 text-[13px] font-semibold text-ink-2">
                Tag <span className="font-normal text-muted">(optional)</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {DIFFICULTIES.map((d) => {
                  const selected = activeDiff === d.value;
                  return (
                    <button
                      key={d.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => updateDifficulty(selected ? null : d.value)}
                      className={cn(
                        'min-h-[44px] rounded-lg border px-3.5 text-[13px] font-semibold transition-colors',
                        selected
                          ? 'border-brand bg-brand-50 text-brand-700'
                          : 'border-line bg-white text-ink-2 hover:bg-page',
                      )}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>
        )}
      </div>
    </section>
  );
}
