import { useState } from 'react';
import { Headphones } from 'lucide-react';
import { toast } from 'sonner';
import { engine, type MixMode } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { ConfirmDialog } from '@/components/ui/confirm';
import { MemberShape } from '@/components/music/MemberShape';
import type { Track } from '@/lib/types';
import { cn } from '@/lib/utils';

const SPEEDS = [50, 60, 70, 75, 80, 90, 100, 110, 125, 150];
const MIX_LABEL: Record<MixMode, string> = { full: 'Full band', mine: 'My instrument louder', reference: 'Reference recording only' };
const MIX_SHORT: Record<MixMode, string> = { full: 'full band', mine: 'my instrument louder', reference: 'reference only' };

export function speedLabel(p: number) {
  return p === 100 ? 'Original · 100%' : `${p < 100 ? 'Slower' : 'Faster'} · ${p}%`;
}

/** Speed, "What you hear", lead-in, per-track mute/solo/isolate, and demo reset. */
export function SettingsPopover({ tracks, onResetTraces, privateCount }: { tracks: Track[]; onResetTraces: () => Promise<void>; privateCount: number }) {
  const tempo = useEngine((s) => s.tempoPercent);
  const mix = useEngine((s) => s.mix);
  const leadIn = useEngine((s) => s.leadIn);
  const trackMix = useEngine((s) => s.trackMix);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const soloed = Object.entries(trackMix).filter(([, m]) => m.solo).map(([id]) => id);

  const summary = `${tempo === 100 ? 'Original speed' : `${tempo}% speed`} · ${MIX_SHORT[mix]} · ${leadIn ? '1-bar lead-in' : 'no lead-in'}`;

  return (
    <>
      <Popover>
        <PopoverTrigger asChild>
          <Button size="lg" variant="outline">Practice settings</Button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(320px,calc(100vw-2rem))] p-4" aria-label="Practice settings">
          <div className="flex flex-col gap-3.5">
            <div>
              <label className="mb-1.5 block text-[12.5px] font-semibold text-ink-2" id="speed-label">
                Speed
              </label>
              <Select value={SPEEDS.includes(tempo) ? String(tempo) : 'custom'} onValueChange={(v) => v !== 'custom' && engine.setTempoPercent(Number(v))}>
                <SelectTrigger aria-labelledby="speed-label" className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SPEEDS.map((s) => (
                    <SelectItem key={s} value={String(s)}>
                      {speedLabel(s)}
                    </SelectItem>
                  ))}
                  {!SPEEDS.includes(tempo) && <SelectItem value="custom">Custom · {tempo}%</SelectItem>}
                </SelectContent>
              </Select>
              <div className="mt-2.5 flex items-center gap-3">
                <span className="font-mono text-[11.5px] text-muted">50%</span>
                <Slider min={50} max={150} step={1} value={[tempo]} onValueChange={([v]) => engine.setTempoPercent(v)} thumbLabel="Playback speed" aria-valuetext={`${tempo} percent`} />
                <span className="font-mono text-[11.5px] text-muted">150%</span>
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-[12.5px] font-semibold text-ink-2" id="mix-label">
                What you hear
              </label>
              <Select value={mix} onValueChange={(v) => engine.setMix(v as MixMode)}>
                <SelectTrigger aria-labelledby="mix-label" className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(MIX_LABEL) as MixMode[]).map((m) => (
                    <SelectItem key={m} value={m}>
                      {MIX_LABEL[m]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="flex min-h-[36px] cursor-pointer items-center justify-between text-[13px] font-semibold text-ink-2">
              Count-in (1 bar)
              <Switch checked={leadIn} onCheckedChange={(v) => engine.setLeadIn(v)} aria-label="One bar count-in before playback" />
            </label>
            {tracks.length > 0 && (
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-2">
                  <Headphones size={14} aria-hidden /> Tracks
                </p>
                <ul className="flex flex-col gap-1.5">
                  {tracks.map((t) => {
                    const m = trackMix[t.id] ?? { mute: false, solo: false };
                    const isolated = soloed.length === 1 && soloed[0] === t.id;
                    return (
                      <li key={t.id} className="flex items-center gap-2">
                        <MemberShape instrument={t.instrument} size={13} />
                        <span className="flex-1 truncate text-[13px]">{t.name}</span>
                        <button
                          aria-pressed={m.mute}
                          aria-label={`Mute ${t.name}`}
                          onClick={() => engine.setTrackMix(t.id, { mute: !m.mute })}
                          className={cn('h-8 w-8 rounded border text-[12px] font-bold', m.mute ? 'border-drums bg-drums-soft text-drums' : 'border-line text-muted')}
                        >
                          M
                        </button>
                        <button
                          aria-pressed={m.solo}
                          aria-label={`Solo ${t.name}`}
                          onClick={() => engine.setTrackMix(t.id, { solo: !m.solo })}
                          className={cn('h-8 w-8 rounded border text-[12px] font-bold', m.solo ? 'border-brand bg-brand-50 text-brand-700' : 'border-line text-muted')}
                        >
                          S
                        </button>
                        <button
                          aria-pressed={isolated}
                          aria-label={`Isolate ${t.name}`}
                          onClick={() => engine.isolate(isolated ? null : t.id)}
                          className={cn('h-8 rounded border px-2 text-[12px] font-semibold', isolated ? 'border-brand bg-brand text-white' : 'border-line text-muted')}
                        >
                          Isolate
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            <p className="text-[12px] text-muted" aria-live="polite">
              {summary}
            </p>
            <div className="border-t border-line pt-3">
              <button className="text-[13px] font-bold text-ink hover:text-danger" onClick={() => setConfirm(true)}>
                Reset practice data
              </button>
            </div>
          </div>
        </PopoverContent>
      </Popover>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Reset practice data?"
        description={`Resets speed, mix, count-in and track mutes to defaults${privateCount ? ` and deletes your ${privateCount} private ${privateCount === 1 ? 'trace' : 'traces'} on this song` : ''}. Shared traces are kept.`}
        confirmLabel="Reset"
        danger
        busy={busy}
        onConfirm={async () => {
          setBusy(true);
          try {
            engine.resetMix();
            await onResetTraces();
            toast.success('Practice data reset');
            setConfirm(false);
          } finally {
            setBusy(false);
          }
        }}
      />
    </>
  );
}
