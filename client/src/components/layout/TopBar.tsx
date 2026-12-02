import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Settings2, User as UserIcon, Users, Check, Plus } from 'lucide-react';
import { LogoMark } from './Logo';
import { MemberShape } from '../music/MemberShape';
import { useAppState } from '@/lib/appState';
import { useAuth } from '@/lib/auth';
import { useSocket } from '@/lib/socket';
import { INSTRUMENTS, memberLooks } from '@/lib/members';
import { Tooltip } from '../ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { MobileNav } from './Sidebar';

const PAGE_LABEL: Record<string, string> = {
  songs: 'Songs',
  practice: 'Practice',
  rehearsal: 'Rehearsal',
  'rehearsal-detail': 'Rehearsal detail',
  arrangement: 'Arrangement',
  bands: 'Band settings',
  profile: 'Profile',
};

/** Online bandmates, shown as their identity shapes. */
function Presence() {
  const { presence, connected } = useSocket();
  const { user, band, songs } = useAppState();
  const others = presence.filter((p) => p.userId !== user?.id);
  if (!band) return null;
  const looks = memberLooks(band.members);
  return (
    <div className="hidden items-center gap-2 sm:flex" aria-label="Bandmates online">
      <span className="sr-only">{connected ? 'Live sync connected' : 'Live sync offline'}</span>
      <Tooltip content={connected ? 'Live sync on' : 'Reconnecting…'}>
        <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-success' : 'bg-subtle'}`} aria-hidden />
      </Tooltip>
      <ul className="flex -space-x-1">
        {others.map((p) => {
          const song = songs.find((s) => s.id === p.songId);
          const where = `${PAGE_LABEL[p.page] ?? p.page}${song ? ` · ${song.title}` : ''}`;
          return (
            <li key={p.userId}>
              <Tooltip content={`${p.displayName} · ${where}`}>
                <span
                  tabIndex={0}
                  aria-label={`${p.displayName} is online, on ${where}`}
                  className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-page"
                >
                  <MemberShape instrument={p.instrument} alt={looks.get(p.userId)?.alt} size={14} />
                </span>
              </Tooltip>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function TopBar() {
  const { user, membership, bands, band, setCurrentBand } = useAppState();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const instrument = membership?.instrument ?? 'OTHER';
  const myAlt = band && user ? memberLooks(band.members).get(user.id)?.alt : false;

  return (
    <header className="z-20 flex h-[72px] shrink-0 items-center justify-between border-b border-line bg-white px-5 md:px-[33px]">
      <div className="flex items-center gap-4">
        <Link to="/songs" className="flex items-center gap-[10px] rounded-md" aria-label="Practice Trace home">
          <LogoMark />
          <span className="text-[15.5px] font-bold tracking-[-0.01em] text-ink">Practice Trace</span>
        </Link>
        <MobileNav />
      </div>
      <div className="flex items-center gap-3">
        <Presence />
        <DropdownMenu>
          <DropdownMenuTrigger
            className="flex h-[43px] items-center gap-[10px] rounded-[10px] border border-line bg-white pl-[13px] pr-[12px] hover:bg-page"
            aria-label={`Working as ${user?.displayName ?? ''}, ${INSTRUMENTS[instrument].label}. Open account menu`}
          >
            <span className="hidden text-[10px] font-bold uppercase tracking-[0.12em] text-muted sm:inline">Working as</span>
            <MemberShape instrument={instrument} alt={myAlt} size={14} />
            <span className="text-[12.5px] font-semibold text-ink">
              {user?.displayName ?? '…'}
              {membership && <span className="hidden sm:inline"> · {INSTRUMENTS[instrument].label}</span>}
            </span>
            <ChevronDown size={14} className="-ml-1 text-ink-2" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel>{user?.email}</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => navigate('/profile')}>
              <UserIcon size={14} aria-hidden /> Profile
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <Users size={14} aria-hidden /> Switch band
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {bands.map((b) => (
                  <DropdownMenuItem
                    key={b.id}
                    onSelect={() => {
                      setCurrentBand(b.id);
                      navigate('/songs');
                    }}
                  >
                    <span className="w-3.5">{b.id === band?.id && <Check size={13} aria-hidden />}</span>
                    {b.name}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => navigate('/bands?new=1')}>
                  <Plus size={14} aria-hidden /> Create or join a band
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuItem onSelect={() => navigate('/bands')}>
              <Settings2 size={14} aria-hidden /> Band settings & invites
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void signOut().then(() => navigate('/login'))}>
              <LogOut size={14} aria-hidden /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
