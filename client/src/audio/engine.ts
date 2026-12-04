/**
 * AudioEngine — a single Tone.js transport shared by the whole app.
 *
 * - Every track is a Tone.Part scheduled in transport ticks, so tempo changes keep notes
 *   locked to the bar grid.
 * - Measure-based looping uses Transport.loopStart/loopEnd in bars.
 * - Mix: per-track Tone.Channel (mute/solo) + "What you hear" mode gains.
 * - Loop queue: counts Transport "loop" events and advances through items.
 *
 * UI reads state with `useEngine(selector)` (useSyncExternalStore).
 */
import * as Tone from 'tone';
import type { Instrument, Note, QueueItem } from '@/lib/types';
import { parseTimeSignature } from '@/lib/music';

export type MixMode = 'full' | 'mine' | 'reference';

export type EngineSong = {
  id: string;
  title: string;
  bpm: number;
  timeSignature: string;
  barCount: number;
  tracks: { id: string; name: string; instrument: Instrument; notes: Note[] }[];
};

export type TrackMix = { mute: boolean; solo: boolean };

export type QueueRun = { items: QueueItem[]; index: number; rep: number } | null;

export type EngineState = {
  ready: boolean;
  songId: string | null;
  playing: boolean;
  /** Position in quarter notes from song start (float). */
  positionQ: number;
  bar: number;
  beat: number;
  /** Song-time seconds at the original tempo (what the scrubber shows). */
  seconds: number;
  durationSec: number;
  loop: { startBar: number; endBar: number; band?: boolean; origin?: 'me' | 'remote' } | null;
  tempoPercent: number;
  mix: MixMode;
  myInstrument: Instrument | null;
  trackMix: Record<string, TrackMix>;
  leadIn: boolean;
  queue: QueueRun;
  countingIn: boolean;
  /** True while sampled instruments are still downloading after Play was pressed. */
  loadingSamples: boolean;
};

type Voice = { trigger: (note: Note, time: number, durSec: number) => void; dispose: () => void };

const initial: EngineState = {
  ready: false,
  songId: null,
  playing: false,
  positionQ: 0,
  bar: 1,
  beat: 1,
  seconds: 0,
  durationSec: 0,
  loop: null,
  tempoPercent: 100,
  mix: 'full',
  myInstrument: null,
  trackMix: {},
  leadIn: false,
  queue: null,
  countingIn: false,
  loadingSamples: false,
};

function makeSynthVoice(instrument: Instrument, out: Tone.ToneAudioNode): Voice {
  switch (instrument) {
    case 'BASS': {
      const synth = new Tone.MonoSynth({
        oscillator: { type: 'sawtooth' },
        filter: { Q: 2, type: 'lowpass', rolloff: -24 },
        envelope: { attack: 0.005, decay: 0.2, sustain: 0.6, release: 0.2 },
        filterEnvelope: { attack: 0.005, decay: 0.15, sustain: 0.3, baseFrequency: 120, octaves: 2.2 },
        volume: -10,
      }).connect(out);
      return {
        trigger: (n, t, d) => synth.triggerAttackRelease(Tone.Frequency(n.midi, 'midi').toFrequency(), d, t, n.velocity),
        dispose: () => synth.dispose(),
      };
    }
    case 'DRUMS': {
      const kick = new Tone.MembraneSynth({ pitchDecay: 0.03, octaves: 6, volume: -6 }).connect(out);
      const snare = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.16, sustain: 0 }, volume: -14 }).connect(out);
      const hatFilter = new Tone.Filter(8000, 'highpass').connect(out);
      const hat = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.04, sustain: 0 }, volume: -22 }).connect(hatFilter);
      const crash = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.002, decay: 0.9, sustain: 0 }, volume: -24 }).connect(hatFilter);
      return {
        trigger: (n, t) => {
          if (n.midi === 35 || n.midi === 36) kick.triggerAttackRelease('C1', '8n', t, n.velocity);
          else if (n.midi === 38 || n.midi === 40 || n.midi === 37) snare.triggerAttackRelease('16n', t, n.velocity);
          else if (n.midi === 49 || n.midi === 57 || n.midi === 51) crash.triggerAttackRelease('2n', t, n.velocity);
          else hat.triggerAttackRelease('32n', t, n.velocity);
        },
        dispose: () => [kick, snare, hat, crash, hatFilter].forEach((x) => x.dispose()),
      };
    }
    case 'KEYS': {
      const synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'fatsine', count: 2, spread: 12 },
        envelope: { attack: 0.02, decay: 0.3, sustain: 0.5, release: 0.8 },
        volume: -16,
      }).connect(out);
      synth.maxPolyphony = 16;
      return {
        trigger: (n, t, d) => synth.triggerAttackRelease(Tone.Frequency(n.midi, 'midi').toFrequency(), d, t, n.velocity),
        dispose: () => synth.dispose(),
      };
    }
    default: {
      // GUITAR / OTHER: plucky triangle
      const synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'fattriangle', count: 2, spread: 8 },
        envelope: { attack: 0.003, decay: 0.25, sustain: 0.15, release: 0.4 },
        volume: -12,
      }).connect(out);
      synth.maxPolyphony = 12;
      return {
        trigger: (n, t, d) => synth.triggerAttackRelease(Tone.Frequency(n.midi, 'midi').toFrequency(), d, t, n.velocity),
        dispose: () => synth.dispose(),
      };
    }
  }
}


