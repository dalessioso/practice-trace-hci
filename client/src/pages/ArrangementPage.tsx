import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { useAppState } from '@/lib/appState';
import { usePresencePage } from '@/lib/socket';
import { useSong, qk } from '@/hooks/queries';
import { api, ApiError, errorMessage } from '@/lib/api';
import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/ui/confirm';
import { ErrorState, LoadingCard } from '@/components/ui/states';
import { SectionRow } from '@/components/music/SectionRow';
import { InstrumentSelect } from '@/components/music/InstrumentSelect';
import { VersionHistory } from '@/features/arrangement/VersionHistory';
import { cn } from '@/lib/utils';
import type { Instrument, Song } from '@/lib/types';

type Draft = {
  sections: { key: string; name: string; startBar: string; endBar: string }[];
  tracks: { id: string; name: string; instrument: Instrument }[];
  cues: { key: string; id?: string; bar: string; text: string; author?: string }[];
};

let keySeq = 0;
const k = () => `k${++keySeq}`;

function toDraft(song: Song): Draft {
  return {
    sections: song.sections.map((s) => ({ key: k(), name: s.name, startBar: String(s.startBar), endBar: String(s.endBar) })),
    tracks: song.tracks.map((t) => ({ id: t.id, name: t.name, instrument: t.instrument })),
    cues: song.cues.map((c) => ({ key: k(), id: c.id, bar: String(c.bar), text: c.text, author: c.author?.displayName })),
  };
}

/** Returns field errors keyed like "sections.<key>.name". */
function validate(d: Draft, barCount: number) {
  const e: Record<string, string> = {};
  const parsed = d.sections.map((s) => ({ ...s, start: Number(s.startBar), end: Number(s.endBar) }));
  for (const s of parsed) {
    if (!s.name.trim()) e[`sections.${s.key}.name`] = 'Name required';
    if (!Number.isInteger(s.start) || s.start < 1 || s.start > barCount) e[`sections.${s.key}.startBar`] = `1–${barCount}`;
    if (!Number.isInteger(s.end) || s.end < 1 || s.end > barCount) e[`sections.${s.key}.endBar`] = `1–${barCount}`;
    else if (s.end < s.start) e[`sections.${s.key}.endBar`] = 'Before start';
  }
  const sorted = parsed.filter((s) => s.start <= s.end).sort((a, b) => a.start - b.start);
  for (let i = 1; i < sorted.length; i++) if (sorted[i].start <= sorted[i - 1].end) e[`sections.${sorted[i].key}.startBar`] = `Overlaps ${sorted[i - 1].name || 'previous'}`;
  for (const t of d.tracks) if (!t.name.trim()) e[`tracks.${t.id}.name`] = 'Name required';
  for (const c of d.cues) {
    const bar = Number(c.bar);
    if (!Number.isInteger(bar) || bar < 1 || bar > barCount) e[`cues.${c.key}.bar`] = `1–${barCount}`;
    if (!c.text.trim()) e[`cues.${c.key}.text`] = 'Text required';
    else if (c.text.length > 200) e[`cues.${c.key}.text`] = 'Max 200 characters';
  }
  return e;
}

function Err({ id, msg }: { id: string; msg?: string }) {
  return msg ? (
    <p id={id} role="alert" className="mt-0.5 text-[10px] font-medium text-danger">
      {msg}
    </p>
  ) : null;
}

