import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ContactRound, Layers, Play, SquareMenu, Users } from 'lucide-react';
import { useAppState } from '@/lib/appState';
import { useEngine } from '@/audio/useEngine';
import { sectionAt } from '@/lib/music';
import { cn } from '@/lib/utils';
import { MemberShape } from '../music/MemberShape';
import { INSTRUMENT_ORDER, INSTRUMENTS } from '@/lib/members';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

export function useNavItems() {
  const { currentSongId } = useAppState();
  const songPath = (p: string) => (currentSongId ? `/songs/${currentSongId}/${p}` : '/songs');
  return [
    { to: '/songs', label: 'Songs', shortLabel: 'Songs', icon: SquareMenu, match: (path: string) => path === '/songs' },
    { to: songPath('practice'), label: 'Practice', shortLabel: 'Practice', icon: Play, match: (path: string) => path.endsWith('/practice') },
    { to: songPath('rehearsal'), label: 'Rehearsal', shortLabel: 'Rehearsal', icon: Users, match: (path: string) => path.includes('/rehearsal') },
    { to: songPath('arrangement'), label: 'Arrangement', shortLabel: 'Arrange', icon: Layers, match: (path: string) => path.endsWith('/arrangement') },
    { to: '/bands', label: 'Band', shortLabel: 'Band', icon: ContactRound, match: (path: string) => path === '/bands' },
  ];
}

export function Sidebar() {
  const { songs, currentSong, setCurrentSong, band } = useAppState();
  const bar = useEngine((s) => s.bar);
  const engineSongId = useEngine((s) => s.songId);
  const items = useNavItems();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const onSongChange = (id: string) => {
    setCurrentSong(id);
    const m = /^\/songs\/[^/]+\/(practice|rehearsal|arrangement)/.exec(pathname);
    if (m) navigate(`/songs/${id}/${m[1]}`);
  };

  const instruments = band
    ? [...new Set(band.members.map((m) => m.instrument))].sort(
        (a, b) => INSTRUMENT_ORDER.indexOf(a) - INSTRUMENT_ORDER.indexOf(b),
      )
    : [];
  const activeSection =
    currentSong && engineSongId === currentSong.id ? sectionAt(currentSong.sections, bar) : currentSong?.sections[0];

  return (
    <aside className="hidden w-[224px] shrink-0 flex-col border-r border-line bg-card md:flex" aria-label="Main navigation">
      <nav className="flex flex-col gap-1 px-3.5 pt-6">
        {items.map(({ to, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <Link
              key={label}
              to={to}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-[44px] items-center gap-3 rounded-lg px-3.5 text-[14.5px] font-semibold transition-colors whitespace-nowrap',
                active ? 'bg-brand-50 text-brand-700' : 'text-ink-2 hover:bg-page hover:text-ink',
              )}
            >
              <Icon size={17} strokeWidth={1.85} aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="mx-3.5 mt-7 border-t border-line-soft pt-5">
        <p className="px-3 text-[12px] font-semibold text-muted">Song</p>
        {songs.length ? (
          <>
            <Select value={currentSong?.id} onValueChange={onSongChange}>
              <SelectTrigger aria-label="Current song" className="mt-1.5 min-h-[44px] border-transparent px-3 pr-2 text-[14px] font-bold hover:bg-page">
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
            {currentSong && (
              <div className="mt-1 space-y-1 px-3 text-[12.5px] text-muted tabular-nums">
                <p>
                  {currentSong.bpm} BPM · {currentSong.barCount} bars
                </p>
                {activeSection && (
                  <p className="text-ink-2">
                    At <span className="font-semibold text-ink">{activeSection.name}</span>
                  </p>
                )}
              </div>
            )}
          </>
        ) : (
          <p className="px-3 pt-2 text-[13px] text-muted">No songs yet</p>
        )}
      </div>
      <div className="mt-auto border-t border-line-soft px-6 pb-7 pt-5" aria-label="Band member shapes">
        <p className="mb-2.5 text-[12px] font-semibold text-muted">Parts</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {(instruments.length ? instruments : (['GUITAR', 'BASS', 'DRUMS', 'KEYS'] as const)).map((i) => (
            <span key={i} className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-ink-2">
              <MemberShape instrument={i} size={14} title={INSTRUMENTS[i].label} />
              <span>{INSTRUMENTS[i].label}</span>
            </span>
          ))}
        </div>
      </div>
    </aside>
  );
}

/** Single mobile navigation pattern: always-visible labeled 5-tab strip cleanly scrolling at the top of main. */
export function MobileNavStrip() {
  const items = useNavItems();
  const { pathname } = useLocation();
  return (
    <nav aria-label="Mobile navigation" className="mb-5 border-b border-line pb-2 md:hidden">
      <ul className="grid grid-cols-5 gap-1">
        {items.map(({ to, shortLabel, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={shortLabel}>
              <Link
                to={to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-center text-[12px] font-semibold transition-colors whitespace-nowrap',
                  active ? 'bg-brand-50 text-brand-700' : 'text-ink-2 hover:bg-card',
                )}
              >
                <Icon size={16} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                <span className="truncate max-w-full">{shortLabel}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
