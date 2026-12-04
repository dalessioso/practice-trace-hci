import { useMemo } from 'react';
import { useAppState } from '@/lib/appState';
import { usePresencePage } from '@/lib/socket';
import { useSong, useTraceMutations, useTraces } from '@/hooks/queries';
import { useEngine } from '@/audio/useEngine';
import { pageFor, parseTimeSignature } from '@/lib/music';
import { ErrorState, LoadingCard } from '@/components/ui/states';
import { PracticeTakes } from '@/features/practice/PracticeTakes';
import { PracticeTimeline } from '@/features/practice/PracticeTimeline';
import { TraceComposer } from '@/features/practice/TraceComposer';
import { MyTraces } from '@/features/practice/MyTraces';
import { SettingsPopover } from '@/features/practice/SettingsPopover';
import { LoopControls } from '@/features/practice/LoopControls';
import { PartSheetCard } from '@/features/shared/PartSheetCard';
import { memberLooks } from '@/lib/members';

export function PracticePage() {
  const { currentSongId, band, membership } = useAppState();
  const songQ = useSong(currentSongId);
  const tracesQ = useTraces(currentSongId, 'mine');
  const m = useTraceMutations(currentSongId ?? '', band?.id);
  const bar = useEngine((s) => s.bar);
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
  const markers = traces.map((t) => ({ id: t.id, bar: t.bar, beat: t.beat, instrument, alt: myAlt, label: `You · bar ${t.bar}, beat ${t.beat}${t.isShared ? '' : ' (private)'}` }));

  return (
    <div className="flex flex-col gap-[23px]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Solo practice · {song.title}</p>
          <h1 className="page-title mt-[5px]">Mark a bar for rehearsal</h1>
          <p className="mt-2 text-[13px] text-muted">Choose a spot in the song or mark it as you play. Each trace remembers the exact bar and beat.</p>
        </div>
        <SettingsPopover
          tracks={song.tracks}
          privateCount={traces.filter((t) => !t.isShared).length}
          onResetTraces={async () => {
            await m.clearPrivate.mutateAsync(traces.filter((t) => !t.isShared).map((t) => t.id));
          }}
        />
      </div>

      <section className="card px-[24px] pb-[24px] pt-[21px]" aria-label="Song timeline and marking">
        <TraceComposer key={song.id} song={song} />
        <div className="mt-5"><PracticeTimeline barCount={song.barCount} sections={song.sections} traces={traces} timeSignature={song.timeSignature} /></div>
        <LoopControls sections={song.sections} barCount={song.barCount} />
      </section>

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

      <PracticeTakes key={song.id} song={song} instrument={instrument} bar={bar} onSaved={() => void tracesQ.refetch()} />

      <PartSheetCard key={track?.id ?? song.id} song={song} track={track} startBar={pageRange.start} endBar={pageRange.end} currentBar={bar} markers={markers} loop={loop} />
    </div>
  );
}
