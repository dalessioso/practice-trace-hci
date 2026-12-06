/**
 * App-wide selection state: signed-in user, current band, current song.
 * Selections persist per browser (localStorage) and fall back gracefully.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useMe, useSongs } from '@/hooks/queries';
import type { Band, BandMember, SongSummary, User } from './types';

type AppState = {
  user: User | null;
  bands: Band[];
  band: Band | null;
  membership: BandMember | null;
  songs: SongSummary[];
  songsLoading: boolean;
  songsError: unknown;
  refetchSongs: () => void;
  currentSongId: string | null;
  currentSong: SongSummary | null;
  setCurrentBand: (id: string) => void;
  setCurrentSong: (id: string) => void;
  meLoading: boolean;
  meError: unknown;
  refetchMe: () => void;
};

const Ctx = createContext<AppState | null>(null);

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};

export function AppStateProvider({ children }: { children: ReactNode }) {
  const me = useMe();
  const bands = useMemo(() => me.data?.bands ?? [], [me.data]);
  const [bandPref, setBandPref] = useState<string | null>(() => read('pt.band'));
  const band = bands.find((b) => b.id === bandPref) ?? bands[0] ?? null;

  const songsQ = useSongs(band?.id);
  const songs = useMemo(() => {
    const raw = songsQ.data ?? [];
    const seen = new Set<string>();
    return raw.filter((s) => {
      if (seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });
  }, [songsQ.data]);
  const [songPref, setSongPref] = useState<string | null>(() => (band ? read(`pt.song.${band.id}`) : null));

  useEffect(() => {
    if (band) setSongPref(read(`pt.song.${band.id}`));
  }, [band?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const currentSong = songs.find((s) => s.id === songPref) ?? songs[0] ?? null;

  const setCurrentBand = useCallback((id: string) => {
    write('pt.band', id);
    setBandPref(id);
  }, []);

  const setCurrentSong = useCallback(
    (id: string) => {
      if (band) write(`pt.song.${band.id}`, id);
      setSongPref(id);
    },
    [band],
  );

  const user = me.data?.user ?? null;
  const membership = band?.members.find((m) => m.userId === user?.id) ?? null;

  const value: AppState = {
    user,
    bands,
    band,
    membership,
    songs,
    songsLoading: songsQ.isLoading,
    songsError: songsQ.error,
    refetchSongs: () => void songsQ.refetch(),
    currentSongId: currentSong?.id ?? null,
    currentSong,
    setCurrentBand,
    setCurrentSong,
    meLoading: me.isLoading,
    meError: me.error,
    refetchMe: () => void me.refetch(),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppState must be used inside AppStateProvider');
  return v;
}