/**
 * Sampled instruments (loaded once per page and shared by every track).
 * Piano + drums: Tone.js sample library (Salamander Grand Piano, CC-BY 3.0).
 * Guitar + bass: nbrosowsky/tonejs-instruments (CC-BY 3.0). See CREDITS.md.
 */
type BankKey = 'piano' | 'guitar' | 'bass' | 'drums';
const BANKS: Record<BankKey, { baseUrl: string; urls: Record<string, string> }> = {
  piano: {
    baseUrl: 'https://tonejs.github.io/audio/salamander/',
    urls: Object.fromEntries(
      ['A1', 'C2', 'D#2', 'F#2', 'A2', 'C3', 'D#3', 'F#3', 'A3', 'C4', 'D#4', 'F#4', 'A4', 'C5', 'D#5', 'F#5', 'A5', 'C6'].map((n) => [n, `${n.replace('#', 's')}.mp3`]),
    ),
  },
  guitar: {
    baseUrl: 'https://nbrosowsky.github.io/tonejs-instruments/samples/guitar-electric/',
    urls: Object.fromEntries(
      ['A2', 'C3', 'D#3', 'F#3', 'A3', 'C4', 'D#4', 'F#4', 'A4', 'C5', 'D#5', 'F#5', 'A5', 'C6'].map((n) => [n, `${n.replace('#', 's')}.mp3`]),
    ),
  },
  bass: {
    baseUrl: 'https://nbrosowsky.github.io/tonejs-instruments/samples/bass-electric/',
    urls: Object.fromEntries(['A#1', 'C#2', 'E2', 'G2', 'A#2', 'C#3', 'E3', 'G3', 'A#3', 'C#4'].map((n) => [n, `${n.replace('#', 's')}.mp3`])),
  },
  drums: {
    baseUrl: 'https://tonejs.github.io/audio/drum-samples/acoustic-kit/',
    urls: { kick: 'kick.mp3', snare: 'snare.mp3', hihat: 'hihat.mp3', tom1: 'tom1.mp3' },
  },
};

const bankFor = (i: Instrument): BankKey => (i === 'GUITAR' ? 'guitar' : i === 'BASS' ? 'bass' : i === 'DRUMS' ? 'drums' : 'piano');

const bankCache = new Map<BankKey, Promise<Record<string, Tone.ToneAudioBuffer>>>();

