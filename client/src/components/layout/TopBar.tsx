import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, LogOut, RefreshCw, Settings2, User as UserIcon, Users, Check, Plus, WifiOff } from 'lucide-react';
import { LogoMark } from './Logo';
import { MemberShape } from '../music/MemberShape';
import { useAppState } from '@/lib/appState';
import { useAuth } from '@/lib/auth';
import { useSocket } from '@/lib/socket';
import { api, errorMessage } from '@/lib/api';
import { INSTRUMENTS, memberLooks } from '@/lib/members';
import type { Instrument } from '@/lib/types';
import { Tooltip } from '../ui/tooltip';
import { toast } from 'sonner';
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

const PAGE_LABEL: Record<string, string> = {
  songs: 'Songs',
  practice: 'Practice',
  rehearsal: 'Rehearsal',
  'rehearsal-detail': 'Rehearsal detail',
  arrangement: 'Arrangement',
  bands: 'Band settings',
  profile: 'Profile',
};

/** Online bandmates and honest offline recovery (shown only when needed). */
function SyncAndPresence() {
  const { presence, syncState, syncError, reconnect } = useSocket();
  const { user, band, songs } = useAppState();
  const others = presence.filter((p) => p.userId !== user?.id);

  return (
    <div className="flex items-center gap-2.5">
      {syncState === 'offline' && (
        <button
          type="button"
          onClick={reconnect}
          title={syncError ?? 'Live band sync is offline. Click to reconnect.'}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line bg-page px-3 text-[12.5px] font-semibold text-ink-2 hover:bg-surface-subtle"
        >
          <WifiOff size={14} className="text-danger" aria-hidden />
          <span>Sync offline</span>
          <span className="text-brand-700 underline underline-offset-2">Retry</span>
        </button>
      )}
      {syncState === 'reconnecting' && (
        <span className="hidden text-[12.5px] font-medium text-muted sm:inline" role="status">
          Reconnecting sync…
        </span>
      )}
      {band && others.length > 0 && (
        <ul className="hidden items-center -space-x-1 sm:flex" aria-label="Bandmates online">
          {others.map((p) => {
            const looks = memberLooks(band.members);
            const song = songs.find((s) => s.id === p.songId);
            const where = `${PAGE_LABEL[p.page] ?? p.page}${song ? ` · ${song.title}` : ''}`;
            return (
              <li key={p.userId}>
                <Tooltip content={`${p.displayName} · ${where}`}>
                  <span
                    tabIndex={0}
                    aria-label={`${p.displayName} is online, on ${where}`}
                    className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-card bg-page"
                  >
                    <MemberShape instrument={p.instrument} alt={looks.get(p.userId)?.alt} size={14} />
                  </span>
                </Tooltip>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function TopBar() {
  const { user, membership, bands, band, setCurrentBand } = useAppState();
  const { signOut, mode, devSignIn } = useAuth();
  const navigate = useNavigate();
  const instrument = membership?.instrument ?? 'OTHER';
  const myAlt = band && user ? memberLooks(band.members).get(user.id)?.alt : false;

  const demoUsers = useQuery({
    queryKey: ['dev-users'],
    queryFn: () => api<{ id: string; displayName: string; email: string; instrument: Instrument }[]>('/dev/users'),
    enabled: mode === 'dev',
  });

  const handleSwitchPersona = async (userId: string, name: string) => {
    try {
      await devSignIn(userId);
      toast.success(`Working as ${name}`);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <header className="z-20 flex h-[56px] shrink-0 items-center justify-between gap-4 border-b border-line bg-card px-4 md:h-[64px] md:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          to="/songs"
          className="flex min-h-[44px] items-center gap-2.5 rounded-md pr-1 whitespace-nowrap shrink-0"
          aria-label="Practice Trace home"
        >
          <LogoMark size={28} />
          <span className="text-[16px] font-bold tracking-[-0.015em] text-ink">Practice Trace</span>
        </Link>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <SyncAndPresence />
        <DropdownMenu>
          <DropdownMenuTrigger
            className="flex min-h-[44px] items-center gap-2 rounded-lg border border-line bg-card px-3 hover:bg-page whitespace-nowrap"
            aria-label={`Working as ${user?.displayName ?? ''}, ${INSTRUMENTS[instrument].label}. Open account menu`}
          >
            <MemberShape instrument={instrument} alt={myAlt} size={16} />
            <span className="text-[13.5px] font-semibold text-ink">
              {user?.displayName ?? '…'}
              {membership && <span className="hidden sm:inline text-muted font-normal"> · {INSTRUMENTS[instrument].label}</span>}
            </span>
            <ChevronDown size={15} className="text-muted" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel className="text-[12px] text-muted">{user?.email}</DropdownMenuLabel>
            {mode === 'dev' && demoUsers.data && demoUsers.data.length > 0 && (
              <>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="min-h-[44px] text-[13.5px]">
                    <RefreshCw size={14} aria-hidden /> Switch musician
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-56">
                    {demoUsers.data.map((u) => (
                      <DropdownMenuItem
                        key={u.id}
                        className="min-h-[44px] gap-2.5 text-[13.5px]"
                        onSelect={() => void handleSwitchPersona(u.id, u.displayName)}
                      >
                        <MemberShape instrument={u.instrument} size={14} />
                        <span className="flex-1 font-medium">{u.displayName}</span>
                        <span className="text-[12px] text-muted">{INSTRUMENTS[u.instrument].label}</span>
                        {u.id === user?.id && <Check size={14} className="text-brand" aria-hidden />}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem className="min-h-[44px] text-[13.5px]" onSelect={() => navigate('/profile')}>
              <UserIcon size={14} aria-hidden /> Profile
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="min-h-[44px] text-[13.5px]">
                <Users size={14} aria-hidden /> Switch band
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {bands.map((b) => (
                  <DropdownMenuItem
                    key={b.id}
                    className="min-h-[44px] text-[13.5px]"
                    onSelect={() => {
                      setCurrentBand(b.id);
                      navigate('/songs');
                    }}
                  >
                    <span className="w-4">{b.id === band?.id && <Check size={14} aria-hidden />}</span>
                    {b.name}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem className="min-h-[44px] text-[13.5px]" onSelect={() => navigate('/bands?new=1')}>
                  <Plus size={14} aria-hidden /> Create or join a band
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuItem className="min-h-[44px] text-[13.5px]" onSelect={() => navigate('/bands')}>
              <Settings2 size={14} aria-hidden /> Band settings &amp; invites
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="min-h-[44px] text-[13.5px]" onSelect={() => void signOut().then(() => navigate('/login'))}>
              <LogOut size={14} aria-hidden /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
