import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Headphones, Pause, Play, Repeat, Users } from 'lucide-react';
import { toast } from 'sonner';
import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { LogoMark } from '@/components/layout/Logo';
import { MemberShape } from '@/components/music/MemberShape';
import { NoteSheet } from '@/components/music/NoteSheet';
import { Button } from '@/components/ui/button';
import { bandExamples, sampleMembers, sampleSong as song, useSampleMarks, visitor } from '@/features/demo/sampleRoom';
import { PracticeTimeline } from '@/features/practice/PracticeTimeline';
import { LoopControls } from '@/features/practice/LoopControls';
import { TraceComposerForm } from '@/features/practice/TraceComposer';
import { RehearsalLanes } from '@/features/rehearsal/Swimlanes';
import { useAuth } from '@/lib/auth';
import { INSTRUMENTS } from '@/lib/members';
import { pageFor, parseRange, sectionAt } from '@/lib/music';
import type { Trace } from '@/lib/types';
import { cn, formatTime } from '@/lib/utils';

const rehearsal = '/demo?view=rehearsal';
const passagePath = (start: number, end: number, beat?: number) =>
  rehearsal + '&range=' + start + '-' + end + (beat ? '&beat=' + beat : '');
const markedPassage = (bar: number, beat: number) => passagePath(bar, bar, beat);
const reportAudioError = () => toast.error('Playback could not start. Tap Play to try again.');

function SongPlayer() {
  const bar = useEngine(s => s.bar);
  const playing = useEngine(s => s.playing);
  const loading = useEngine(s => s.loadingSamples);
  const seconds = useEngine(s => Math.floor(s.seconds));
  const duration = useEngine(s => s.durationSec);
  const section = sectionAt(song.sections, bar);
  return <section aria-label="Song playback" className="rounded-2xl bg-navy p-5 text-white sm:p-7">
    <p className="text-sm font-medium text-white/75">The Paper Suns · Sample band</p>
    <div className="mt-1 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{song.title}</h1>
        <p className="mt-1 text-sm text-white/75">{song.bpm} BPM · {song.timeSignature}</p>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" onClick={() => void engine.toggle().catch(reportAudioError)}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-5 font-semibold text-navy">
          {playing || loading ? <Pause size={17} aria-hidden /> : <Play size={17} aria-hidden />}
          {loading ? 'Cancel loading' : playing ? 'Pause' : 'Play'}
        </button>
        <div className="text-sm"><p className="font-semibold">{section?.name} · Bar {bar}</p>
          <p className="font-mono text-xs tabular-nums text-white/75">{formatTime(seconds)} / {formatTime(duration)}</p>
        </div>
      </div>
    </div>
  </section>;
}

function SampleSheet({ traces }: { traces: Trace[] }) {
  const [trackId, setTrackId] = useState<string>(song.tracks[0].id);
  const track = song.tracks.find(t => t.id === trackId)!;
  const position = useEngine(s => s.positionQ);
  const bar = useEngine(s => s.bar);
  const loop = useEngine(s => s.loop);
  const page = pageFor(bar, song.barCount, 4);
  const markers = useMemo(() => traces.filter(t => t.userId === sampleMembers.find(m => m.instrument === track.instrument)?.userId)
    .map(t => ({ id: t.id, bar: t.bar, beat: t.beat, instrument: track.instrument, label: t.note || 'Practice mark' })), [traces, track]);
  return <section className="card min-w-0 p-4 sm:p-6" aria-label="Sample sheet music">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-bold">Sheet music <span className="ml-1 text-sm font-normal text-muted">Bars {page.start}–{page.end}</span></h2>
      <select aria-label="Instrument part" value={trackId} onChange={e => setTrackId(e.target.value)}
        className="min-h-11 rounded-lg border border-line bg-card px-3 text-sm font-semibold">
        {song.tracks.map(t => <option value={t.id} key={t.id}>{t.name}</option>)}
      </select>
    </div>
    <NoteSheet notes={track.notes} instrument={track.instrument} startBar={page.start} endBar={page.end}
      currentBar={bar} playbackPositionQ={position} loop={loop} markers={markers} timeSignature={song.timeSignature}
      beatsPerBar={4} onBarClick={b => engine.seekToBar(b)} ariaLabel={track.name + ' sheet music'} />
  </section>;
}

function TraceList({ traces, onShare, showLoop, editingId }: {
  traces: Trace[]; onShare?: (t: Trace) => void; showLoop?: boolean; editingId?: string;
}) {
  const loop = useEngine(s => s.loop);
  return <ul className="mt-3 divide-y divide-line-soft">
    {traces.map(t => {
      const instrument = sampleMembers.find(m => m.userId === t.userId)!.instrument;
      const inLoop = loop?.startBar === t.bar && loop.endBar === t.bar;
      return <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
        <div className="min-w-0 flex-1 basis-48">
          <div className="flex flex-wrap items-center gap-x-2 text-sm">
            <MemberShape instrument={instrument} /><strong>{t.userId === visitor.id ? 'You' : t.user.displayName}</strong>
            <span className="text-muted">{INSTRUMENTS[instrument].label}</span>
            <button className="min-h-10 rounded font-semibold text-brand-700 underline-offset-2 hover:underline" onClick={() => engine.seekToTrace(t.bar, t.beat)}>
              Bar {t.bar}, beat {t.beat}
            </button>
          </div>
          <p className="break-words text-[15px]">{t.note || 'Marked for another pass'}</p>
        </div>
        {showLoop && <Button onClick={() => inLoop ? engine.stopLoop() : void engine.loopRange(t.bar, t.bar).catch(reportAudioError)}>
          <Repeat size={15} aria-hidden />{inLoop ? 'Stop loop' : 'Loop bar ' + t.bar}
        </Button>}
        {onShare && editingId === t.id && <span className="text-sm text-muted">{t.isShared ? 'Shared with band' : 'Private'}</span>}
        {onShare && editingId !== t.id && <Button variant={t.isShared ? 'ghost' : 'soft'} aria-pressed={t.isShared} onClick={() => onShare(t)}>
          {t.isShared ? 'Make private' : 'Share with band'}</Button>}
      </li>;
    })}
  </ul>;
}

