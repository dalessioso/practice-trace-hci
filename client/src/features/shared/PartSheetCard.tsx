import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { NoteSheet, type SheetMarker } from '@/components/music/NoteSheet';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/states';
import { api, errorMessage } from '@/lib/api';
import { qk } from '@/hooks/queries';
import { INSTRUMENTS } from '@/lib/members';
import { parseTimeSignature } from '@/lib/music';
import type { Note, Song, Track } from '@/lib/types';
import { engine } from '@/audio/engine';
import { cn } from '@/lib/utils';

const DURATIONS = [
  { value: 0.5, label: '1/8', name: 'Eighth' },
  { value: 1, label: '1/4', name: 'Quarter' },
  { value: 2, label: '1/2', name: 'Half' },
];

/**
 * "{INSTRUMENT} PART / Note sheet · bars X–Y" card with the Edit notes toggle.
 * In edit mode the bar range is frozen and can be paged; changes are saved to the track
 * and broadcast to the band.
 */
export function PartSheetCard({
  song,
  track,
  startBar,
  endBar,
  currentBar,
  markers,
  loop,
  active = true,
  pageable,
  headerExtra,
}: {
  song: Song;
  track: Track | undefined;
  startBar: number;
  endBar: number;
  currentBar?: number;
  markers?: SheetMarker[];
  loop?: { startBar: number; endBar: number } | null;
  active?: boolean;
  pageable?: boolean;
  headerExtra?: React.ReactNode;
}) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Note[] | null>(null);
  const [duration, setDuration] = useState(0.5);
  const [range, setRange] = useState({ start: startBar, end: endBar });
  const size = endBar - startBar + 1;

  useEffect(() => {
    if (!editing) setRange({ start: startBar, end: endBar });
  }, [startBar, endBar, editing]);

  const save = useMutation({
    mutationFn: (notes: Note[]) => api<Track>(`/songs/${song.id}/tracks/${track!.id}`, { method: 'PATCH', body: { notes } }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.song(song.id) });
      toast.success('Notes saved — your band sees the update live');
      setEditing(false);
      setDraft(null);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (!active) return null;
  const dirty = draft !== null;
  const { beatsPerBar } = parseTimeSignature(song.timeSignature);
  const page = (dir: number) => {
    const start = Math.min(Math.max(1, range.start + dir * size), Math.max(1, song.barCount - size + 1));
    setRange({ start, end: Math.min(song.barCount, start + size - 1) });
  };

  const label = track ? INSTRUMENTS[track.instrument].label : 'Part';

  return (
    <section className="card" aria-labelledby={`sheet-${track?.id ?? 'none'}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-[14px] pt-[18px]">
        <div>
          <p className="eyebrow text-[9.5px]">{track ? `${label} part` : 'No part'}</p>
          <h2 id={`sheet-${track?.id ?? 'none'}`} className="mt-[3px] text-[18px] font-extrabold tracking-[-0.02em]">
            Note sheet · bars {range.start}–{range.end}
          </h2>
        </div>
        <div className="flex items-center gap-3">
          {headerExtra}
          {(pageable || editing) && (
            <div className="flex items-center gap-1">
              <Button size="icon" variant="ghost" aria-label="Previous bars" onClick={() => page(-1)} disabled={range.start <= 1}>
                <ChevronLeft size={15} aria-hidden />
              </Button>
              <Button size="icon" variant="ghost" aria-label="Next bars" onClick={() => page(1)} disabled={range.end >= song.barCount}>
                <ChevronRight size={15} aria-hidden />
              </Button>
            </div>
          )}
          {track && (
            <label className="flex items-center gap-2 text-[11px] font-semibold text-ink-2">
              Edit notes
              <Switch
                checked={editing}
                onCheckedChange={(on) => {
                  if (!on && dirty) return void toast.message('Save or discard your note changes first');
                  setEditing(on);
                  setDraft(null);
                  if (on) engine.pause();
                }}
                aria-label="Edit notes"
              />
            </label>
          )}
        </div>
      </div>
      {editing && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft bg-page/60 px-5 py-2.5">
          <div className="flex items-center gap-2" role="group" aria-label="New note length">
            <span className="text-[11px] font-semibold text-ink-2">New note</span>
            {DURATIONS.map((d) => (
              <button
                key={d.value}
                aria-pressed={duration === d.value}
                aria-label={`${d.name} note`}
                onClick={() => setDuration(d.value)}
                className={cn('h-7 w-9 rounded-md border text-[11px] font-semibold', duration === d.value ? 'border-brand bg-brand-50 text-brand' : 'border-line bg-white')}
              >
                {d.label}
              </button>
            ))}
            <span className="ml-2 hidden text-[11px] text-muted lg:inline">Click the staff to add · select a note, then ↑↓ pitch, ←→ move, Delete remove</span>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" disabled={!dirty} onClick={() => setDraft(null)}>
              Discard
            </Button>
            <Button size="sm" variant="primary" disabled={!dirty || save.isPending} onClick={() => draft && save.mutate(draft)}>
              {save.isPending ? 'Saving…' : 'Save notes'}
            </Button>
          </div>
        </div>
      )}
      <div className="border-t border-line px-[22px] pb-5 pt-[14px]">
        {track ? (
          <NoteSheet
            ariaLabel={`${label} note sheet, bars ${range.start} to ${range.end}`}
            notes={draft ?? track.notes}
            instrument={track.instrument}
            startBar={range.start}
            endBar={range.end}
            beatsPerBar={beatsPerBar}
            timeSignature={song.timeSignature}
            currentBar={editing ? undefined : currentBar}
            loop={editing ? null : loop}
            markers={editing ? [] : markers}
            cues={song.cues}
            editable={editing}
            onChange={setDraft}
            onBarClick={(b) => engine.seekToBar(b)}
            newNoteDuration={duration}
          />
        ) : (
          <EmptyState title="No part for this instrument" body="Assign a track to your instrument in the arrangement editor to see its notes here." />
        )}
      </div>
    </section>
  );
}
