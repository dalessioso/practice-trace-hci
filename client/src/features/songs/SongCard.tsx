import { Link } from 'react-router-dom';
import type { SongSummary } from '@/lib/types';
import { formatTime, pad2 } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';

const GRADIENTS = [
  'linear-gradient(120deg, #2b2858 0%, #3b3480 45%, #6a5ad8 100%)',
  'linear-gradient(120deg, #173c37 0%, #24594f 45%, #4fa286 100%)',
  'linear-gradient(120deg, #432030 0%, #6b3346 45%, #c06a80 100%)',
];

/** Deterministic pseudo-random waveform heights per song. */
function waveform(seed: string, count = 30) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return Array.from({ length: count }, (_, i) => {
    h = (h * 1103515245 + 12345) >>> 0;
    const base = 0.45 + 0.35 * Math.sin(i * 0.9 + (h % 7));
    return Math.min(1, Math.max(0.25, base + ((h >>> 8) % 100) / 400));
  });
}

export function SongCard({ song, index, bandName, onSelect }: { song: SongSummary; index: number; bandName: string; onSelect: () => void }) {
  const bars = waveform(song.id);
  const { sharedTraceCount, memberCount } = song.stats;
  return (
    <article className="card overflow-hidden" aria-labelledby={`song-${song.id}`}>
      <div className="relative h-[150px] overflow-hidden" style={{ background: GRADIENTS[index % GRADIENTS.length] }} aria-hidden>
        <div className="absolute inset-x-5 top-[30px] flex h-[90px] items-center justify-between">
          {bars.map((v, i) => (
            <span key={i} className="w-[7px] rounded-full bg-white/30" style={{ height: `${v * 100}%` }} />
          ))}
        </div>
        <span className="absolute bottom-[14px] right-[15px] text-[44px] font-extrabold leading-none tracking-[-0.03em] text-white/45">{pad2(index + 1)}</span>
      </div>
      <div className="px-5 pb-5 pt-[18px]">
        <p className="eyebrow text-[9.5px]">{bandName}</p>
        <h2 id={`song-${song.id}`} className="mt-[4px] text-[21px] font-extrabold tracking-[-0.02em]">
          {song.title}
        </h2>
        <ul className="mt-[11px] flex gap-[7px]" aria-label="Song details">
          <li className="chip">{song.bpm} BPM</li>
          <li className="chip">{formatTime(song.durationSec)}</li>
          <li className="chip">{song.barCount} bars</li>
        </ul>
        <p className="mt-[14px] text-[11.5px] text-ink-2">
          <strong className="font-bold text-ink">{sharedTraceCount}</strong> {sharedTraceCount === 1 ? 'trace' : 'traces'} from{' '}
          <strong className="font-bold text-ink">{memberCount}</strong> {memberCount === 1 ? 'member' : 'members'}
        </p>
        <div className="mt-[13px] flex gap-2">
          <Link to={`/songs/${song.id}/practice`} onClick={onSelect} className={buttonVariants({ variant: 'soft', size: 'md' })}>
            Start practice
          </Link>
          <Link to={`/songs/${song.id}/rehearsal`} onClick={onSelect} className={buttonVariants({ variant: 'outline', size: 'md' })}>
            Open rehearsal
          </Link>
        </div>
      </div>
    </article>
  );
}
