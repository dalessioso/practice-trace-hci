import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Mic } from 'lucide-react';
import { api, API_URL, errorMessage } from '@/lib/api';
import { useAppState } from '@/lib/appState';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { sectionAt } from '@/lib/music';
import { INSTRUMENTS } from '@/lib/members';
import type { Song, Instrument } from '@/lib/types';

type Take = {
  id: string;
  durationMs: number;
  instrument: Instrument;
  sectionName: string;
  bar: number;
};
type Draft = { audio: Blob; bar: number; durationMs: number };
const seconds = (ms: number) => Math.floor(ms / 1000);
function Player({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);
  return <audio controls src={url || undefined} className="max-w-full" />;
}

export function PracticeTakes({
  song,
  instrument,
  bar,
  onSaved,
}: {
  song: Song;
  instrument: Instrument;
  bar: number;
  onSaved: () => void;
}) {
  const path = '/songs/' + song.id + '/takes';
  const { token } = useAuth();
  const { membership } = useAppState();
  const qc = useQueryClient();
  const takes = useQuery({
    queryKey: ['takes', song.id, membership?.userId],
    queryFn: () => api<Take[]>(path),
  });
  const [phase, setPhase] = useState<'idle' | 'requesting' | 'recording' | 'saving'>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [startBar, setStartBar] = useState(bar);
  const [problem, setProblem] = useState('');
  const [playback, setPlayback] = useState<{ id: string; blob: Blob } | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const r = recorder.current;
      if (r && r.state !== 'inactive') r.stop();
      r?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function start() {
    setProblem('');
    setPhase('requesting');
    let stream: MediaStream | undefined;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined')
        throw Error('Microphone recording requires HTTPS or localhost and a supported browser.');
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) =>
        MediaRecorder.isTypeSupported(t),
      );
      if (!mimeType) throw Error('This browser has no supported audio recording format.');
      const r = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 96000 });
      const chunks: Blob[] = [];
      recorder.current = r;
      setStartBar(bar);
      setElapsed(0);
      const time = performance.now();
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.start(500);
      setPhase('recording');
      const timer = window.setInterval(() => {
        const ms = performance.now() - time;
        if (alive.current) setElapsed(ms);
        if (ms >= 120000 && r.state === 'recording') r.stop();
      }, 200);
      r.onstop = () => {
        clearInterval(timer);
        r.stream.getTracks().forEach((t) => t.stop());
        recorder.current = null;
        if (!alive.current) return;
        setPhase('idle');
        if (chunks.length)
          setDraft({
            bar,
            durationMs: Math.min(120000, Math.round(performance.now() - time)),
            audio: new Blob(chunks, { type: r.mimeType }),
          });
        else setProblem('No audio was captured. Check your microphone and try again.');
      };
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      if (alive.current) {
        setProblem(errorMessage(e));
        setPhase('idle');
      }
    }
  }

  async function save() {
    if (!draft) return;
    setPhase('saving');
    setProblem('');
    const form = new FormData();
    form.set('audio', draft.audio, 'take');
    form.set('bar', String(draft.bar));
    form.set('durationMs', String(draft.durationMs));
    try {
      await api(path, { form });
      setDraft(null);
      await qc.invalidateQueries({ queryKey: ['takes', song.id] });
      onSaved();
    } catch (e) {
      setProblem(errorMessage(e));
    } finally {
      setPhase('idle');
    }
  }

  async function listen(id: string) {
    try {
      const res = await fetch(API_URL + '/api' + path + '/' + id + '/audio', {
        headers: { Authorization: 'Bearer ' + token },
      });
      if (!res.ok) throw Error('Could not load this take.');
      setPlayback({ id, blob: await res.blob() });
      setProblem('');
    } catch (e) {
      setProblem(errorMessage(e));
    }
  }
  const at = draft?.bar ?? (phase === 'recording' ? startBar : bar);
  return (
    <section className="card p-5" aria-label="Practice recordings">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[17px] font-bold tracking-[-0.015em] text-ink">Practice recordings</h3>
          <p className="mt-0.5 text-[13px] text-muted tabular-nums">
            Private · {INSTRUMENTS[instrument].label} · {sectionAt(song.sections, at)?.name ?? song.title} · Bar {at}
          </p>
        </div>
        {!draft &&
          (phase === 'recording' ? (
            <Button size="lg" variant="danger" onClick={() => recorder.current?.stop()}>
              Stop recording · {seconds(elapsed)}s
            </Button>
          ) : (
            <Button size="lg" variant="outline" disabled={phase !== 'idle'} onClick={start}>
              <Mic size={16} aria-hidden />
              {phase === 'requesting' ? 'Waiting for microphone…' : 'Record take'}
            </Button>
          ))}
      </div>
      {draft && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg bg-page p-3">
          <Player blob={draft.audio} />
          <Button size="lg" variant="primary" disabled={phase === 'saving'} onClick={save}>
            {phase === 'saving' ? 'Saving…' : 'Save take and mark bar'}
          </Button>
          <Button size="lg" variant="ghost" disabled={phase === 'saving'} onClick={() => setDraft(null)}>
            Discard take
          </Button>
        </div>
      )}
      {problem && (
        <p role="alert" className="mt-3 text-[13px] font-medium text-danger">
          {problem}
        </p>
      )}
      {takes.error && (
        <button className="mt-2 text-[13px] font-semibold text-brand hover:underline" onClick={() => takes.refetch()}>
          Couldn’t load takes · Retry
        </button>
      )}
      {!!takes.data?.length && (
        <details className="mt-4 border-t border-line pt-3">
          <summary className="flex min-h-[44px] cursor-pointer items-center text-[13.5px] font-semibold text-ink">
            My recordings ({takes.data.length})
          </summary>
          <ul className="mt-2 space-y-2.5">
            {takes.data.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line-soft bg-page px-3 py-2 text-[13px]">
                <span className="font-medium text-ink-2 tabular-nums">
                  {INSTRUMENTS[t.instrument].label} · {t.sectionName} · Bar {t.bar} · {seconds(t.durationMs)}s
                </span>
                {playback?.id === t.id ? (
                  <Player blob={playback.blob} />
                ) : (
                  <Button size="lg" variant="soft" onClick={() => listen(t.id)}>
                    Listen to take
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
