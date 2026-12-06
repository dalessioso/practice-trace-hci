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

export function SongCard({
  song,
  index,
  bandName,
  onSelect,
}: {
  song: SongSummary;
  index: number;
  bandName: string;
  onSelect: () => void;
}) {
  const bars = waveform(song.id);
  const { sharedTraceCount, memberCount } = song.stats;
  return (
    <article className="card overflow-hidden" aria-labelledby={`song-${song.id}`}>
      <div className="relative h-[132px] overflow-hidden" style={{ background: GRADIENTS[index % GRADIENTS.length] }} aria-hidden>
        <div className="absolute inset-x-5 top-[24px] flex h-[84px] items-center justify-between">
          {bars.map((v, i) => (
            <span key={i} className="w-[6px] rounded-full bg-white/30" style={{ height: `${v * 100}%` }} />
          ))}
        </div>
        <span className="absolute bottom-[12px] right-[14px] text-[40px] font-extrabold leading-none tracking-[-0.03em] text-white/40">
          {pad2(index + 1)}
        </span>
      </div>
      <div className="px-5 pb-5 pt-4">
        <p className="text-[12px] font-medium text-muted">{bandName}</p>
        <h2 id={`song-${song.id}`} className="mt-0.5 text-[20px] font-bold tracking-[-0.02em] text-ink">
          {song.title}
        </h2>
        <p className="mt-2 font-mono text-[13px] text-ink-2 tabular-nums">
          {song.bpm} BPM · {formatTime(song.durationSec)} · {song.barCount} bars
        </p>
        <p className="mt-2.5 text-[13.5px] text-ink-2">
          <strong className="font-bold text-ink">{sharedTraceCount}</strong> shared {sharedTraceCount === 1 ? 'note' : 'notes'} from{' '}
          <strong className="font-bold text-ink">{memberCount}</strong> {memberCount === 1 ? 'member' : 'members'}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={`/songs/${song.id}/practice`} onClick={onSelect} className={buttonVariants({ variant: 'primary', size: 'lg' })}>
            Start practice
          </Link>
          <Link to={`/songs/${song.id}/rehearsal`} onClick={onSelect} className={buttonVariants({ variant: 'outline', size: 'lg' })}>
            Open rehearsal
          </Link>
        </div>
      </div>
    </article>
  );
}