/** Downloads a sample bank once; later calls share the same promise. */
function loadBank(key: BankKey) {
  let p = bankCache.get(key);
  if (!p) {
    const def = BANKS[key];
    p = new Promise((resolve, reject) => {
      const buffers = new Tone.ToneAudioBuffers({
        urls: def.urls,
        baseUrl: def.baseUrl,
        onload: () => resolve(Object.fromEntries(Object.keys(def.urls).map((n) => [n, buffers.get(n)]))),
        onerror: (e) => reject(e),
      });
    });
    p.catch(() => bankCache.delete(key)); // allow a retry on the next load
    bankCache.set(key, p);
  }
  return p;
}

/** Uses real samples once loaded; plays the synth voice until then (or if loading fails). */
function makeVoice(instrument: Instrument, out: Tone.ToneAudioNode): Voice {
  const fallback = makeSynthVoice(instrument, out);
  let sampled: Voice | null = null;
  let disposed = false;
  const key = bankFor(instrument);
  loadBank(key)
    .then((buffers) => {
      if (disposed) return;
      if (key === 'drums') {
        const players = new Tone.Players(buffers).connect(out);
        players.volume.value = -4;
        sampled = {
          trigger: (n, t) => {
            const isKick = n.midi === 35 || n.midi === 36;
            const isSnare = n.midi === 37 || n.midi === 38 || n.midi === 40;
            const isTom = [41, 43, 45, 47, 48, 50].includes(n.midi);
            const isCrash = n.midi === 49 || n.midi === 57;
            if (isCrash) fallback.trigger(n, t, 1); // keep the noise cymbal for crashes
            else players.player(isKick ? 'kick' : isSnare ? 'snare' : isTom ? 'tom1' : 'hihat').start(t);
          },
          dispose: () => players.dispose(),
        };
      } else {
        const sampler = new Tone.Sampler({ urls: buffers, release: key === 'piano' ? 1.2 : 0.4 }).connect(out);
        sampler.volume.value = key === 'piano' ? -8 : key === 'bass' ? -4 : -6;
        sampled = {
          trigger: (n, t, d) => sampler.triggerAttackRelease(Tone.Frequency(n.midi, 'midi').toFrequency(), d, t, n.velocity),
          dispose: () => sampler.dispose(),
        };
      }
    })
    .catch(() => {
      /* stay on synths */
    });
  return {
    trigger: (n, t, d) => (sampled ?? fallback).trigger(n, t, d),
    dispose: () => {
      disposed = true;
      fallback.dispose();
      (sampled as Voice | null)?.dispose();
    },
  };
}

class AudioEngine {
  private state: EngineState = initial;
  private listeners = new Set<() => void>();
  private song: EngineSong | null = null;
  private tracks = new Map<string, { part: Tone.Part; channel: Tone.Channel; voice: Voice; instrument: Instrument }>();
  private master: Tone.Gain | null = null;
  private reverb: Tone.Freeverb | null = null;
  private raf = 0;
  private loopListenerAttached = false;
  private click: Tone.Synth | null = null;

  // ---------- store ----------
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getState = () => this.state;
  private set(patch: Partial<EngineState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  private get transport() {
    return Tone.getTransport();
  }

  private get quarterPerBar() {
    return this.song ? parseTimeSignature(this.song.timeSignature).quarterPerBar : 4;
  }

  private get beatsPerBar() {
    return this.song ? parseTimeSignature(this.song.timeSignature).beatsPerBar : 4;
  }

  private barToTicks(bar: number) {
    return Math.round((bar - 1) * this.quarterPerBar * this.transport.PPQ);
  }

  private ensureGraph() {
    if (this.master) return;
    this.reverb = new Tone.Freeverb({ roomSize: 0.72, dampening: 3200, wet: 0 }).toDestination();
    this.master = new Tone.Gain(0.9).connect(this.reverb);
    this.click = new Tone.Synth({ oscillator: { type: 'square' }, envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 }, volume: -14 }).toDestination();
  }