function SongSettings({ song }: { song: Song }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { band } = useAppState();
  const [form, setForm] = useState({ title: song.title, bpm: String(song.bpm), ts: song.timeSignature });
  const [err, setErr] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => setForm({ title: song.title, bpm: String(song.bpm), ts: song.timeSignature }), [song.title, song.bpm, song.timeSignature]);
  const save = useMutation({
    mutationFn: () => api<Song>(`/songs/${song.id}`, { method: 'PATCH', body: { title: form.title.trim(), bpm: Number(form.bpm), timeSignature: form.ts } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.song(song.id) });
      qc.invalidateQueries({ queryKey: qk.songs(song.bandId) });
      toast.success('Song details saved');
    },
    onError: (e) => setErr(errorMessage(e)),
  });
  const del = useMutation({
    mutationFn: () => api(`/songs/${song.id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.songs(song.bandId) });
      toast.success(`Deleted “${song.title}”`);
      navigate('/songs');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const dirty = form.title !== song.title || form.bpm !== String(song.bpm) || form.ts !== song.timeSignature;
  return (
    <section className="card p-5" aria-labelledby="song-settings">
      <p className="eyebrow text-[9.5px]">Song</p>
      <h2 id="song-settings" className="mt-[3px] text-[18px] font-extrabold tracking-[-0.02em]">
        Details
      </h2>
      <form
        className="mt-3 flex flex-col gap-3"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const bpm = Number(form.bpm);
          if (!form.title.trim()) return setErr('Title is required');
          if (!Number.isInteger(bpm) || bpm < 20 || bpm > 300) return setErr('BPM must be 20–300');
          if (!/^\d{1,2}\/(1|2|4|8|16)$/.test(form.ts)) return setErr('Time signature like 4/4 or 6/8');
          setErr(null);
          save.mutate();
        }}
      >
        <label className="text-[11px] font-semibold text-ink-2">
          Title
          <Input className="mt-1" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={100} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-[11px] font-semibold text-ink-2">
            BPM
            <Input className="mt-1" inputMode="numeric" value={form.bpm} onChange={(e) => setForm({ ...form, bpm: e.target.value })} />
          </label>
          <label className="text-[11px] font-semibold text-ink-2">
            Time signature
            <Input className="mt-1" value={form.ts} onChange={(e) => setForm({ ...form, ts: e.target.value })} />
          </label>
        </div>
        <p className="text-[10.5px] text-muted">
          {song.barCount} bars{band ? ` · ${band.name}` : ''}
        </p>
        {err && (
          <p role="alert" className="text-[11px] font-medium text-danger">
            {err}
          </p>
        )}
        <div className="flex justify-between">
          <Button size="sm" variant="danger-ghost" onClick={() => setConfirmDelete(true)}>
            Delete song
          </Button>
          <Button size="sm" type="submit" variant="soft" disabled={!dirty || save.isPending}>
            Save details
          </Button>
        </div>
      </form>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete “${song.title}”?`}
        description="This permanently deletes the song with its parts, traces, cues, queue and version history for the whole band. This can’t be undone."
        confirmLabel="Delete song"
        danger
        busy={del.isPending}
        onConfirm={() => del.mutate()}
      />
    </section>
  );
}

