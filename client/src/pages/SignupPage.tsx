import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { authDestination, confirmationPath } from '@/lib/authDestination';
import { AuthLayout } from './AuthLayout';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';

type Errors = Partial<Record<'name' | 'email' | 'password' | 'confirm' | 'form', string>>;

export function SignupPage() {
  const { status, mode, signUp } = useAuth();
  const [params] = useSearchParams();
  const next = authDestination(params.get('next'));
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  if (status === 'authed') return <Navigate to={next} replace />;
  if (mode === 'dev') return <Navigate to="/login" replace />;

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Errors = {};
    if (!form.name.trim()) errs.name = 'Tell your band what to call you';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = 'Enter a valid email address';
    if (form.password.length < 8) errs.password = 'Use at least 8 characters';
    if (form.confirm !== form.password) errs.confirm = 'Passwords don’t match';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const { needsConfirmation } = await signUp(form.name.trim(), form.email.trim(), form.password, next);
      if (needsConfirmation) navigate(confirmationPath(next), { replace: true, state: { email: form.email.trim() } });
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout eyebrow="Get started" title="Create your account" subtitle={next.startsWith('/join/') ? 'Confirm your email to continue with your band invite.' : 'Confirm your email, then start a band or join one with an invite code.'}>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <Field id="name" label="Display name" error={errors.name}>
            <Input autoComplete="nickname" value={form.name} onChange={set('name')} maxLength={60} />
          </Field>
          <Field id="email" label="Email" error={errors.email}>
            <Input type="email" autoComplete="email" value={form.email} onChange={set('email')} />
          </Field>
          <Field id="password" label="Password" error={errors.password} hint="At least 8 characters">
            <Input type="password" autoComplete="new-password" value={form.password} onChange={set('password')} />
          </Field>
          <Field id="confirm" label="Confirm password" error={errors.confirm}>
            <Input type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
          </Field>
          {errors.form && (
            <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-[12px] font-medium text-danger">
              {errors.form}
            </p>
          )}
          <Button type="submit" variant="primary" size="lg" disabled={busy}>
            {busy ? 'Creating account…' : 'Create account'}
          </Button>
          <p className="text-center text-[12px] text-muted">
            Already have an account?{' '}
            <Link className="font-bold text-brand hover:underline" to={`/login?next=${encodeURIComponent(next)}`}>
              Sign in
            </Link>
          </p>
        </form>
    </AuthLayout>
  );
}
