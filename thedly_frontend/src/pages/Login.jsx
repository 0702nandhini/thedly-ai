import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import AIGlyph from '../components/AIGlyph';
import AuthLayout, { AuthError, AuthHeading } from '../components/AuthLayout';
import { Button, Field, GoogleIcon, PasswordInput, Segmented, Sheet, cx, passwordValid } from '../components/ui';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { googleEnabled, googleIdToken } from '../lib/firebase';
import { accountPath } from '../lib/nav';

const MODES = [{ key: 'signin', label: 'Sign in' }, { key: 'signup', label: 'Create account' }];
const COPY = {
  signin: ['Welcome back', 'Sign in to your wishlist, price alerts and AI picks.', 'Sign in'],
  signup: ['Join thedly', 'Free forever. Save products, track prices, get AI picks.', 'Create account'],
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EMPTY = { name: '', email: '', password: '', confirm: '' };

/** Emails a reset link; Google sign-in stays as the quick alternative. */
function ForgotPassword({ open, onClose, onGoogle, googleBusy, initialEmail }) {
  const [typed, setTyped] = useState(null); // null until edited, so it starts as the email from the sign-in form
  const [sentTo, setSentTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const email = (typed ?? initialEmail).trim().toLowerCase();

  const submit = async (e) => {
    e.preventDefault();
    if (!EMAIL.test(email)) return setError('Enter a valid email address');
    setBusy(true);
    setError('');
    try {
      await api('/auth/password/forgot', { method: 'POST', body: { email } });
      setSentTo(email);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={sentTo ? 'Check your inbox' : 'Forgot your password?'}>
      {sentTo ? (
        <div role="status">
          <p className="text-sm leading-relaxed text-muted">
            If <span className="font-semibold text-ink">{sentTo}</span> has a thedly account, a reset link is on its way. It works for 30 minutes.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted">Can&apos;t find it? Check your spam folder. We send up to 3 links an hour.</p>
          <div className="mt-6 flex gap-2">
            <Button variant="outline" onClick={() => setSentTo('')}>Try again</Button>
            <Button className="flex-1" onClick={onClose}>Done</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <p className="mb-5 text-sm text-muted">Enter your email and we&apos;ll send you a link to choose a new one.</p>
          <Field label="Your email" error={error}>
            <input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="you@example.com"
              value={typed ?? initialEmail} onChange={(e) => { setTyped(e.target.value); setError(''); }} aria-invalid={Boolean(error)} className={cx('field', error && 'border-danger/60')} />
          </Field>
          <Button type="submit" size="lg" loading={busy} className="mt-5 w-full text-sm">Email me a reset link</Button>
          {googleEnabled && (
            <Button variant="ghost" className="mt-2 w-full" loading={googleBusy} onClick={onGoogle}>
              {!googleBusy && <GoogleIcon />} Or continue with Google
            </Button>
          )}
        </form>
      )}
    </Sheet>
  );
}

export default function Login() {
  const { user, signIn } = useApp();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const mode = params.get('mode') === 'signup' ? 'signup' : 'signin';
  const signup = mode === 'signup';
  const [form, setForm] = useState(EMPTY);
  const [touched, setTouched] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null);
  const [forgot, setForgot] = useState(params.has('forgot')); // ?forgot=1 comes from security emails
  const [title, subtitle, cta] = COPY[mode];
  const destination = state?.from || (params.has('forgot') ? accountPath('security') : '/account');

  if (user) return <Navigate to={destination} replace />;

  const setMode = (key) => { setParams(key === 'signup' ? { mode: 'signup' } : {}, { replace: true, state }); setError(''); setTouched({}); };
  const set = (key) => (e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setError(''); };
  const touch = (key) => () => setTouched((t) => ({ ...t, [key]: true }));

  const email = form.email.trim().toLowerCase();
  const problems = {
    name: signup && form.name.trim().length < 2 && 'Enter your name (at least 2 letters)',
    email: !EMAIL.test(email) && 'Enter a valid email address',
    password: (signup ? !passwordValid(form.password) : !form.password) && (signup ? 'Password doesn’t meet the rules below' : 'Enter your password'),
    confirm: signup && form.confirm !== form.password && 'Passwords don’t match',
  };
  const show = (key) => touched[key] && problems[key];
  const matches = form.confirm && form.confirm === form.password;

  const finish = (session, to = destination) => {
    signIn(session);
    const first = session.user.name.split(' ')[0];
    toast.success(signup ? `Welcome to thedly, ${first}!` : `Welcome back, ${first}!`);
    navigate(to, { replace: true });
  };

  const submit = async (e) => {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true, confirm: true });
    if (Object.values(problems).some(Boolean)) return;
    setBusy('form');
    setError('');
    try {
      const body = signup ? { name: form.name.trim(), email, password: form.password } : { email, password: form.password };
      finish(await api(`/auth/${signup ? 'register' : 'login'}`, { method: 'POST', body }));
    } catch (err) {
      setError(err.message);
      if (!signup) setForm((f) => ({ ...f, password: '' }));
    } finally {
      setBusy(null);
    }
  };

  const google = async (to) => {
    setBusy('google');
    setError('');
    try {
      finish(await api('/auth/google', { method: 'POST', body: { id_token: await googleIdToken() } }), to);
    } catch (err) {
      if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(err.code)) return;
      if (err.code) console.error(err); // from Firebase, e.g. this domain isn't on its authorized list
      setError(err.code ? 'Google sign-in didn’t work. Allow pop-ups and try again, or use your email.' : err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <AuthLayout
      footer={<>
        <AIGlyph className="mr-1.5 inline size-4 align-text-bottom" />
        Signed up with Google? Add a password any time in <span className="whitespace-nowrap font-semibold text-ink">Profile → Security</span>.
      </>}
    >
      <AnimatePresence mode="wait">
        <motion.div key={mode} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
          <AuthHeading title={title}>{subtitle}</AuthHeading>
        </motion.div>
      </AnimatePresence>

      <Segmented options={MODES} value={mode} onChange={setMode} id="auth-mode" className="mt-8" />

      {googleEnabled && (
        <>
          <Button variant="light" size="lg" onClick={() => google()} loading={busy === 'google'} disabled={Boolean(busy)} className="mt-6 w-full text-sm">
            {busy !== 'google' && <GoogleIcon />} Continue with Google
          </Button>
          <div className="my-6 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[.22em] text-muted">
            <span className="h-px flex-1 bg-line-strong/70" />or with email<span className="h-px flex-1 bg-line-strong/70" />
          </div>
        </>
      )}

      <AuthError>{error}</AuthError>

      <form onSubmit={submit} noValidate className={cx('space-y-4', !googleEnabled && 'mt-6')}>
        <AnimatePresence initial={false}>
          {signup && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <Field label="Full name" error={show('name')}>
                <input maxLength={60} autoComplete="name" value={form.name} onChange={set('name')} onBlur={touch('name')} aria-invalid={Boolean(show('name'))}
                  className={cx('field', show('name') && 'border-danger/60')} placeholder="Priya Raman" />
              </Field>
            </motion.div>
          )}
        </AnimatePresence>
        <Field label="Email" error={show('email')}>
          <input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={form.email} onChange={set('email')} onBlur={touch('email')}
            aria-invalid={Boolean(show('email'))} className={cx('field', show('email') && 'border-danger/60')} placeholder="you@example.com" />
        </Field>
        <Field label="Password" error={!signup && show('password')}
          action={!signup && <button type="button" onClick={() => setForgot(true)} className="-m-2.5 cursor-pointer p-2.5 font-semibold text-coral hover:underline">Forgot password?</button>}>
          <PasswordInput
            value={form.password} onChange={set('password')} onBlur={touch('password')} invalid={Boolean(show('password'))}
            autoComplete={signup ? 'new-password' : 'current-password'}
            placeholder={signup ? 'Create a password' : 'Your password'}
            showStrength={signup}
          />
        </Field>
        {signup && (
          <Field label="Confirm password" error={show('confirm')}
            action={matches && <span className="flex items-center gap-1 font-semibold text-teal"><Check className="size-3.5" strokeWidth={3} /> Matches</span>}>
            <PasswordInput value={form.confirm} onChange={set('confirm')} onBlur={touch('confirm')} invalid={Boolean(show('confirm'))}
              autoComplete="new-password" placeholder="Type it again" />
          </Field>
        )}
        <Button type="submit" size="lg" loading={busy === 'form'} disabled={Boolean(busy)} className="w-full text-sm">
          {cta} {busy !== 'form' && <ArrowRight className="size-4" />}
        </Button>
        {signup && (
          <p className="text-center text-xs text-muted">Use 8+ characters with at least one letter and one number.</p>
        )}
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {signup ? 'Already have an account? ' : 'New to thedly? '}
        <button type="button" onClick={() => setMode(signup ? 'signin' : 'signup')} className="cursor-pointer py-1.5 font-bold text-ink underline decoration-coral decoration-2 underline-offset-4 hover:text-coral">
          {signup ? 'Sign in' : 'Create an account'}
        </button>
      </p>

      <ForgotPassword open={forgot} onClose={() => setForgot(false)} initialEmail={form.email} googleBusy={busy === 'google'}
        onGoogle={async () => { await google(accountPath('security')); setForgot(false); }} />
    </AuthLayout>
  );
}
