import { engine } from '@/audio/engine';
import { useEngine } from '@/audio/useEngine';
import { useSocket } from '@/lib/socket';

/** "Loop these bars as a band": loops locally and asks everyone in the band room to join. */
export function useBandLoop(songId: string, startBar: number, endBar: number) {
  const { socket } = useSocket();
  const loop = useEngine((s) => s.loop);
  const playing = useEngine((s) => s.playing || s.countingIn);
  const tempo = useEngine((s) => s.tempoPercent);
  const active = !!loop && loop.startBar === startBar && loop.endBar === endBar && playing;
  return {
    active,
    start: async () => {
      await engine.loopRange(startBar, endBar, { band: true, origin: 'me' });
      socket?.emit('loop:start', { songId, startBar, endBar, tempoPercent: tempo });
    },
    // loop:stop is broadcast by SocketProvider whenever a loop I started ends, however it ends.
    stop: () => engine.stopLoop(),
  };
}
