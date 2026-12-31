import { ArrowRight, KeyRound } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import AuthLayout, { AuthError, AuthHeading } from '../components/AuthLayout';
import { Button, NewPasswordFields, newPasswordReady } from '../components/ui';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';

/** Opened from the reset email: /reset-password#<token> */
export default function ResetPassword() {
  const { signIn } = useApp();
  const navigate = useNavigate();
  const token = useLocation().hash.slice(1);
  const [form, setForm] = useState({ next: '', confirm: '' });
  const [error, setError] = useState(token ? '' : 'This reset link is incomplete. Please request a new one.');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      signIn(await api('/auth/password/reset', { method: 'POST', body: { token, new_password: form.next } }));
      toast.success('Password changed. You’re signed in.');
      navigate('/account', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <span className="mb-6 grid size-14 place-items-center rounded-2xl bg-peach text-coral"><KeyRound className="size-6" /></span>
      <AuthHeading title="Choose a new password">You’ll be signed in here and signed out on every other device.</AuthHeading>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <AuthError>{error}</AuthError>
        <NewPasswordFields form={form} onChange={(key, value) => setForm((f) => ({ ...f, [key]: value }))} />
        <Button type="submit" size="lg" loading={busy} disabled={!token || !newPasswordReady(form)} className="w-full text-sm">
          Save and sign in {!busy && <ArrowRight className="size-4" />}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        Link not working?{' '}
        <Link to="/login?forgot=1" className="font-bold text-ink underline decoration-coral decoration-2 underline-offset-4 hover:text-coral">Get a new one</Link>
      </p>
    </AuthLayout>
  );
}
