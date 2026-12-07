import { StyleSheet } from './pages/StyleSheet';
import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useSong, qk } from './hooks/queries';
import { ApiError } from './lib/api';
import { useAuth } from './lib/auth';
import { AppStateProvider, useAppState } from './lib/appState';
import { SocketProvider } from './lib/socket';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './pages/LoginPage';
import { ConfirmationPage } from './pages/ConfirmationPage';
import { SignupPage } from './pages/SignupPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { SongsPage } from './pages/SongsPage';
import { JoinInvitePage } from './pages/JoinInvitePage';
import { NotFoundPage } from './pages/NotFoundPage';
const DemoPage = lazy(() => import('./pages/DemoPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const BandsPage = lazy(() => import('./pages/BandsPage').then((m) => ({ default: m.BandsPage })));
const ArrangementPage = lazy(() => import('./pages/ArrangementPage').then((m) => ({ default: m.ArrangementPage })));
const RehearsalDetailPage = lazy(() => import('./pages/RehearsalDetailPage').then((m) => ({ default: m.RehearsalDetailPage })));
const RehearsalPage = lazy(() => import('./pages/RehearsalPage').then((m) => ({ default: m.RehearsalPage })));
const PracticePage = lazy(() => import('./pages/PracticePage').then((m) => ({ default: m.PracticePage })));
import { LogoMark } from './components/layout/Logo';
import { ErrorState } from './components/ui/states';

function FullScreenLoader({ label }: { label: string }) {
  return (
    <div role="status" className="flex h-full flex-col items-center justify-center gap-3">
      <span className="animate-pulse">
        <LogoMark size={36} />
      </span>
      <span className="text-[12px] text-muted">{label}…</span>
    </div>
  );
}

/** The public QR and home open the sample. Private links retain their sign-in destination. */
function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullScreenLoader label="Signing you in" />;
  if (status === 'anon' && /^\/(songs\/?)?$/.test(location.pathname)) return <Navigate to="/demo" replace />;
  if (status === 'anon') return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  return <>{children}</>;
}

/** Sends users without a band to onboarding; shows load errors for /me. */
function RequireBand() {
  const { meLoading, meError, bands, refetchMe } = useAppState();
  const { pathname } = useLocation();
  if (meLoading) return <FullScreenLoader label="Loading your bands" />;
  if (meError)
    return (
      <div className="p-10">
        <ErrorState error={meError} onRetry={refetchMe} title="We couldn’t load your account" />
      </div>
    );
  const allowed = pathname.startsWith('/bands') || pathname.startsWith('/profile') || pathname.startsWith('/join');
  if (!bands.length && !allowed) return <Navigate to="/bands" replace />;
  return (
    <Suspense fallback={<FullScreenLoader label="Loading" />}>
      <AppShell />
    </Suspense>
  );
}

/**
 * Validates :songId belongs to the current band and makes it the current song.
 * If the song was deleted (or the cached list is stale), refreshes the list and returns to Songs.
 */
function SongRoute() {
  const { songId } = useParams();
  const { band, songs, songsLoading, setCurrentSong, currentSongId } = useAppState();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const exists = songs.some((s) => s.id === songId);
  const songQ = useSong(exists ? songId : null);
  const gone = songQ.error instanceof ApiError && (songQ.error.status === 404 || songQ.error.status === 403);
  useEffect(() => {
    if (songId && exists && songId !== currentSongId) setCurrentSong(songId);
  }, [songId, exists, currentSongId, setCurrentSong]);
  useEffect(() => {
    if (!gone) return;
    toast.message('That song no longer exists — showing your current songs');
    if (band) void qc.invalidateQueries({ queryKey: qk.songs(band.id) });
    void qc.invalidateQueries({ queryKey: qk.me });
    navigate('/songs', { replace: true });
  }, [gone]); // eslint-disable-line react-hooks/exhaustive-deps
  if (songsLoading) return null;
  if (!exists) return <NotFoundPage title="Song not found" body="This song isn’t in your current band. Switch bands from the account menu, or pick a song below." />;
  if (songId !== currentSongId || gone) return null;
  return <Outlet />;
}

/** /practice and /rehearsal shortcuts resolve to the current song. */
function CurrentSongRedirect({ page }: { page: string }) {
  const { currentSongId, songsLoading } = useAppState();
  if (songsLoading) return null;
  return <Navigate to={currentSongId ? `/songs/${currentSongId}/${page}` : '/songs'} replace />;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/demo" element={<Suspense fallback={<FullScreenLoader label="Opening the sample song" />}><DemoPage /></Suspense>} />
        <Route path="/style-guide" element={<StyleSheet />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/confirm-email" element={<ConfirmationPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route
          element={
            <RequireAuth>
              <AppStateProvider>
                <SocketProvider>
                  <Outlet />
                </SocketProvider>
              </AppStateProvider>
            </RequireAuth>
          }
        >
          <Route element={<RequireBand />}>
            <Route index element={<Navigate to="/songs" replace />} />
            <Route path="/songs" element={<SongsPage />} />
            <Route path="/practice" element={<CurrentSongRedirect page="practice" />} />
            <Route path="/rehearsal" element={<CurrentSongRedirect page="rehearsal" />} />
            <Route path="/songs/:songId" element={<SongRoute />}>
              <Route index element={<Navigate to="practice" replace />} />
              <Route path="practice" element={<PracticePage />} />
              <Route path="rehearsal" element={<RehearsalPage />} />
              <Route path="rehearsal/:range" element={<RehearsalDetailPage />} />
              <Route path="arrangement" element={<ArrangementPage />} />
            </Route>
            <Route path="/bands" element={<BandsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/join/:code" element={<JoinInvitePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
