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
  selectedBar,
  playbackPositionQ,
  markers,
  loop,
  active = true,
  pageable,
  headerExtra,
  onBarSelect,
}: {
  song: Song;
  track: Track | undefined;
  startBar: number;
  endBar: number;
  currentBar?: number;
  selectedBar?: number;
  playbackPositionQ?: number;
  markers?: SheetMarker[];
  loop?: { startBar: number; endBar: number } | null;
  active?: boolean;
  pageable?: boolean;
  headerExtra?: React.ReactNode;
  onBarSelect?: (bar: number) => void;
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

  const trackId = track?.id;
  useEffect(() => {
    return () => {
      if (trackId) engine.previewNotes(song.id, trackId, null);
    };
  }, [song.id, trackId]);

  const save = useMutation({
    mutationFn: (notes: Note[]) => api<Track>(`/songs/${song.id}/tracks/${track!.id}`, { method: 'PATCH', body: { notes } }),
    onSuccess: (saved) => {
      const latest = qc.setQueryData<Song>(qk.song(song.id), current => current && ({
        ...current,
        tracks: current.tracks.map(part => part.id === saved.id ? saved : part),
      }));
      if (latest && engine.getState().songId === latest.id) engine.load(latest);
      engine.previewNotes(song.id, saved.id, null);
      void qc.invalidateQueries({ queryKey: qk.song(song.id) });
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
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3.5 pt-4.5">
        <div>
          <p className="eyebrow">{track ? `${label} part` : 'No part'}</p>
          <h2 id={`sheet-${track?.id ?? 'none'}`} className="mt-0.5 text-[18px] font-bold tracking-[-0.015em] text-ink tabular-nums">
            Bars {range.start}–{range.end}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {headerExtra}
          {(pageable || editing) && (
            <div className="flex items-center gap-1">
              <Button size="icon" variant="outline" aria-label="Previous bars" onClick={() => page(-1)} disabled={range.start <= 1}>
                <ChevronLeft size={16} aria-hidden />
              </Button>
              <Button size="icon" variant="outline" aria-label="Next bars" onClick={() => page(1)} disabled={range.end >= song.barCount}>
                <ChevronRight size={16} aria-hidden />
              </Button>
            </div>
          )}
          {track && (
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-page px-3 text-[13px] font-semibold text-ink-2 hover:bg-white">
              Edit notes
              <Switch
                checked={editing}
                onCheckedChange={(on) => {
                  if (!on && dirty) return void toast.message('Save or discard your note changes first');
                  setEditing(on);
                  setDraft(null);
                }}
                aria-label="Edit notes"
              />
            </label>
          )}
        </div>
      </div>
      {editing && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft bg-page/60 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="New note length">
            <span className="text-[12.5px] font-semibold text-ink-2">New note</span>
            {DURATIONS.map((d) => (
              <button
                key={d.value}
                aria-pressed={duration === d.value}
                aria-label={`${d.name} note`}
                onClick={() => setDuration(d.value)}
                className={cn('min-h-[40px] min-w-[44px] rounded-md border px-2 text-[12.5px] font-semibold', duration === d.value ? 'border-brand bg-brand-50 text-brand-700' : 'border-line bg-white')}
              >
                {d.label}
              </button>
            ))}
            <span className="ml-2 hidden text-[12px] text-muted lg:inline">Click the staff to add · select a note, then ↑↓ pitch, ←→ move, Delete remove</span>
          </div>
          <div className="flex gap-2">
            <Button size="md" variant="ghost" disabled={!dirty || save.isPending} onClick={() => {
              setDraft(null);
              if (track) engine.previewNotes(song.id, track.id, null);
            }}>
              Discard
            </Button>
            <Button size="md" variant="primary" disabled={!dirty || save.isPending} onClick={() => draft && save.mutate(draft)}>
              {save.isPending ? 'Saving…' : 'Save notes'}
            </Button>
          </div>
        </div>
      )}
      <div className="border-t border-line px-4 pb-5 pt-3.5 sm:px-5">
        {track ? (
          <NoteSheet
            ariaLabel={`${label} note sheet, bars ${range.start} to ${range.end}`}
            notes={draft ?? track.notes}
            instrument={track.instrument}
            startBar={range.start}
            endBar={range.end}
            beatsPerBar={beatsPerBar}
            timeSignature={song.timeSignature}
            currentBar={currentBar}
            selectedBar={selectedBar}
            playbackPositionQ={playbackPositionQ}
            loop={loop}
            markers={markers}
            cues={song.cues}
            editable={editing}
            onChange={(notes, changedNote) => {
              if (save.isPending) return;
              setDraft(notes);
              engine.previewNotes(song.id, track.id, notes, changedNote);
            }}
            onBarClick={(b) => {
              engine.seekToBar(b);
              onBarSelect?.(b);
            }}
            newNoteDuration={duration}
          />
        ) : (
          <EmptyState title="No part for this instrument" body="Assign a track to your instrument in the arrangement editor to see its notes here." />
        )}
      </div>
    </section>
  );
}
