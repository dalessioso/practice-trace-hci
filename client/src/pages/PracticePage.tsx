import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAppState } from '@/lib/appState';
import { usePresencePage } from '@/lib/socket';
import { useSong, useTraceMutations, useTraces } from '@/hooks/queries';
import { useEngine } from '@/audio/useEngine';
import { pageFor, parseTimeSignature, sectionAt } from '@/lib/music';
import { ErrorState, LoadingCard } from '@/components/ui/states';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PracticeTakes } from '@/features/practice/PracticeTakes';
import { PracticeTimeline } from '@/features/practice/PracticeTimeline';
import { TraceComposer } from '@/features/practice/TraceComposer';
import { MyTraces } from '@/features/practice/MyTraces';
import { SettingsPopover } from '@/features/practice/SettingsPopover';
import { LoopControls } from '@/features/practice/LoopControls';
import { PartSheetCard } from '@/features/shared/PartSheetCard';
import { memberLooks } from '@/lib/members';
import { formatTime } from '@/lib/utils';

export function PracticePage() {
  const { currentSongId, songs, setCurrentSong, band, membership } = useAppState();
  const navigate = useNavigate();
  const songQ = useSong(currentSongId);
  const tracesQ = useTraces(currentSongId, 'mine');
  const m = useTraceMutations(currentSongId ?? '', band?.id);
  const bar = useEngine((s) => s.bar);
  const seconds = useEngine((s) => s.seconds);
  const positionQ = useEngine((s) => s.positionQ);
  const loop = useEngine((s) => s.loop);
  usePresencePage('practice', currentSongId);

  const song = songQ.data;
  const instrument = membership?.instrument ?? 'OTHER';
  const myAlt = band && membership ? memberLooks(band.members).get(membership.userId)?.alt : false;
  const track = useMemo(() => song?.tracks.find((t) => t.instrument === instrument) ?? song?.tracks[0], [song, instrument]);
  const traces = useMemo(() => tracesQ.data ?? [], [tracesQ.data]);

  if (songQ.isLoading) return <LoadingCard label="Loading song" />;
  if (songQ.error || !song) return <ErrorState error={songQ.error} onRetry={() => songQ.refetch()} />;

  const pageRange = pageFor(bar, song.barCount);
  const currentSection = sectionAt(song.sections, bar);
  const markers = traces.map((t) => ({
    id: t.id,
    bar: t.bar,
    beat: t.beat,
    instrument,
    alt: myAlt,
    label: `You · bar ${t.bar}, beat ${t.beat}${t.isShared ? '' : ' (private)'}`,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">{song.title}</h1>
          <p className="mt-1 text-[13.5px] text-muted tabular-nums">
            {currentSection ? `${currentSection.name} · ` : ''}Bar {bar} · {formatTime(seconds)} / {formatTime(song.durationSec)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {songs.length > 1 && (
            <div className="md:hidden">
              <Select
                value={song.id}
                onValueChange={(id) => {
                  setCurrentSong(id);
                  navigate(`/songs/${id}/practice`);
                }}
              >
                <SelectTrigger aria-label="Switch song" className="min-h-[44px] w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {songs.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <Link
            to={`/songs/${song.id}/rehearsal`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line bg-card px-3.5 text-[13.5px] font-semibold text-ink hover:bg-page"
          >
            Rehearsal <ArrowRight size={15} aria-hidden />
          </Link>
          <SettingsPopover
            tracks={song.tracks}
            privateCount={traces.filter((t) => !t.isShared).length}
            onResetTraces={async () => {
              await m.clearPrivate.mutateAsync(traces.filter((t) => !t.isShared).map((t) => t.id));
            }}
          />
        </div>
      </div>

      {/* Primary One-Tap Mark Flow */}
      <TraceComposer key={`composer-${song.id}`} song={song} />

      {/* Timeline & Solo Loop */}
      <section className="card p-4 sm:p-5" aria-label="Song timeline and solo loop">
        <PracticeTimeline barCount={song.barCount} sections={song.sections} traces={traces} timeSignature={song.timeSignature} />
        <LoopControls sections={song.sections} barCount={song.barCount} />
      </section>

      {/* Saved Notes List */}
      <MyTraces
        songId={song.id}
        bandId={song.bandId}
        traces={traces}
        loading={tracesQ.isLoading}
        error={tracesQ.error}
        onRetry={() => tracesQ.refetch()}
        sections={song.sections}
        barCount={song.barCount}
        beatsPerBar={parseTimeSignature(song.timeSignature).beatsPerBar}
        instrument={instrument}
        alt={myAlt}
      />

      {/* Full Note Sheet & Private Recording */}
      <PartSheetCard
        key={`sheet-${track?.id ?? song.id}`}
        song={song}
        track={track}
        startBar={pageRange.start}
        endBar={pageRange.end}
        currentBar={bar}
        playbackPositionQ={positionQ}
        markers={markers}
        loop={loop}
      />
      <PracticeTakes key={`takes-${song.id}`} song={song} instrument={instrument} bar={bar} onSaved={() => void tracesQ.refetch()} />
    </div>
  );
}
