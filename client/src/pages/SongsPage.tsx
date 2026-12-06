import { Music } from 'lucide-react';
import { useAppState } from '@/lib/appState';
import { usePresencePage } from '@/lib/socket';
import { SongCard } from '@/features/songs/SongCard';
import { ImportSongButton } from '@/features/songs/ImportSongDialog';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';

export function SongsPage() {
  const { band, songs, songsLoading, songsError, refetchSongs, setCurrentSong } = useAppState();
  usePresencePage('songs');

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Songs</h1>
          {band && <p className="mt-1 text-[13.5px] text-muted">{band.name}</p>}
        </div>
        {band && songs.length > 0 && <ImportSongButton />}
      </div>

      <div className="mt-[22px]">
        {songsLoading ? (
          <div role="status" className="grid gap-[21px] sm:grid-cols-2 xl:grid-cols-3">
            <span className="sr-only">Loading songs…</span>
            {[0, 1, 2].map((i) => (
              <div key={i} className="card overflow-hidden">
                <Skeleton className="h-[150px] rounded-none" />
                <div className="space-y-3 p-5">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-6 w-40" />
                  <Skeleton className="h-8 w-56" />
                </div>
              </div>
            ))}
          </div>
        ) : songsError ? (
          <ErrorState error={songsError} onRetry={refetchSongs} title="We couldn’t load your songs" />
        ) : songs.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={<Music size={18} aria-hidden />}
              title="No songs yet"
              body="Import a MIDI file to get per-instrument parts, a bar grid and playback for everyone in the band."
              action={<ImportSongButton variant="primary" />}
            />
          </div>
        ) : (
          <div className="grid gap-[21px] sm:grid-cols-2 xl:grid-cols-3">
            {songs.map((s, i) => (
              <SongCard key={s.id} song={s} index={i} bandName={band?.name ?? ''} onSelect={() => setCurrentSong(s.id)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
