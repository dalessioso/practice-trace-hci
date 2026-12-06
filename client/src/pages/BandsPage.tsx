import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Copy, RefreshCw, Link2, Crown } from 'lucide-react';
import { toast } from 'sonner';
import { useAppState } from '@/lib/appState';
import { useBandMutations } from '@/hooks/queries';
import { usePresencePage } from '@/lib/socket';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { InstrumentSelect } from '@/components/music/InstrumentSelect';
import { MemberShape } from '@/components/music/MemberShape';
import { INSTRUMENTS, memberLooks } from '@/lib/members';
import { ApiError, errorMessage } from '@/lib/api';
import type { Instrument } from '@/lib/types';
import { LoadingCard, ErrorState } from '@/components/ui/states';
import { ConfirmDialog } from '@/components/ui/confirm';
import type { BandMember } from '@/lib/types';

function CreateBandCard() {
  const { create } = useBandMutations();
  const { setCurrentBand } = useAppState();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [instrument, setInstrument] = useState<Instrument>('GUITAR');
  const [error, setError] = useState<string>();

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Give your band a name');
    setError(undefined);
    create.mutate(
      { name: name.trim(), instrument },
      {
        onSuccess: (band) => {
          setCurrentBand(band.id);
          toast.success(`Created ${band.name}`);
          navigate('/bands', { replace: true });
        },
        onError: (err) => setError(err instanceof ApiError ? (err.fieldErrors().name ?? err.message) : errorMessage(err)),
      },
    );
  };

  return (
    <form aria-label="Create a band" onSubmit={onSubmit} noValidate className="card flex flex-col gap-4 p-5">
      <div>
        <h2 className="mt-1 text-[17px] font-extrabold tracking-[-0.02em]">Create a band</h2>
        <p className="mt-1 text-sm text-muted">Name your band and choose your instrument. You’ll get a link to invite the other musicians.</p>
      </div>
      <Field id="band-name" label="Band name" error={error}>
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Your band’s name" />
      </Field>
      <Field id="band-instrument" label="Your instrument">
        <InstrumentSelect value={instrument} onChange={setInstrument} />
      </Field>
      <Button type="submit" variant="primary" disabled={create.isPending}>
        {create.isPending ? 'Creating…' : 'Create band'}
      </Button>
    </form>
  );
}

function JoinBandCard({ initialCode = '' }: { initialCode?: string }) {
  const { join } = useBandMutations();
  const { setCurrentBand } = useAppState();
  const navigate = useNavigate();
  const [code, setCode] = useState(initialCode);
  const [instrument, setInstrument] = useState<Instrument>('BASS');
  const [error, setError] = useState<string>();

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (code.trim().length < 4) return setError('Enter the invite code your bandmate shared');
    setError(undefined);
    join.mutate(
      { inviteCode: code.trim().toUpperCase(), instrument },
      {
        onSuccess: (band) => {
          setCurrentBand(band.id);
          toast.success(`Joined ${band.name}`);
          navigate('/bands', { replace: true });
        },
        onError: (err) => setError(errorMessage(err)),
      },
    );
  };

  return (
    <form aria-label="Join a band" onSubmit={onSubmit} noValidate className="card flex flex-col gap-4 p-5">
      <div>
        <h2 className="mt-1 text-[17px] font-extrabold tracking-[-0.02em]">Join a band</h2>
        <p className="mt-1 text-sm text-muted">{initialCode ? 'Your invite code is filled in. Choose your instrument to join.' : 'Use the code your bandmate shared and choose the part you play.'}</p>
      </div>
      <Field id="invite-code" label="Invite code" error={error}>
        <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={16} placeholder="Enter invite code" className="font-mono tracking-[0.15em]" />
      </Field>
      <Field id="join-instrument" label="Your instrument">
        <InstrumentSelect value={instrument} onChange={setInstrument} />
      </Field>
      <Button type="submit" variant="soft" disabled={join.isPending}>
        {join.isPending ? 'Joining…' : 'Join band'}
      </Button>
    </form>
  );
}

