import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ContactRound, Layers, Menu, Play, SquareMenu, Users } from 'lucide-react';
import { useAppState } from '@/lib/appState';
import { cn } from '@/lib/utils';
import { MemberShape } from '../music/MemberShape';
import { INSTRUMENT_ORDER, INSTRUMENTS } from '@/lib/members';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/dropdown-menu';

function useNavItems() {
  const { currentSongId } = useAppState();
  const songPath = (p: string) => (currentSongId ? `/songs/${currentSongId}/${p}` : '/songs');
  return [
    { to: '/bands', label: 'Band', icon: ContactRound, match: (path: string) => path === '/bands' },
    { to: '/songs', label: 'Songs', icon: SquareMenu, match: (path: string) => path === '/songs' },
    { to: songPath('practice'), label: 'Practice', icon: Play, match: (path: string) => path.endsWith('/practice') },
    { to: songPath('rehearsal'), label: 'Rehearsal', icon: Users, match: (path: string) => path.includes('/rehearsal') },
    { to: songPath('arrangement'), label: 'Arrangement', icon: Layers, match: (path: string) => path.endsWith('/arrangement') },
  ];
}

export function Sidebar() {
  const { songs, currentSong, setCurrentSong, band } = useAppState();
  const items = useNavItems();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const onSongChange = (id: string) => {
    setCurrentSong(id);
    // Stay on the same kind of page for the newly selected song.
    const m = /^\/songs\/[^/]+\/(practice|rehearsal|arrangement)/.exec(pathname);
    if (m) navigate(`/songs/${id}/${m[1]}`);
  };

  const instruments = band ? [...new Set(band.members.map((m) => m.instrument))].sort((a, b) => INSTRUMENT_ORDER.indexOf(a) - INSTRUMENT_ORDER.indexOf(b)) : [];

  return (
    <aside className="hidden w-[210px] shrink-0 flex-col border-r border-line bg-white md:flex" aria-label="Main navigation">
      <nav className="flex flex-col gap-[5px] px-[15px] pt-7">
        {items.map(({ to, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <Link
              key={label}
              to={to}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-[44px] items-center gap-[13px] rounded-[10px] px-[14px] text-[14.5px] font-semibold transition-colors',
                active ? 'bg-brand-50 text-brand' : 'text-ink-2 hover:bg-page',
              )}
            >
              <Icon size={16} strokeWidth={1.75} aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="mx-[15px] mt-[34px] border-t border-line pt-[20px]">
        <p className="eyebrow px-[13px] text-[9.5px]">Current song</p>
        {songs.length ? (
          <>
            <Select value={currentSong?.id} onValueChange={onSongChange}>
              <SelectTrigger aria-label="Current song" className="mt-[9px] h-8 border-transparent px-[13px] pr-2 text-[13.5px] font-bold hover:bg-page">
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
              <p className="px-[13px] text-[10.5px] text-muted">
                {currentSong.bpm} BPM · {currentSong.barCount} bars
              </p>
            )}
          </>
        ) : (
          <p className="px-[13px] pt-2 text-[11px] text-muted">No songs yet</p>
        )}
      </div>
      <div className="mt-auto flex items-center gap-[6px] px-[26px] pb-[42px]" aria-label="Band member shapes">
        {(instruments.length ? instruments : (['GUITAR', 'BASS', 'DRUMS', 'KEYS'] as const)).map((i) => (
          <MemberShape key={i} instrument={i} size={15} title={INSTRUMENTS[i].label} />
        ))}
      </div>
    </aside>
  );
}

/** Compact navigation for small screens (sidebar hidden). */
export function MobileNav() {
  const items = useNavItems();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return (
    <div className="md:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger className="flex h-9 w-9 items-center justify-center rounded-lg border border-line" aria-label="Open navigation">
          <Menu size={16} aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {items.map(({ to, label, icon: Icon, match }) => (
            <DropdownMenuItem key={label} aria-current={match(pathname) ? 'page' : undefined} onSelect={() => navigate(to)}>
              <Icon size={14} aria-hidden /> {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