  // ---------- loading ----------
  /** Loads (or reloads after edits) a song's tracks onto the transport. Keeps the position. */
  load(song: EngineSong) {
    this.ensureGraph();
    const sameSong = this.song?.id === song.id;
    this.song = song;
    const transport = this.transport;
    const pct = sameSong ? this.state.tempoPercent : 100;
    transport.bpm.value = (song.bpm * pct) / 100;
    const { beatsPerBar, beatUnit } = parseTimeSignature(song.timeSignature);
    transport.timeSignature = [beatsPerBar, beatUnit];

    this.tracks.forEach((t) => {
      t.part.dispose();
      t.voice.dispose();
      t.channel.dispose();
    });
    this.tracks.clear();

    const ppq = transport.PPQ;
    const qpb = this.quarterPerBar;
    const trackMix: Record<string, TrackMix> = {};
    for (const track of song.tracks) {
      const channel = new Tone.Channel().connect(this.master!);
      const voice = makeVoice(track.instrument, channel);
      const events = track.notes.map((n) => ({
        time: `${Math.round(((n.bar - 1) * qpb + n.beat) * ppq)}i`,
        note: n,
      }));
      const part = new Tone.Part((time, ev: { note: Note }) => {
        const durSec = Tone.Ticks(Math.round(ev.note.duration * ppq)).toSeconds();
        voice.trigger(ev.note, time, Math.max(0.03, durSec * 0.95));
      }, events).start(0);
      this.tracks.set(track.id, { part, channel, voice, instrument: track.instrument });
      trackMix[track.id] = (sameSong && this.state.trackMix[track.id]) || { mute: false, solo: false };
    }

    for (const key of new Set(song.tracks.map((t) => bankFor(t.instrument)))) void loadBank(key).catch(() => null);

    const durationSec = (song.barCount * qpb * 60) / song.bpm;
    if (!sameSong) {
      this.stopQueue();
      this.clearLoop();
      transport.stop();
      transport.ticks = 0;
    }
    this.set({
      ready: true,
      songId: song.id,
      durationSec,
      trackMix,
      tempoPercent: pct,
      ...(sameSong ? {} : { playing: false, loop: null }),
    });
    this.applyMix();
    this.syncPosition();
  }

  // ---------- transport ----------
  async play() {
    if (!this.song) return;
    await Tone.start();
    if (this.state.playing || this.state.countingIn || this.state.loadingSamples) return;
    // First play: give the sampled instruments a moment to download (falls back to synths after 6s).
    const banks = [...new Set(this.song.tracks.map((t) => bankFor(t.instrument)))];
    let allLoaded = false;
    const pending = Promise.all(banks.map((b) => loadBank(b).catch(() => null))).then(() => (allLoaded = true));
    await new Promise((r) => setTimeout(r, 0));
    if (!allLoaded) {
      this.set({ loadingSamples: true });
      await Promise.race([pending, new Promise((r) => setTimeout(r, 6000))]);
      this.set({ loadingSamples: false });
      await new Promise((r) => setTimeout(r, 0)); // let voices swap to samples
    }
    const transport = this.transport;
    // At song end with no loop, restart from the top.
    if (!this.state.loop && this.state.bar > this.song.barCount) transport.ticks = 0;
    if (this.state.leadIn) {
      const beatSec = 60 / transport.bpm.value / (this.quarterPerBar / this.beatsPerBar);
      const now = Tone.now() + 0.05;
      for (let i = 0; i < this.beatsPerBar; i++) {
        this.click!.triggerAttackRelease(i === 0 ? 'C6' : 'G5', '32n', now + i * beatSec);
      }
      this.set({ countingIn: true });
      transport.start(now + this.beatsPerBar * beatSec);
      window.setTimeout(() => this.set({ countingIn: false }), this.beatsPerBar * beatSec * 1000);
    } else {
      transport.start('+0.05');
    }
    this.set({ playing: true });
    this.tick();
  }

  pause() {
    this.transport.pause();
    cancelAnimationFrame(this.raf);
    this.set({ playing: false, countingIn: false });
    this.syncPosition();
  }

  async toggle() {
    if (this.state.playing) this.pause();
    else await this.play();
  }

