import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { AuthLayout } from './AuthLayout';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';

/** Landing page for the password-reset email link (Supabase signs the user in via the URL). */
export function ResetPasswordPage() {
  const { status, updatePassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirm?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (password.length < 8) errs.password = 'Use at least 8 characters';
    if (confirm !== password) errs.confirm = 'Passwords don’t match';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await updatePassword(password);
      toast.success('Password updated');
      navigate('/songs', { replace: true });
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout eyebrow="Account" title="Set a new password">
      {status === 'loading' ? (
        <p role="status" className="text-[12px] text-muted">
          Checking your reset link…
        </p>
      ) : status === 'anon' ? (
        <div className="flex flex-col gap-3 text-[12px] text-muted">
          <p>This reset link is invalid or has expired.</p>
          <Link to="/login" className="font-bold text-brand hover:underline">
            Back to sign in to request a new one
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <Field id="new-password" label="New password" error={errors.password} hint="At least 8 characters">
            <Input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field id="confirm-password" label="Confirm new password" error={errors.confirm}>
            <Input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
          {errors.form && (
            <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-[12px] font-medium text-danger">
              {errors.form}
            </p>
          )}
          <Button type="submit" variant="primary" size="lg" disabled={busy}>
            {busy ? 'Saving…' : 'Update password'}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