export function ArrangementPage() {
  const { currentSongId } = useAppState();
  const songQ = useSong(currentSongId);
  const qc = useQueryClient();
  const trackMix = useEngine((s) => s.trackMix);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [base, setBase] = useState<Draft | null>(null);
  const [label, setLabel] = useState('');
  const [serverError, setServerError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [deletingTrack, setDeletingTrack] = useState<{ id: string; name: string; notes: number } | null>(null);
  usePresencePage('arrangement', currentSongId);
  const deleteTrack = useMutation({
    mutationFn: (id: string) => api(`/songs/${currentSongId}/tracks/${id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      setDeletingTrack(null);
      setBase(null);
      setDraft(null);
      await qc.invalidateQueries({ queryKey: qk.song(currentSongId ?? '') });
      toast.success('Track deleted');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const song = songQ.data;
  const fresh = useMemo(() => (song ? toDraft(song) : null), [song]);
  const dirty = !!draft && !!base && JSON.stringify(strip(draft)) !== JSON.stringify(strip(base));
  const remoteChanged = !!fresh && !!base && JSON.stringify(strip(fresh)) !== JSON.stringify(strip(base));

  useEffect(() => {
    if (fresh && (!draft || !dirty)) {
      setDraft(fresh);
      setBase(fresh);
    }
  }, [fresh]); // eslint-disable-line react-hooks/exhaustive-deps

  const errors = useMemo(() => (draft && song ? validate(draft, song.barCount) : {}), [draft, song]);
  const hasErrors = Object.keys(errors).length > 0;

  const save = useMutation({
    mutationFn: () =>
      api(`/songs/${song!.id}/arrangement`, {
        method: 'PUT',
        body: {
          label: label.trim() || undefined,
          sections: draft!.sections.map((s, order) => ({ name: s.name.trim(), startBar: Number(s.startBar), endBar: Number(s.endBar), order })),
          tracks: draft!.tracks.map((t, order) => ({ id: t.id, name: t.name.trim(), instrument: t.instrument, order })),
          cues: draft!.cues.map((c) => ({ id: c.id, bar: Number(c.bar), text: c.text.trim() })),
        },
      }),
    onSuccess: async () => {
      setLabel('');
      setServerError(null);
      setTouched(false);
      setBase(null);
      setDraft(null);
      await Promise.all([qc.invalidateQueries({ queryKey: qk.song(song!.id) }), qc.invalidateQueries({ queryKey: qk.versions(song!.id) })]);
      toast.success('Arrangement saved as a new version');
    },
    onError: (e) => setServerError(e instanceof ApiError && e.details?.length ? `${e.message}: ${e.details.map((d) => `${d.path} ${d.message}`).join('; ')}` : errorMessage(e)),
  });

  if (songQ.isLoading || (song && !draft)) return <LoadingCard label="Loading arrangement" />;
  if (songQ.error || !song || !draft) return <ErrorState error={songQ.error} onRetry={() => songQ.refetch()} />;

  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });
  const showErr = (key: string) => (touched ? errors[key] : undefined);
  const previewSections = draft.sections
    .map((s) => ({ name: s.name || '…', startBar: Number(s.startBar), endBar: Number(s.endBar) }))
    .filter((s) => Number.isInteger(s.startBar) && Number.isInteger(s.endBar) && s.startBar >= 1 && s.endBar >= s.startBar && s.endBar <= song.barCount);

  return (
    <div className="flex flex-col gap-[23px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Arrangement · {song.title}</p>
          <h1 className="page-title mt-[5px]">Arrangement</h1>
          <p className="mt-[8px] text-[12.5px] text-muted">Edit sections, parts and rehearsal cues. Saving creates a version the whole band can restore.</p>
        </div>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (!hasErrors) save.mutate();
          }}
        >
          {dirty && <span className="text-[11px] font-semibold text-drums">Unsaved changes</span>}
          <label htmlFor="version-label" className="sr-only">
            Version label
          </label>
          <Input id="version-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Version label (optional)" maxLength={80} className="h-[40px] w-full sm:w-[220px]" />
          {dirty && (
            <Button
              variant="ghost"
              onClick={() => {
                setDraft(base);
                setTouched(false);
              }}
            >
              Discard
            </Button>
          )}
          <Button type="submit" variant="primary" disabled={!dirty || save.isPending}>
            {save.isPending ? 'Saving…' : 'Save arrangement'}
          </Button>
        </form>
      </div>

      {remoteChanged && dirty && (
        <div role="status" className="flex items-center gap-3 rounded-[10px] border border-drums/40 bg-drums-soft px-4 py-2.5 text-[12px]">
          <AlertTriangle size={14} className="text-drums" aria-hidden />
          <span className="flex-1">A bandmate saved changes while you were editing.</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setDraft(fresh);
              setBase(fresh);
            }}
          >
            Load their version
          </Button>
        </div>
      )}
      {serverError && (
        <p role="alert" className="rounded-lg bg-danger-50 px-4 py-2.5 text-[12px] font-medium text-danger">
          {serverError}
        </p>
      )}
      {touched && hasErrors && (
        <p role="alert" className="rounded-lg bg-danger-50 px-4 py-2.5 text-[12px] font-medium text-danger">
          Fix the highlighted fields before saving.
        </p>
      )}

      <div className="grid gap-[23px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-[23px]">
          {/* Sections */}
          <section className="card" aria-labelledby="sections-h">
            <div className="flex items-end justify-between px-5 pb-3 pt-5">
              <div>
                <p className="eyebrow text-[9.5px]">Song form</p>
                <h2 id="sections-h" className="mt-[3px] text-[18px] font-extrabold tracking-[-0.02em]">
                  Sections
                </h2>
              </div>
              <Button
                size="sm"
                variant="soft"
                onClick={() => {
                  const last = Math.max(0, ...draft.sections.map((s) => Number(s.endBar) || 0));
                  const start = Math.min(song.barCount, last + 1);
                  set({ sections: [...draft.sections, { key: k(), name: '', startBar: String(start), endBar: String(Math.min(song.barCount, start + 7)) }] });
                }}
              >
                <Plus size={13} aria-hidden /> Add section
              </Button>
            </div>
            <div className="border-t border-line px-5 pb-5 pt-4">
              <SectionRow sections={previewSections} barCount={song.barCount} />
              <div className="mt-4 grid grid-cols-[1fr_68px_68px_36px] gap-x-2 gap-y-1 text-[11px] font-bold uppercase tracking-[0.08em] text-muted sm:grid-cols-[1fr_84px_84px_38px] sm:gap-x-3">
                <span>Name</span>
                <span>Start bar</span>
                <span>End bar</span>
                <span className="sr-only">Actions</span>
              </div>
              <ul>
                {draft.sections.map((s, i) => (
                  <li key={s.key} className="grid grid-cols-[1fr_68px_68px_36px] items-start gap-x-2 py-1.5 sm:grid-cols-[1fr_84px_84px_38px] sm:gap-x-3">
                    {(['name', 'startBar', 'endBar'] as const).map((f) => {
                      const id = `sections.${s.key}.${f}`;
                      const msg = showErr(id);
                      return (
                        <div key={f}>
                          <Input
                            aria-label={`Section ${i + 1} ${f === 'name' ? 'name' : f === 'startBar' ? 'start bar' : 'end bar'}`}
                            value={s[f]}
                            inputMode={f === 'name' ? undefined : 'numeric'}
                            maxLength={f === 'name' ? 40 : 4}
                            onChange={(e) => set({ sections: draft.sections.map((x) => (x.key === s.key ? { ...x, [f]: e.target.value } : x)) })}
                            aria-invalid={!!msg || undefined}
                            aria-describedby={msg ? `${id}-err` : undefined}
                            className="h-9"
                          />
                          <Err id={`${id}-err`} msg={msg} />
                        </div>
                      );
                    })}
                    <Button size="icon" variant="ghost" className="text-muted hover:text-danger" aria-label={`Remove section ${s.name || i + 1}`} onClick={() => set({ sections: draft.sections.filter((x) => x.key !== s.key) })}>
                      <Trash2 size={14} aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
              {draft.sections.length === 0 && <p className="py-3 text-[12px] text-muted">No sections. Add Intro, Verse, Chorus… so traces and trouble spots get readable names.</p>}
            </div>
          </section>

          {/* Tracks */}
          <section className="card" aria-labelledby="tracks-h">
            <div className="flex flex-wrap items-end justify-between gap-3 px-5 pb-3 pt-5">
              <div>
                <p className="eyebrow text-[9.5px]">Parts</p>
                <h2 id="tracks-h" className="mt-[3px] text-[18px] font-extrabold tracking-[-0.02em]">
                  Tracks
                </h2>
              </div>
              <AddTrack songId={song.id} disabled={dirty} />
            </div>
            <ul className="border-t border-line px-5 py-2">
              {draft.tracks.map((t) => {
                const m = trackMix[t.id] ?? { mute: false, solo: false };
                const notes = song.tracks.find((x) => x.id === t.id)?.notes.length ?? 0;
                const id = `tracks.${t.id}.name`;
                return (
                  <li key={t.id} className="flex flex-wrap items-start gap-3 border-b border-line-soft py-2.5 last:border-0">
                    <div className="min-w-[160px] flex-1">
                      <Input
                        aria-label={`Track name`}
                        value={t.name}
                        maxLength={60}
                        onChange={(e) => set({ tracks: draft.tracks.map((x) => (x.id === t.id ? { ...x, name: e.target.value } : x)) })}
                        aria-invalid={!!showErr(id) || undefined}
                        className="h-8"
                      />
                      <Err id={`${id}-err`} msg={showErr(id)} />
                    </div>
                    <InstrumentSelect aria-label={`Instrument for ${t.name}`} className="h-8 w-[150px]" value={t.instrument} onChange={(instrument) => set({ tracks: draft.tracks.map((x) => (x.id === t.id ? { ...x, instrument } : x)) })} />
                    <span className="w-[72px] self-center text-[10.5px] text-muted">{notes} notes</span>
                    <div className="flex gap-1 self-center">
                      <button aria-pressed={m.mute} aria-label={`Mute ${t.name}`} onClick={() => engine.setTrackMix(t.id, { mute: !m.mute })} className={cn('h-7 w-7 rounded border text-[10px] font-bold', m.mute ? 'border-drums bg-drums-soft text-drums' : 'border-line text-muted')}>
                        M
                      </button>
                      <button aria-pressed={m.solo} aria-label={`Solo ${t.name}`} onClick={() => engine.setTrackMix(t.id, { solo: !m.solo })} className={cn('h-7 w-7 rounded border text-[10px] font-bold', m.solo ? 'border-brand bg-brand-50 text-brand' : 'border-line text-muted')}>
                        S
                      </button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-subtle hover:text-danger"
                        aria-label={`Delete track ${t.name}`}
                        disabled={dirty}
                        title={dirty ? 'Save or discard your changes first' : undefined}
                        onClick={() => setDeletingTrack({ id: t.id, name: t.name, notes })}
                      >
                        <Trash2 size={13} aria-hidden />
                      </Button>
                    </div>
                  </li>
                );
              })}
              {draft.tracks.length === 0 && <li className="py-3 text-[12px] text-muted">This song has no tracks.</li>}
            </ul>
          </section>

          {/* Cues */}
          <section className="card" aria-labelledby="cues-h">
            <div className="flex items-end justify-between px-5 pb-3 pt-5">
              <div>
                <p className="eyebrow text-[9.5px]">Pinned to bars</p>
                <h2 id="cues-h" className="mt-[3px] text-[18px] font-extrabold tracking-[-0.02em]">
                  Rehearsal cues
                </h2>
              </div>
              <Button size="sm" variant="soft" onClick={() => set({ cues: [...draft.cues, { key: k(), bar: String(engine.getState().bar), text: '' }] })}>
                <Plus size={13} aria-hidden /> Add cue at bar {engine.getState().bar}
              </Button>
            </div>
            <ul className="border-t border-line px-5 py-2">
              {[...draft.cues]
                .sort((a, b) => Number(a.bar) - Number(b.bar))
                .map((c) => {
                  const barId = `cues.${c.key}.bar`;
                  const textId = `cues.${c.key}.text`;
                  return (
                    <li key={c.key} className="flex flex-wrap items-start gap-2.5 border-b border-line-soft py-2.5 last:border-0 sm:grid sm:grid-cols-[76px_1fr_auto_38px] sm:gap-3">
                      <div className="w-[76px]">
                        <Input aria-label="Cue bar" inputMode="numeric" value={c.bar} maxLength={4} onChange={(e) => set({ cues: draft.cues.map((x) => (x.key === c.key ? { ...x, bar: e.target.value } : x)) })} aria-invalid={!!showErr(barId) || undefined} className="h-9" />
                        <Err id={`${barId}-err`} msg={showErr(barId)} />
                      </div>
                      <div className="min-w-[160px] flex-1">
                        <Input aria-label="Cue text" value={c.text} maxLength={200} placeholder="e.g. Watch Sam for the count-in" onChange={(e) => set({ cues: draft.cues.map((x) => (x.key === c.key ? { ...x, text: e.target.value } : x)) })} aria-invalid={!!showErr(textId) || undefined} className="h-9" />
                        <Err id={`${textId}-err`} msg={showErr(textId)} />
                      </div>
                      <span className="self-center text-[12px] text-muted">{c.author ?? 'You (unsaved)'}</span>
                      <Button size="icon" variant="ghost" className="text-muted hover:text-danger" aria-label={`Remove cue at bar ${c.bar}`} onClick={() => set({ cues: draft.cues.filter((x) => x.key !== c.key) })}>
                        <Trash2 size={14} aria-hidden />
                      </Button>
                    </li>
                  );
                })}
              {draft.cues.length === 0 && <li className="py-3 text-[12px] text-muted">No cues yet. Cues show on every note sheet at their bar.</li>}
            </ul>
          </section>
        </div>

        <div className="flex flex-col gap-[23px]">
          <VersionHistory song={song} dirty={dirty} />
          <SongSettings song={song} />
        </div>
      </div>
      <ConfirmDialog
        open={!!deletingTrack}
        onOpenChange={(o) => !o && setDeletingTrack(null)}
        title={`Delete “${deletingTrack?.name}”?`}
        description={`This removes the part and its ${deletingTrack?.notes ?? 0} notes for the whole band. Earlier versions in history still contain it.`}
        confirmLabel="Delete track"
        danger
        busy={deleteTrack.isPending}
        onConfirm={() => deletingTrack && deleteTrack.mutate(deletingTrack.id)}
      />
    </div>
  );
}

/** Adds an empty part (notes can then be written with Edit notes). */
function AddTrack({ songId, disabled }: { songId: string; disabled: boolean }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [instrument, setInstrument] = useState<Instrument>('OTHER');
  const [err, setErr] = useState<string | null>(null);
  const add = useMutation({
    mutationFn: () => api(`/songs/${songId}/tracks`, { body: { name: name.trim(), instrument, notes: [] } }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.song(songId) });
      toast.success(`Added ${name.trim()}`);
      setOpen(false);
      setName('');
    },
    onError: (e) => setErr(errorMessage(e)),
  });
  if (!open)
    return (
      <Button size="sm" variant="soft" disabled={disabled} title={disabled ? 'Save or discard your changes first' : undefined} onClick={() => setOpen(true)}>
        <Plus size={13} aria-hidden /> Add track
      </Button>
    );
  return (
    <form
      className="flex flex-wrap items-start gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return setErr('Name the track');
        setErr(null);
        add.mutate();
      }}
    >
      <div>
        <Input aria-label="New track name" placeholder="e.g. Vocals" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="h-8 w-[150px]" autoFocus aria-invalid={!!err || undefined} />
        {err && (
          <p role="alert" className="mt-0.5 text-[10px] font-medium text-danger">
            {err}
          </p>
        )}
      </div>
      <InstrumentSelect aria-label="New track instrument" className="h-8 w-[130px]" value={instrument} onChange={setInstrument} />
      <Button size="sm" type="submit" variant="primary" disabled={add.isPending}>
        Add
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
        Cancel
      </Button>
    </form>
  );
}

/** Drop UI-only keys before comparing drafts. */
function strip(d: Draft) {
  return {
    sections: d.sections.map(({ name, startBar, endBar }) => ({ name, startBar, endBar })),
    tracks: d.tracks,
    cues: d.cues.map(({ bar, text, id }) => ({ bar, text, id })),
  };
}