  /** Stop: halts playback, ends any queue run and returns to the loop start (or bar 1). */
  stop() {
    this.transport.stop();
    cancelAnimationFrame(this.raf);
    this.stopQueue();
    this.transport.ticks = this.state.loop ? this.barToTicks(this.state.loop.startBar) : 0;
    this.set({ playing: false, countingIn: false });
    this.syncPosition();
  }

  /** Jumps to the start of `bar` (or a fractional quarter offset into it). */
  seekToBar(bar: number, beatQ = 0) {
    if (!this.song) return;
    const b = Math.min(Math.max(1, bar), this.song.barCount);
    this.leaveLoopIfOutside(b);
    this.transport.ticks = this.barToTicks(b) + Math.round(beatQ * this.transport.PPQ);
    this.syncPosition();
  }

  /** Trace positions use the song's written beats, counted from one. */
  seekToTrace(bar: number, beat: number) {
    this.seekToBar(bar, (beat - 1) * this.quarterPerBar / this.beatsPerBar);
  }

  /** Seeks by song-time seconds (scrubber). */
  seekToSeconds(sec: number) {
    if (!this.song) return;
    const q = (sec * this.song.bpm) / 60;
    this.leaveLoopIfOutside(Math.floor(q / this.quarterPerBar) + 1);
    this.transport.ticks = Math.round(Math.max(0, q) * this.transport.PPQ);
    this.syncPosition();
  }

  /** Seeking outside an active loop ends it (and any queue run), so playback can't run past the song. */
  private leaveLoopIfOutside(bar: number) {
    const loop = this.state.loop;
    if (loop && (bar < loop.startBar || bar > loop.endBar)) {
      this.stopQueue();
      this.clearLoop();
    }
  }

  private tick = () => {
    this.syncPosition();
    if (this.song && !this.state.loop && this.state.positionQ >= this.song.barCount * this.quarterPerBar) {
      this.pause();
      this.transport.ticks = this.barToTicks(this.song.barCount);
      this.syncPosition();
      return;
    }
    if (this.state.playing) this.raf = requestAnimationFrame(this.tick);
  };

  private syncPosition() {
    if (!this.song) return;
    const q = this.transport.ticks / this.transport.PPQ;
    const qpb = this.quarterPerBar;
    const bar = Math.min(this.song.barCount, Math.floor(q / qpb) + 1);
    const beatUnitQ = qpb / this.beatsPerBar;
    const beat = Math.min(this.beatsPerBar, Math.floor((q - (bar - 1) * qpb) / beatUnitQ) + 1);
    const seconds = (q * 60) / this.song.bpm;
    const s = this.state;
    if (Math.abs(s.positionQ - q) < 0.002 && s.bar === bar && s.beat === beat) return;
    this.set({ positionQ: q, bar, beat, seconds });
  }

  /** Current bar and (1-based) beat — what a Practice Trace records. */
  getMarkPosition() {
    this.syncPosition();
    return { bar: this.state.bar, beat: this.state.beat };
  }

  // ---------- tempo ----------
  setTempoPercent(pct: number) {
    const p = Math.min(150, Math.max(50, Math.round(pct)));
    if (this.song) this.transport.bpm.rampTo((this.song.bpm * p) / 100, 0.05);
    this.set({ tempoPercent: p });
  }

  // ---------- looping ----------
  setLoop(startBar: number, endBar: number, opts: { band?: boolean; origin?: 'me' | 'remote'; seek?: boolean } = {}) {
    if (!this.song) return;
    const s = Math.max(1, Math.min(startBar, this.song.barCount));
    const e = Math.max(s, Math.min(endBar, this.song.barCount));
    const transport = this.transport;
    transport.setLoopPoints(`${this.barToTicks(s)}i`, `${this.barToTicks(e + 1)}i`);
    transport.loop = true;
    const cur = this.state.bar;
    if (opts.seek !== false && (cur < s || cur > e)) transport.ticks = this.barToTicks(s);
    this.set({ loop: { startBar: s, endBar: e, band: opts.band, origin: opts.origin } });
    this.syncPosition();
  }

