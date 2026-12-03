import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';
import { useAuth } from '@/lib/auth';
import { authDestination } from '@/lib/authDestination';
import { errorMessage } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/label';
import { Input } from '@/components/ui/input';

export function ConfirmationPage() {
  const { status, resendConfirmation } = useAuth();
  const [params] = useSearchParams();
  const location = useLocation();
  const next = authDestination(params.get('next'));
  const [email, setEmail] = useState<string>(location.state?.email ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [linkError] = useState(() => new URLSearchParams(location.hash.slice(1)).has('error') || params.has('error'));
  useEffect(() => {
    if (!remaining) return;
    const timer = window.setTimeout(() => setRemaining(remaining - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining]);

  if (status === 'loading') return <AuthLayout eyebrow="Account verification" title="Checking your session"><p role="status">One moment…</p></AuthLayout>;
  if (status === 'authed' && !linkError) return <Navigate to={next} replace />;

  async function resend(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setResent(false);
    try {
      await resendConfirmation(email.trim(), next);
      setResent(true);
      setRemaining(60);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout eyebrow="Account verification" title={linkError ? 'Request a fresh link' : 'Confirm your email'}
      subtitle={linkError ? 'This confirmation link could not be used. Request another below.' : 'Open the confirmation link in your inbox, then continue to your band. Check spam if it hasn’t arrived.'}>
      <form onSubmit={resend} className="flex flex-col gap-4">
        <Field id="confirm-email" label="Signup email"><Input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></Field>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {resent && <p role="status" className="text-sm">If this account is awaiting confirmation, check your inbox for a new link.</p>}
        <Button type="submit" disabled={busy || remaining > 0}>{busy ? 'Requesting…' : remaining ? `Resend in ${remaining}s` : 'Resend confirmation email'}</Button>
        <Link className="text-center text-sm font-semibold text-brand" to={'/login?next=' + encodeURIComponent(next)}>Already confirmed? Sign in</Link>
      </form>
    </AuthLayout>
  );
}