export default function DemoPage() {
  const { status } = useAuth();
  const [params] = useSearchParams();
  const isRehearsal = params.get('view') === 'rehearsal';
  const range = isRehearsal ? parseRange(params.get('range') ?? undefined, song.barCount) : null;
  const start = range?.start;
  const beat = Math.max(1, Math.min(4, Math.trunc(Number(params.get('beat'))) || 1));
  const { marks, createTrace, updateTrace } = useSampleMarks();
  const [editingId, setEditingId] = useState<string>();
  const createMark = useCallback(async (fields: Parameters<typeof createTrace>[0]) => {
    const saved = await createTrace(fields);
    setEditingId(saved.id);
    return saved;
  }, [createTrace]);
  useEffect(() => {
    if (isRehearsal) setEditingId(undefined);
  }, [isRehearsal]);
  const shared = useMemo(() => [...marks.filter(t => t.isShared), ...bandExamples], [marks]);
  const visible = range ? shared.filter(t => t.bar >= range.start && t.bar <= range.end) : shared;

  useEffect(() => {
    engine.load(song);
    engine.setMyInstrument('GUITAR');
    engine.seekToBar(57);
    return () => engine.unload(song.id);
  }, []);
  useEffect(() => {
    if (start !== undefined) engine.seekToTrace(start, beat);
  }, [start, beat]);

  return <div className="mx-auto max-w-5xl px-4 pb-12 sm:px-8">
    <header className="flex flex-wrap items-center justify-between gap-2 py-4 sm:py-5">
      <Link to="/demo" className="inline-flex items-center gap-2 font-bold tracking-tight"><LogoMark />Practice Trace</Link>
      <div className="flex items-center gap-3 text-sm">
        <span className="text-muted">Interactive demo</span>
        <Button asChild size="sm"><Link to={status === 'authed' ? '/songs' : '/login'}>{status === 'authed' ? 'My workspace' : 'Sign in'}</Link></Button>
      </div>
    </header>
    <main className="space-y-4">
      <SongPlayer />
      <nav aria-label="Sample workspace" className="flex gap-5 border-b border-line">
        {([{ label: 'Solo practice', path: '/demo', active: !isRehearsal, Icon: Headphones },
           { label: 'Band rehearsal', path: rehearsal, active: isRehearsal, Icon: Users }]).map(({ label, path, active, Icon }) =>
          <Link key={path} to={path} aria-current={active ? 'page' : undefined}
            className={cn('inline-flex min-h-12 items-center gap-2 border-b-2 px-1 text-sm font-semibold',
              active ? 'border-brand text-brand-700' : 'border-transparent text-muted')}>
            <Icon size={16} aria-hidden />{label}
          </Link>)}
      </nav>
      <p className="text-sm text-muted">{isRehearsal ? 'Open a shared mark to hear the passage your bandmate meant.' : 'Try Maya’s guitar part. Mark a tricky bar, add a note, then share it with the sample band.'} Your marks stay in this tab.</p>
      {isRehearsal ? <>
        <section className="card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{range ? (range.start === range.end ? 'Rehearsing bar ' + range.start : 'Rehearsing bars ' + range.start + '–' + range.end) : 'Shared rehearsal notes'}</h2>
            {range && <Button asChild variant="link"><Link to={rehearsal}>All shared notes</Link></Button>}
          </div>
          {visible.length ? <TraceList traces={visible} showLoop /> : <p className="mt-3 text-sm text-muted">No shared marks in this passage yet.</p>}
        </section>
        <section className="card min-w-0 p-4 sm:p-6">
          <h2 className="mb-3 font-bold">Practice by musician</h2>
          <RehearsalLanes members={sampleMembers} traces={shared} viewerId={visitor.id} passagePath={passagePath}
            sections={song.sections} barCount={song.barCount} timeSignature={song.timeSignature} />
        </section>
      </> : <>
        <TraceComposerForm song={song} createTrace={createMark} updateTrace={updateTrace} rehearsalLink={markedPassage} />
        <section className="card min-w-0 p-4 sm:p-6">
          <h2 className="mb-3 font-bold">Song timeline</h2>
          <PracticeTimeline barCount={song.barCount} sections={song.sections} traces={marks} timeSignature={song.timeSignature} />
          <details className="mt-3"><summary className="cursor-pointer py-2 text-sm font-semibold text-brand-700">Practice a loop</summary>
            <LoopControls sections={song.sections} barCount={song.barCount} />
          </details>
        </section>
        <section className="card p-4 sm:p-6"><h2 className="font-bold">My traces</h2>
          <TraceList traces={marks} editingId={editingId} onShare={t => void updateTrace({ id: t.id, isShared: !t.isShared })} />
        </section>
      </>}
      <SampleSheet traces={isRehearsal ? shared : marks} />
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-4 text-sm text-muted">
        <span>Sign in to create or join your own band.</span>
        <Button asChild><Link to="/bands">Create or join a band</Link></Button>
      </footer>
    </main>
  </div>;
}
