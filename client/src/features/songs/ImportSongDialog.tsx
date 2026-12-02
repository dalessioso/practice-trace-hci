import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { FileMusic, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { InstrumentSelect } from '@/components/music/InstrumentSelect';
import { parseMidi, type ParsedMidi } from '@/lib/midi';
import { api, ApiError, errorMessage } from '@/lib/api';
import { useAppState } from '@/lib/appState';
import { qk } from '@/hooks/queries';
import type { Song } from '@/lib/types';
import { cn } from '@/lib/utils';

const MAX_BYTES = 2 * 1024 * 1024;

export function ImportSongButton({ variant = 'outline' }: { variant?: 'outline' | 'primary' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        <Upload size={14} aria-hidden /> Import song
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent wide>{open && <ImportSongForm onDone={() => setOpen(false)} />}</DialogContent>
      </Dialog>
    </>
  );
}

function ImportSongForm({ onDone }: { onDone: () => void }) {
  const { band, setCurrentSong } = useAppState();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<ParsedMidi | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState('');
  const [bpm, setBpm] = useState('');
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [names, setNames] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const accept = async (f: File) => {
    setParseError(null);
    setParsed(null);
    if (!/\.midi?$/i.test(f.name)) return setParseError('Choose a .mid or .midi file.');
    if (f.size > MAX_BYTES) return setParseError('That file is larger than 2 MB.');
    try {
      const p = parseMidi(await f.arrayBuffer(), f.name);
      setFile(f);
      setParsed(p);
      setTitle(p.title);
      setBpm(String(p.bpm));
      setMapping(Object.fromEntries(p.tracks.map((t) => [t.key, t.guess])));
      setNames(Object.fromEntries(p.tracks.map((t) => [t.key, t.name.slice(0, 60)])));
    } catch (e) {
      setParseError(errorMessage(e));
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) void accept(f);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!parsed || !file || !band) return;
    const errs: Record<string, string> = {};
    const bpmNum = Number(bpm);
    if (!title.trim()) errs.title = 'Give the song a title';
    if (!Number.isInteger(bpmNum) || bpmNum < 20 || bpmNum > 300) errs.bpm = 'BPM must be a whole number from 20 to 300';
    const included = parsed.tracks.filter((t) => mapping[t.key] !== 'SKIP');
    if (!included.length) errs.tracks = 'Map at least one track to an instrument';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const data = {
      title: title.trim(),
      bpm: bpmNum,
      timeSignature: parsed.timeSignature,
      barCount: parsed.barCount,
      sections: parsed.sections,
      tracks: included.map((t) => ({ name: names[t.key]?.trim() || t.name, instrument: mapping[t.key], notes: t.notes })),
    };
    const form = new FormData();
    form.append('file', file);
    form.append('data', JSON.stringify(data));
    setBusy(true);
    try {
      const song = await api<Song>(`/bands/${band.id}/songs`, { form });
      await qc.invalidateQueries({ queryKey: qk.songs(band.id) });
      setCurrentSong(song.id);
      toast.success(`Imported “${song.title}”`);
      onDone();
      navigate(`/songs/${song.id}/arrangement`);
    } catch (err) {
      if (err instanceof ApiError && err.details) setErrors(err.fieldErrors());
      setErrors((x) => ({ ...x, form: errorMessage(err) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <DialogHeader eyebrow="Import song" title="Add a song from MIDI" description="Each MIDI track becomes a part. Map tracks to your band’s instruments." />
      {!parsed ? (
        <div>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn('flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors', dragging ? 'border-brand bg-brand-50' : 'border-line')}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand">
              <FileMusic size={18} aria-hidden />
            </span>
            <p className="text-[13px] font-semibold">Drop a .mid file here</p>
            <p className="text-[11px] text-muted">Up to 2 MB. Tempo, time signature, markers and tracks are read from the file.</p>
            <Button variant="soft" onClick={() => inputRef.current?.click()}>
              Choose file
            </Button>
            <input
              ref={inputRef}
              type="file"
              accept=".mid,.midi,audio/midi,audio/x-midi"
              className="sr-only"
              aria-label="MIDI file"
              onChange={(e) => e.target.files?.[0] && void accept(e.target.files[0])}
            />
          </div>
          {parseError && (
            <p role="alert" className="mt-3 text-[12px] font-medium text-danger">
              {parseError}
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <Field id="song-title" label="Title" error={errors.title}>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} />
            </Field>
            <Field id="song-bpm" label="BPM" error={errors.bpm}>
              <Input inputMode="numeric" value={bpm} onChange={(e) => setBpm(e.target.value)} />
            </Field>
          </div>
          <ul className="flex flex-wrap gap-2" aria-label="Detected from file">
            <li className="chip">{parsed.timeSignature}</li>
            <li className="chip">{parsed.barCount} bars</li>
            <li className="chip">{parsed.sections.length} sections from markers</li>
            {parsed.tempoChanges > 0 && <li className="chip">{parsed.tempoChanges} tempo changes (first tempo used)</li>}
            {parsed.meterChanges > 0 && <li className="chip">{parsed.meterChanges} meter changes</li>}
          </ul>
          <fieldset>
            <legend className="mb-2 text-[11px] font-semibold text-ink-2">Map tracks to instruments</legend>
            <div className="overflow-hidden rounded-lg border border-line">
              {parsed.tracks.map((t) => (
                <div key={t.key} className="grid grid-cols-[1fr_150px] items-center gap-3 border-b border-line-soft px-3 py-2 last:border-0 sm:grid-cols-[1fr_120px_150px]">
                  <Input aria-label={`Name for ${t.name}`} value={names[t.key] ?? ''} onChange={(e) => setNames({ ...names, [t.key]: e.target.value })} className="h-8" />
                  <span className="hidden text-[11px] text-muted sm:block">
                    {t.noteCount} notes · ch {t.channel + 1}
                  </span>
                  <InstrumentSelect
                    aria-label={`Instrument for ${t.name}`}
                    value={mapping[t.key]}
                    onChange={(v) => setMapping({ ...mapping, [t.key]: v })}
                    extra={[{ value: 'SKIP', label: 'Don’t import' }]}
                    className="h-8"
                  />
                </div>
              ))}
            </div>
            {errors.tracks && (
              <p role="alert" className="mt-2 text-[11px] font-medium text-danger">
                {errors.tracks}
              </p>
            )}
          </fieldset>
          {errors.form && (
            <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-[12px] font-medium text-danger">
              {errors.form}
            </p>
          )}
          <div className="flex justify-between gap-2">
            <Button variant="ghost" onClick={() => setParsed(null)}>
              Choose another file
            </Button>
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? 'Importing…' : 'Import song'}
            </Button>
          </div>
        </form>
      )}
    </>
  );
}
