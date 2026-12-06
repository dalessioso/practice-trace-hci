import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { useAppState } from '@/lib/appState';
import { useSocket } from '@/lib/socket';

/**
 * Shared band loop controller: starts a synced band loop (broadcasting to the room)
 * or lets the musician try a solo loop locally first. Either musician can stop the band loop.
 */
export function useBandLoop(songId: string, startBar: number, endBar: number) {
  const { socket } = useSocket();
  const { user } = useAppState();
  const loop = useEngine((s) => s.loop);
  const playing = useEngine((s) => s.playing || s.countingIn);
  const tempo = useEngine((s) => s.tempoPercent);

  const active = !!loop?.band && loop.startBar === startBar && loop.endBar === endBar && playing;
  const anyBandLoop = !!loop?.band && playing;
  const soloActive = !!loop && !loop.band && loop.startBar === startBar && loop.endBar === endBar && playing;

  return {
    active,
    anyBandLoop,
    soloActive,
    startedBy: loop?.startedBy,
    start: async () => {
      if (!socket?.connected || engine.getState().songId !== songId) return;
      await engine.loopRange(startBar, endBar, {
        band: true,
        origin: 'me',
        startedBy: user?.displayName ?? 'Bandmate',
      });
      const state = engine.getState();
      if (
        socket.connected &&
        state.playing &&
        state.songId === songId &&
        state.loop?.origin === 'me' &&
        state.loop.startBar === startBar &&
        state.loop.endBar === endBar
      ) {
        socket.emit('loop:start', { songId, startBar, endBar, tempoPercent: tempo });
      }
    },
    startSolo: async () => {
      await engine.loopRange(startBar, endBar, { band: false, origin: 'me' });
    },
    stop: () => engine.stopLoop(),
  };
}