function CurrentBand() {
  const { band, user, membership } = useAppState();
  const { rotateInvite, updateMember, removeMember, rename } = useBandMutations();
  const navigate = useNavigate();
  const [bandName, setBandName] = useState(band?.name ?? '');
  const [removing, setRemoving] = useState<BandMember | null>(null);
  if (!band) return null;
  const isOwner = membership?.role === 'OWNER';
  const looks = memberLooks(band.members);
  const link = `${window.location.origin}/join/${band.inviteCode}`;
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${what} copied`);
    } catch {
      toast.error('Couldn’t copy — select and copy it manually');
    }
  };

  return (
    <section className="card p-5" aria-label="Current band">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Current band</p>
          {isOwner ? (
            <form
              className="mt-1 flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!bandName.trim()) return toast.error('Band name can’t be empty');
                rename.mutate({ bandId: band.id, name: bandName.trim() }, { onSuccess: () => toast.success('Band renamed'), onError: (err) => toast.error(errorMessage(err)) });
              }}
            >
              <label htmlFor="rename-band" className="sr-only">
                Band name
              </label>
              <Input id="rename-band" value={bandName} onChange={(e) => setBandName(e.target.value)} className="h-9 w-full max-w-[240px] text-[17px] font-extrabold" maxLength={80} />
              {bandName !== band.name && (
                <Button type="submit" size="sm" variant="soft" disabled={rename.isPending}>
                  Save
                </Button>
              )}
            </form>
          ) : (
            <h2 id="current-band" className="mt-1 text-[20px] font-extrabold tracking-[-0.02em]">
              {band.name}
            </h2>
          )}
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-muted">Invite code</span>
            <code className="rounded-md bg-chip px-2 py-1 font-mono text-[13px] font-bold tracking-[0.15em]">{band.inviteCode}</code>
            <Button size="icon" variant="ghost" aria-label="Copy invite code" onClick={() => copy(band.inviteCode, 'Invite code')}>
              <Copy size={14} aria-hidden />
            </Button>
            {isOwner && (
              <Button
                size="icon"
                variant="ghost"
                aria-label="Generate a new invite code"
                onClick={() => rotateInvite.mutate(band.id, { onSuccess: () => toast.success('New invite code generated') })}
              >
                <RefreshCw size={14} aria-hidden />
              </Button>
            )}
          </div>
          <Button size="sm" variant="soft" onClick={() => copy(link, 'Invite link')}>
            <Link2 size={13} aria-hidden /> Copy invite link
          </Button>
        </div>
      </div>

      <p className="mt-4 text-sm text-muted">Send the invite link to a bandmate. After signing in, they can choose their instrument and join this roster.</p>
      <h3 className="mt-6 text-[14px] font-bold">Members ({band.members.length})</h3>
      <ul className="mt-2 divide-y divide-line-soft">
        {band.members.map((m) => {
          const canEdit = m.userId === user?.id || isOwner;
          return (
            <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
              <MemberShape instrument={m.instrument} alt={looks.get(m.userId)?.alt} size={20} />
              <div className="min-w-[140px] flex-1">
                <p className="flex items-center gap-1.5 text-[14px] font-bold text-ink">
                  {m.user.displayName}
                  {m.userId === user?.id && <span className="text-[12px] font-semibold text-brand-700">(you)</span>}
                  {m.role === 'OWNER' && <Crown size={13} className="text-drums" aria-label="Owner" />}
                </p>
                <p className="text-[12px] text-muted">{m.user.email}</p>
              </div>
              {canEdit ? (
                <InstrumentSelect
                  aria-label={`Instrument for ${m.user.displayName}`}
                  className="h-9 w-[155px]"
                  value={m.instrument}
                  onChange={(instrument) =>
                    updateMember.mutate({ bandId: band.id, memberId: m.id, instrument }, { onSuccess: () => toast.success(`${m.user.displayName} now plays ${INSTRUMENTS[instrument].label}`), onError: (err) => toast.error(errorMessage(err)) })
                  }
                />
              ) : (
                <span className="text-[13px] font-medium text-ink-2">{INSTRUMENTS[m.instrument].label}</span>
              )}
              {m.role !== 'OWNER' && canEdit && (
                <Button size="sm" variant="danger-ghost" onClick={() => setRemoving(m)}>
                  {m.userId === user?.id ? 'Leave' : 'Remove'}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <Button asChild variant="primary" className="mt-4"><Link to="/songs">Open band songs</Link></Button>
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={removing?.userId === user?.id ? `Leave ${band.name}?` : `Remove ${removing?.user.displayName}?`}
        description={
          removing?.userId === user?.id
            ? 'You’ll lose access to this band’s songs, rehearsals and queue. You can rejoin with the invite code.'
            : 'They’ll lose access to this band’s songs, rehearsals and queue. They can rejoin with the invite code.'
        }
        confirmLabel={removing?.userId === user?.id ? 'Leave band' : 'Remove'}
        danger
        busy={removeMember.isPending}
        onConfirm={() => {
          const m = removing;
          if (!m) return;
          removeMember.mutate(
            { bandId: band.id, memberId: m.id },
            {
              onSuccess: () => {
                setRemoving(null);
                toast.success(m.userId === user?.id ? `You left ${band.name}` : `Removed ${m.user.displayName}`);
                if (m.userId === user?.id) navigate('/bands');
              },
              onError: (err) => toast.error(errorMessage(err)),
            },
          );
        }}
      />
    </section>
  );
}

export function BandsPage() {
  const { band, bands, meLoading, meError, refetchMe } = useAppState();
  const [params] = useSearchParams();
  usePresencePage('bands');
  if (meLoading) return <LoadingCard label="Loading bands" />;
  if (meError) return <ErrorState error={meError} onRetry={refetchMe} />;
  const onboarding = bands.length === 0;
  const code = params.get('code')?.trim().toUpperCase() ?? '';
  const choosing = onboarding || params.get('new') === '1' || !!code;
  return (
    <div className="max-w-[920px]">
      <h1 className="page-title">{choosing ? (code ? 'Join your band' : 'Start or join a band') : 'Your band'}</h1>
      {choosing ? (
        <div className={code ? 'mt-6 max-w-md' : 'mt-6 grid gap-5 md:grid-cols-2'}>
          {!code && <CreateBandCard />}
          <JoinBandCard key={code} initialCode={code} />
        </div>
      ) : (
        <div className="mt-6">
          <CurrentBand key={band?.id} />
          <Link to="/bands?new=1" className="mt-4 inline-block text-sm font-semibold text-brand">Create or join another band</Link>
        </div>
      )}
    </div>
  );
}
