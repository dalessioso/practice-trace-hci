import { useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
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
  const next = params.get('next') || '/songs';
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [confirmSent, setConfirmSent] = useState(false);

  if (status === 'authed') return <Navigate to={next} replace />;
  if (mode === 'dev') return <Navigate to="/login" replace />;

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Errors = {};
    if (!form.name.trim()) errs.name = 'Tell your band what to call you';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = 'Enter a valid email address';
    if (form.password.length < 8) errs.password = 'Use at least 8 characters';
    if (form.confirm !== form.password) errs.confirm = 'Passwords don’t match';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const { needsConfirmation } = await signUp(form.name.trim(), form.email, form.password);
      if (needsConfirmation) setConfirmSent(true);
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout eyebrow="Get started" title="Create your account" subtitle="Then start a band or join one with an invite code.">
      {confirmSent ? (
        <div role="status" className="flex flex-col items-center gap-3 py-4 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand">
            <MailCheck size={18} aria-hidden />
          </span>
          <p className="text-[14px] font-bold">Confirm your email</p>
          <p className="text-[12px] text-muted">We sent a confirmation link to {form.email}. Open it to finish signing up.</p>
        </div>
      ) : (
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
            <Link className="font-bold text-brand hover:underline" to="/login">
              Sign in
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
