import { Suspense, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { TopBar } from './TopBar';
import { Sidebar, MobileNavStrip } from './Sidebar';
import { TransportBar } from './TransportBar';
import { useAppState } from '@/lib/appState';
import { useSong } from '@/hooks/queries';
import { engine } from '@/audio/engine';
import { LoadingCard } from '../ui/states';

/** Keeps the audio engine loaded with the current song (and reloads after note edits). */
function EngineSync() {
  const { currentSongId, membership } = useAppState();
  const { data: song } = useSong(currentSongId);
  useEffect(() => () => engine.unload(currentSongId), [currentSongId]);
  useEffect(() => {
    if (song) engine.load(song);
  }, [song]);
  useEffect(() => {
    engine.setMyInstrument(membership?.instrument ?? null);
  }, [membership?.instrument, currentSongId]);
  return null;
}

export function AppShell() {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);
  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-[13px] focus:font-semibold">
        Skip to content
      </a>
      <TopBar />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main ref={mainRef} id="main" className="min-w-0 flex-1 overflow-y-auto overscroll-contain focus:outline-none focus-visible:outline-none" tabIndex={-1}>
          <div className="mx-auto max-w-[1280px] px-4 pb-12 pt-4 md:px-10 md:pt-8">
            <MobileNavStrip />
            <Suspense fallback={<LoadingCard label="Loading page" />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
      <TransportBar />
      <EngineSync />
    </div>
  );
}