  clearLoop() {
    this.transport.loop = false;
    this.set({ loop: null });
  }

  /** Starts looping a range from its first bar (used by "Loop these bars as a band"). */
  async loopRange(startBar: number, endBar: number, opts: { band?: boolean; origin?: 'me' | 'remote'; tempoPercent?: number } = {}) {
    this.stopQueue();
    this.setLoop(startBar, endBar, { band: opts.band, origin: opts.origin, seek: false });
    this.transport.ticks = this.barToTicks(startBar);
    if (opts.tempoPercent) this.setTempoPercent(opts.tempoPercent);
    await this.play();
  }

  stopLoop() {
    this.pause();
    this.clearLoop();
  }

  // ---------- loop queue ----------
  private onTransportLoop = () => {
    const run = this.state.queue;
    if (!run) return;
    const item = run.items[run.index];
    const rep = run.rep + 1;
    if (rep < item.repetitions) {
      this.set({ queue: { ...run, rep } });
      return;
    }
    const next = run.index + 1;
    if (next >= run.items.length) {
      // Finished: stop after this pass.
      window.setTimeout(() => {
        this.pause();
        this.clearLoop();
        this.set({ queue: null });
      }, 0);
      return;
    }
    const n = run.items[next];
    this.setLoop(n.startBar, n.endBar, { seek: false });
    this.transport.ticks = this.barToTicks(n.startBar);
    this.setTempoPercent(n.tempoPercent);
    this.set({ queue: { ...run, index: next, rep: 0 } });
  };

  async runQueue(items: QueueItem[]) {
    if (!items.length || !this.song) return;
    if (!this.loopListenerAttached) {
      this.transport.on('loop', this.onTransportLoop);
      this.loopListenerAttached = true;
    }
    this.pause();
    const first = items[0];
    this.set({ queue: { items, index: 0, rep: 0 } });
    this.setLoop(first.startBar, first.endBar, { seek: false });
    this.transport.ticks = this.barToTicks(first.startBar);
    this.setTempoPercent(first.tempoPercent);
    await this.play();
  }

  stopQueue() {
    if (!this.state.queue) return;
    this.set({ queue: null });
    this.clearLoop();
  }

  // ---------- mix ----------
  setMix(mix: MixMode) {
    this.set({ mix });
    this.applyMix();
  }
  setMyInstrument(i: Instrument | null) {
    this.set({ myInstrument: i });
    this.applyMix();
  }
  setLeadIn(on: boolean) {
    this.set({ leadIn: on });
  }

  setTrackMix(trackId: string, patch: Partial<TrackMix>) {
    const cur = this.state.trackMix[trackId] ?? { mute: false, solo: false };
    this.set({ trackMix: { ...this.state.trackMix, [trackId]: { ...cur, ...patch } } });
    this.applyMix();
  }

  /** Solo exactly one track (or clear with null). */
  isolate(trackId: string | null) {
    const trackMix: Record<string, TrackMix> = {};
    for (const id of this.tracks.keys()) trackMix[id] = { mute: false, solo: trackId === id };
    this.set({ trackMix });
    this.applyMix();
  }

  resetMix() {
    this.isolate(null);
    this.setMix('full');
    this.setTempoPercent(100);
    this.setLeadIn(false);
  }

  private applyMix() {
    const { mix, myInstrument, trackMix } = this.state;
    for (const [id, t] of this.tracks) {
      const m = trackMix[id] ?? { mute: false, solo: false };
      let gain = 0;
      if (mix === 'mine' && myInstrument) gain = t.instrument === myInstrument ? 4 : -9;
      t.channel.volume.rampTo(gain, 0.05);
      t.channel.mute = m.mute;
      t.channel.solo = m.solo;
    }
    if (this.reverb) this.reverb.wet.rampTo(mix === 'reference' ? 0.28 : 0, 0.1);
  }
}

export const engine = new AudioEngine();
