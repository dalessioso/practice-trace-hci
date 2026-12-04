/**
 * Socket.IO client: authenticates with the Supabase JWT, joins the current band's room,
 * keeps TanStack Query caches fresh on every broadcast, tracks presence, and relays
 * band-synced loops.
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { API_URL } from './api';
import { useAuth } from './auth';
import { useAppState } from './appState';
import { qk } from '@/hooks/queries';
import { engine } from '@/audio/engine';
import type { PresenceMember } from './types';

type SocketCtx = {
  socket: Socket | null;
  connected: boolean;
  presence: PresenceMember[];
  setPage: (page: string, songId?: string) => void;
};

const Ctx = createContext<SocketCtx>({ socket: null, connected: false, presence: [], setPage: () => {} });

type Payload = { actorId: string; bandId: string; songId?: string; [k: string]: unknown };

export function SocketProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const { band, user, currentSongId } = useAppState();
  const qc = useQueryClient();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [presence, setPresence] = useState<PresenceMember[]>([]);
  const pageRef = useRef<{ page: string; songId?: string }>({ page: 'songs' });
  const applyingBandEvent = useRef(false);
  const songRef = useRef(currentSongId);
  songRef.current = currentSongId;
  const userRef = useRef(user?.id);
  userRef.current = user?.id;

  useEffect(() => {
    if (!token) return;
    const s = io(API_URL, { auth: { token }, addTrailingSlash: false, transports: ['websocket', 'polling'] });
    setSocket(s);
    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.on('connect_error', () => setConnected(false));

    const inv = (key: readonly unknown[]) => qc.invalidateQueries({ queryKey: key });
    const onTrace = (p: Payload) => {
      if (!p.songId) return;
      inv(['traces', p.songId]);
      inv(['takes', p.songId]);
      inv(qk.clusters(p.songId));
      inv(qk.songs(p.bandId));
    };
    s.on('trace:created', onTrace);
    s.on('trace:updated', onTrace);
    s.on('trace:deleted', onTrace);
    s.on('trace:shared', onTrace);
    const onSong = (p: Payload) => {
      inv(qk.songs(p.bandId));
      if (p.songId) inv(qk.song(p.songId));
    };
    s.on('song:created', onSong);
    s.on('song:updated', onSong);
    s.on('song:deleted', onSong);
    s.on('arrangement:updated', (p: Payload) => {
      if (!p.songId) return;
      inv(qk.song(p.songId));
      inv(qk.clusters(p.songId));
      inv(qk.songs(p.bandId));
      if (p.actorId !== userRef.current && p.songId === songRef.current) toast.message('Arrangement updated by a bandmate');
    });
    s.on('cue:changed', (p: Payload) => p.songId && inv(qk.song(p.songId)));
    s.on('queue:changed', (p: Payload) => p.songId && inv(qk.queue(p.songId)));
    s.on('version:saved', (p: Payload) => p.songId && inv(qk.versions(p.songId)));
    s.on('band:updated', (p: Payload) => {
      inv(qk.me);
      inv(qk.band(p.bandId));
    });
    s.on('presence', (p: { members: PresenceMember[] }) => setPresence(p.members));
    s.on('band:removed', (p: { bandId: string }) => {
      toast.message('You were removed from a band');
      inv(qk.me);
      inv(qk.band(p.bandId));
      setPresence([]);
    });
    s.on('loop:start', (p: { songId: string; startBar: number; endBar: number; tempoPercent: number; actorName: string }) => {
      if (p.songId !== songRef.current) {
        toast.message(`${p.actorName} started a band loop on another song`);
        return;
      }
      toast.message(`${p.actorName} started a band loop · bars ${p.startBar}–${p.endBar}`);
      applyingBandEvent.current = true;
      try {
        void engine.loopRange(p.startBar, p.endBar, { band: true, origin: 'remote', tempoPercent: p.tempoPercent });
      } finally {
        applyingBandEvent.current = false;
      }
    });
    s.on('loop:stop', (p: { songId?: string; actorName: string }) => {
      if (p.songId && p.songId !== songRef.current) return;
      if (engine.getState().loop?.band) {
        applyingBandEvent.current = true;
        try {
          engine.stopLoop();
        } finally {
          applyingBandEvent.current = false;
        }
        toast.message(`${p.actorName} stopped the band loop`);
      }
    });
    return () => {
      s.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [token, qc]);

  // (Re)join the band room after connecting or switching bands.
  useEffect(() => {
    if (!socket || !connected || !band) return;
    socket.emit('band:join', { bandId: band.id }, () => socket.emit('presence:update', pageRef.current));
  }, [socket, connected, band?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Either musician can stop the band. Do not echo an incoming transport event.
  useEffect(() => {
    if (!socket) return;
    let prev = engine.getState();
    const unsubscribe = engine.subscribe(() => {
      const next = engine.getState();
      const was = prev.loop?.band && (prev.playing || prev.countingIn);
      const still =
        next.loop?.band && (next.playing || next.countingIn) &&
        next.loop.startBar === prev.loop?.startBar && next.loop.endBar === prev.loop?.endBar;
      if (was && !still && !applyingBandEvent.current) socket.emit('loop:stop', { songId: prev.songId });
      prev = next;
    });
    return () => {
      unsubscribe();
    };
  }, [socket]);

  const setPage = (page: string, songId?: string) => {
    pageRef.current = { page, songId };
    socket?.emit('presence:update', { page, songId });
  };

  return <Ctx.Provider value={{ socket, connected, presence, setPage }}>{children}</Ctx.Provider>;
}

export const useSocket = () => useContext(Ctx);

/** Reports which page this user is on (shown to bandmates as presence). */
export function usePresencePage(page: string, songId?: string | null) {
  const { setPage, connected } = useSocket();
  useEffect(() => {
    setPage(page, songId ?? undefined);
  }, [page, songId, connected]); // eslint-disable-line react-hooks/exhaustive-deps
}
