import { useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { authDestination, confirmationPath } from '@/lib/authDestination';
import { Mail } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { useAuth } from '@/lib/auth';
import { api, errorMessage } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { MemberShape } from '@/components/music/MemberShape';
import { INSTRUMENTS } from '@/lib/members';
import type { Instrument } from '@/lib/types';
import { ErrorState, Skeleton } from '@/components/ui/states';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function DevSignIn({ next }: { next: string }) {
  const { devSignIn } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const users = useQuery({
    queryKey: ['dev-users'],
    queryFn: () => api<{ id: string; displayName: string; email: string; instrument: Instrument }[]>('/dev/users'),
  });
  if (users.isLoading) return <Skeleton className="h-40 w-full" />;
  if (users.error) return <ErrorState error={users.error} onRetry={() => users.refetch()} title="Dev sign-in unavailable" className="border-0 shadow-none" />;
  return (
    <div>
      <p className="mb-3 text-[12px] text-muted">
        Choose a musician to open the demo. To rehearse together, open another browser and choose a bandmate.
      </p>
      <ul className="flex flex-col gap-2">
        {users.data!.map((u) => (
          <li key={u.id}>
            <Button
              variant="outline"
              size="lg"
              className="w-full justify-start"
              disabled={!!busy}
              onClick={async () => {
                setBusy(u.id);
                setError(null);
                try {
                  await devSignIn(u.id);
                  window.location.replace(next);
                } catch (e) {
                  setError(errorMessage(e));
                  setBusy(null);
                }
              }}
            >
              <MemberShape instrument={u.instrument} size={15} />
              {busy === u.id ? 'Signing in…' : `Sign in as ${u.displayName} · ${INSTRUMENTS[u.instrument].label}`}
            </Button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-3 text-[12px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function LoginPage() {
  const { status, mode, signIn, sendMagicLink, sendPasswordReset } = useAuth();
  const [params] = useSearchParams();
  const next = authDestination(params.get('next'), '/songs');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [magicSent, setMagicSent] = useState(false);
  const [sentKind, setSentKind] = useState<'magic' | 'reset'>('magic');

  if (status === 'authed') return <Navigate to={next} replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!EMAIL_RE.test(email)) errs.email = 'Enter a valid email address';
    if (!password) errs.password = 'Enter your password';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      setUnconfirmed(false);
      await signIn(email.trim(), password);
    } catch (err) {
      setUnconfirmed(!!err && typeof err === 'object' && 'code' in err && err.code === 'email_not_confirmed');
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const onMagic = async () => {
    if (!EMAIL_RE.test(email)) return setErrors({ email: 'Enter your email to get a magic link' });
    setBusy(true);
    try {
      await sendMagicLink(email.trim(), next);
      setSentKind('magic');
      setMagicSent(true);
      setErrors({});
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const onForgot = async () => {
    if (!EMAIL_RE.test(email)) return setErrors({ email: 'Enter your email and we’ll send a reset link' });
    setBusy(true);
    try {
      await sendPasswordReset(email);
      setSentKind('reset');
      setMagicSent(true);
      setErrors({});
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout eyebrow="Welcome back" title="Sign in" subtitle="Mark the hard spots alone. Fix them together.">
      {mode === 'dev' ? (
        <DevSignIn next={next} />
      ) : magicSent ? (
        <div role="status" className="flex flex-col items-center gap-3 py-4 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand">
            <Mail size={18} aria-hidden />
          </span>
          <p className="text-[14px] font-bold">Check your inbox</p>
          <p className="text-[12px] text-muted">
            {sentKind === 'reset' ? `We sent a password reset link to ${email}.` : `We sent a sign-in link to ${email}.`}
          </p>
          <Button variant="link" onClick={() => setMagicSent(false)}>
            Use a password instead
          </Button>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <Field id="email" label="Email" error={errors.email}>
            <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field id="password" label="Password" error={errors.password}>
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <button type="button" onClick={onForgot} disabled={busy} className="-mt-2 self-end rounded text-[11px] font-semibold text-brand hover:underline">
            Forgot password?
          </button>
          {errors.form && (
            <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-[12px] font-medium text-danger">
              {errors.form}
            </p>
          )}
          {unconfirmed && <Link to={confirmationPath(next)} state={{ email: email.trim() }} className="text-sm font-semibold text-brand">Resend confirmation email</Link>}
          <Button type="submit" variant="primary" size="lg" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
          <Button variant="soft" size="lg" onClick={onMagic} disabled={busy}>
            <Mail size={14} aria-hidden /> Email me a magic link
          </Button>
          <p className="text-center text-[12px] text-muted">
            New here?{' '}
            <Link className="font-bold text-brand hover:underline" to={`/signup${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>
              Create an account
            </Link>
          </p>
        </form>
      )}
      <div className="mt-5 border-t border-line pt-4 text-center text-[13px] text-muted">
        Just exploring? <Link to="/demo" className="inline-flex min-h-11 items-center font-bold text-brand hover:underline">Try the demo</Link>
      </div>
    </AuthLayout>
  );
}
