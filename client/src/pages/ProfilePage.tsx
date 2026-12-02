import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useAppState } from '@/lib/appState';
import { useBandMutations } from '@/hooks/queries';
import { usePresencePage } from '@/lib/socket';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { MemberShape } from '@/components/music/MemberShape';
import { INSTRUMENTS } from '@/lib/members';
import { errorMessage } from '@/lib/api';

export function ProfilePage() {
  const { user, bands } = useAppState();
  const { updateProfile } = useBandMutations();
  const [name, setName] = useState(user?.displayName ?? '');
  const [error, setError] = useState<string>();
  usePresencePage('profile');

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Display name can’t be empty');
    setError(undefined);
    updateProfile.mutate(name.trim(), { onSuccess: () => toast.success('Profile updated'), onError: (err) => setError(errorMessage(err)) });
  };

  return (
    <div className="max-w-[560px]">
      <p className="eyebrow">Account</p>
      <h1 className="page-title mt-[5px]">Profile</h1>
      <form onSubmit={onSubmit} noValidate className="card mt-6 flex flex-col gap-4 p-5">
        <Field id="display-name" label="Display name" error={error} hint="Shown to your bandmates on traces and presence.">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        </Field>
        <Field id="email" label="Email">
          <Input value={user?.email ?? ''} disabled readOnly />
        </Field>
        <Button type="submit" variant="primary" disabled={updateProfile.isPending || name === user?.displayName} className="self-start">
          {updateProfile.isPending ? 'Saving…' : 'Save profile'}
        </Button>
      </form>
      <section className="card mt-5 p-5" aria-labelledby="my-bands">
        <h2 id="my-bands" className="text-[13px] font-bold">
          Bands
        </h2>
        <ul className="mt-2 divide-y divide-line-soft">
          {bands.map((b) => {
            const m = b.members.find((x) => x.userId === user?.id);
            return (
              <li key={b.id} className="flex items-center gap-3 py-2.5 text-[13px]">
                {m && <MemberShape instrument={m.instrument} size={16} />}
                <span className="flex-1 font-semibold">{b.name}</span>
                <span className="text-[11px] text-muted">
                  {m ? INSTRUMENTS[m.instrument].label : ''} · {m?.role === 'OWNER' ? 'Owner' : 'Member'}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
