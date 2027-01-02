import { motion } from 'motion/react';
import {
  ArrowRight, Bell, BellRing, CalendarDays, Download, Heart, History, KeyRound, Lock, LogOut, Mail, MapPin,
  MonitorSmartphone, Pencil, Phone, Scale, Search, ShieldAlert, Trash2, TriangleAlert,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import ProductCard, { ProductRow } from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import Rail from '../components/Rail';
import WishlistTotals from '../components/WishlistTotals';
import AIGlyph from '../components/AIGlyph';
import { DotPatch } from '../components/Decor';
import { Avatar, Button, CardSkeleton, Chip, Empty, Field, GoogleIcon, LoadError, NewPasswordFields, Page, PasswordInput, Script, Sheet, cx, grid, newPasswordReady } from '../components/ui';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { clearChats } from '../lib/chats';
import { CATEGORIES, inr, longDate, plural, timeAgo, toggleItem } from '../lib/format';
import { useApi, useSessionState } from '../lib/hooks';
import { ACCOUNT_SECTIONS, accountPath, searchPath } from '../lib/nav';

const PROFILE_FIELDS = ['name', 'phone', 'location', 'bio', 'interests'];
const filled = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(v?.trim?.()));
const completion = (user) => Math.round((PROFILE_FIELDS.filter((k) => filled(user[k])).length / PROFILE_FIELDS.length) * 100);

/** Runs an API action with toast feedback; returns the result or undefined on error. */
async function run(action, success) {
  try {
    const result = await action();
    if (success) toast.success(success);
    return result;
  } catch (e) {
    toast.error(e.message);
    return undefined;
  }
}

/* ───────────────────────── Building blocks ───────────────────────── */

function PanelHeader({ title, children, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4 sm:mb-6">
      <div>
        <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h2>
        {children && <p className="mt-1.5 text-sm text-muted">{children}</p>}
      </div>
      {action}
    </div>
  );
}

function Section({ icon: Icon, title, description, children, danger }) {
  return (
    <div className={cx('card rounded-3xl p-5 sm:p-6', danger && 'border-danger/25 bg-danger/[.03]')}>
      <div className="flex items-start gap-4">
        <span className={cx('grid size-10 shrink-0 place-items-center rounded-xl border', danger ? 'border-danger/30 bg-danger/10 text-danger' : 'border-transparent bg-peach text-coral')}>
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">{title}</h3>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
      </div>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

/** `selectionFor(product)` makes the cards selectable. */
function ProductGrid({ items, loading, selectionFor }) {
  return <div className={grid}>{loading ? <CardSkeleton count={4} /> : items.map((p, i) => <ProductCard key={p.id} product={p} index={i} selection={selectionFor?.(p)} />)}</div>;
}

/* ───────────────────────── Panels ───────────────────────── */

function Overview({ go }) {
  const { user, wishlist, compare } = useApp();
  const { data, loading, error, reload } = useApi('/me/for-you');
  const score = completion(user);
  const tiles = [
    ['wishlist', 'Saved', wishlist.size, Heart],
    ['alerts', 'Price alerts', user.stats?.alerts ?? 0, Bell],
    ['history', 'Searches', user.stats?.searches ?? 0, History],
    [null, 'Comparing', compare.length, Scale],
  ];

  return (
    <>
      <PanelHeader title={<>Vanakkam, <Script className="text-[1.15em]">{user.name.split(' ')[0]}</Script></>}>
        Here&apos;s what&apos;s happening with your shopping.
      </PanelHeader>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([key, label, value, Icon]) => {
          const body = (
            <>
              <Icon className="size-4 text-coral" />
              <p className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:mt-4">{value}</p>
              <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[.12em] text-muted">{label}</p>
            </>
          );
          const cls = 'card rounded-2xl p-4 text-left transition hover:border-line-strong';
          return key
            ? <button key={label} onClick={() => go(key)} className={cx(cls, 'cursor-pointer')}>{body}</button>
            : <Link key={label} to="/compare" className={cls}>{body}</Link>;
        })}
      </div>

      {(score < 100 || !user.has_password) && (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {score < 100 && (
            <button onClick={() => go('profile')} className="card flex cursor-pointer items-center gap-4 rounded-2xl p-4 text-left transition hover:border-coral/40">
              <div className="relative size-12 shrink-0">
                <svg viewBox="0 0 36 36" className="size-full -rotate-90"><circle cx="18" cy="18" r="15" fill="none" stroke="#f3e2d7" strokeWidth="3" /><circle cx="18" cy="18" r="15" fill="none" stroke="#ef6b4f" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${score * 0.942} 100`} /></svg>
                <span className="absolute inset-0 grid place-items-center font-mono text-[10px]">{score}%</span>
              </div>
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold">Complete your profile</p><p className="text-xs text-muted">Add interests for sharper AI picks.</p></div>
              <ArrowRight className="size-4 text-muted" />
            </button>
          )}
          {!user.has_password && (
            <button onClick={() => go('security')} className="card flex cursor-pointer items-center gap-4 rounded-2xl border-gold/25 p-4 text-left transition hover:border-gold/50">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-gold/10"><KeyRound className="size-5 text-gold" /></span>
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold">Set a password</p><p className="text-xs text-muted">Sign in with email too, not just Google.</p></div>
              <ArrowRight className="size-4 text-muted" />
            </button>
          )}
        </div>
      )}

      <div className="mb-4 mt-9 sm:mb-5 sm:mt-10">
        <h3 className="flex items-center gap-2 font-display text-xl font-extrabold tracking-tight"><AIGlyph className="size-5" /> Picked for you</h3>
        <p className="mt-1 text-xs text-muted">{data && !data.personalized ? 'Popular now. Save or search to personalise.' : 'From your wishlist, alerts and searches.'}</p>
      </div>
      {loading ? <ProductGrid loading /> : error ? <LoadError title="Couldn’t load your picks" error={error} onRetry={reload} /> : <ProductRow items={data?.products ?? []} />}
    </>
  );
}

function Wishlist() {
  const { user, wishlist } = useApp();
  const { data, loading, error, reload } = useApi('/me/wishlist');
  const [sending, setSending] = useState(false);
  const [selectedIds, setSelectedIds] = useSessionState('thedly_wishlist_selected', []);
  const items = (data ?? []).filter((p) => wishlist.has(p.id));
  const selected = items.filter((p) => selectedIds.includes(p.id));
  const selectionFor = (p) => ({ active: selectedIds.includes(p.id), toggle: () => setSelectedIds((ids) => toggleItem(ids, p.id)) });
  const emailList = async () => {
    setSending(true);
    await run(() => api('/me/wishlist-email', { method: 'POST' }), `Wishlist sent to ${user.email}`);
    setSending(false);
  };
  return (
    <>
      <PanelHeader title="Wishlist" action={items.length > 0 && <Button variant="outline" size="sm" loading={sending} onClick={emailList}>{!sending && <Mail className="size-3.5" />} Email me this list</Button>}>{plural(items.length, 'saved product')}</PanelHeader>
      {items.length > 0 && <WishlistTotals items={items} selected={selected} onSelect={setSelectedIds} />}
      {error ? <LoadError title="Couldn’t load your wishlist" error={error} onRetry={reload} />
        : !loading && items.length === 0
        ? <Empty icon={Heart} title="Your wishlist is empty" action={<Button as={Link} to="/search">Discover products</Button>}>Tap the heart on any product to save it here.</Empty>
        : <ProductGrid items={items} loading={loading} selectionFor={selectionFor} />}
    </>
  );
}

function Alerts() {
  const { refreshUser } = useApp();
  const { data, loading, error, reload } = useApi('/me/alerts');
  const remove = async (id) => {
    if (await run(() => api(`/me/alerts/${id}`, { method: 'DELETE' }), 'Alert removed')) { reload(); refreshUser(); }
  };
  return (
    <>
      <PanelHeader title="Price alerts">We email you when a product’s best price reaches your target.</PanelHeader>
      {loading ? <div className="space-y-3">{[1, 2].map((i) => <div key={i} className="skeleton h-24 rounded-3xl" />)}</div>
        : error ? <LoadError title="Couldn’t load your alerts" error={error} onRetry={reload} />
        : !data?.length ? <Empty icon={Bell} title="No price alerts yet" action={<Button as={Link} to="/search">Find a product</Button>}>Open any product and tap “Price alert” to watch it.</Empty>
          : (
            <div className="space-y-3">
              {data.map(({ id, product: p, target_price, triggered }) => {
                const gap = p.lowest ? Math.max(0, p.lowest.price - target_price) : 0;
                return (
                  <div key={id} className={cx('card flex items-center gap-3 rounded-2xl p-3 sm:gap-4 sm:p-4', triggered && 'border-teal/30 bg-[#e3f6f2]')}>
                    <ProductImage product={p} width={140} className="size-16 rounded-xl" />
                    {/* The status sits under the details on phones and beside them from `sm`. */}
                    <div className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-4">
                      <div className="min-w-0 flex-1">
                        <Link to={`/product/${p.id}`} className="line-clamp-2 font-medium leading-snug transition hover:text-coral sm:line-clamp-1">{p.name}</Link>
                        <p className="mt-1 text-xs text-muted sm:font-mono">Target {inr(target_price)} · Now {inr(p.lowest?.price)}</p>
                        {!triggered && gap > 0 && <p className="mt-0.5 text-xs text-muted">{inr(gap)} to go</p>}
                      </div>
                      <span className={cx('flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold', triggered ? 'bg-teal/15 text-teal' : 'bg-sand text-muted')}>
                        {triggered ? <><BellRing className="size-3.5" /> Price reached</> : 'Watching'}
                      </span>
                    </div>
                    <Button variant="ghost" size="icon" className="hover:text-danger" onClick={() => remove(id)} aria-label={`Delete the alert for ${p.name}`}><Trash2 className="size-4" /></Button>
                  </div>
                );
              })}
            </div>
          )}
    </>
  );
}

function SearchHistory() {
  const navigate = useNavigate();
  const { refreshUser } = useApp();
  const { data, loading, error, reload } = useApi('/me/history');
  const clear = async () => {
    if (await run(() => api('/me/history', { method: 'DELETE' }), 'Search history cleared')) { reload(); refreshUser(); }
  };
  return (
    <>
      <PanelHeader title="Search history" action={data?.length > 0 && <Button variant="outline" size="sm" onClick={clear}><Trash2 className="size-3.5" /> Clear all</Button>}>
        Used to personalise your AI picks. Only you can see this.
      </PanelHeader>
      {loading ? <div className="skeleton h-40 rounded-3xl" />
        : error ? <LoadError title="Couldn’t load your searches" error={error} onRetry={reload} />
        : !data?.length ? <Empty icon={History} title="No searches yet">Your recent searches will appear here.</Empty>
          : (
            <div className="card divide-y divide-line rounded-3xl px-2">
              {data.map((h) => (
                <button key={h.query} onClick={() => navigate(searchPath({ q: h.query }))} className="group flex w-full cursor-pointer items-center gap-3 px-3 py-3.5 text-left">
                  <Search className="size-4 text-muted" />
                  <span className="flex-1 truncate transition group-hover:text-coral">{h.query}</span>
                  <span className="font-mono text-[11px] text-muted">{timeAgo(h.ts)}</span>
                </button>
              ))}
            </div>
          )}
    </>
  );
}

function PersonalInfo() {
  const { user, updateUser } = useApp();
  // Keyed on the field values, so background refreshes don't wipe edits in progress.
  const saved = JSON.stringify(PROFILE_FIELDS.map((k) => user[k] ?? (k === 'interests' ? [] : '')));
  const initial = useMemo(() => Object.fromEntries(PROFILE_FIELDS.map((k, i) => [k, JSON.parse(saved)[i]])), [saved]);
  const [form, setForm] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => setForm(initial), [initial]);

  /** Enter or leave edit mode, always from the saved values. */
  const toggleEdit = (on) => { setForm(initial); setEditing(on); };
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const toggleInterest = (name) => setForm((f) => ({ ...f, interests: toggleItem(f.interests, name) }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    const profile = await run(() => api('/auth/me', { method: 'PATCH', body: form }), 'Profile updated');
    if (profile) { updateUser(profile); setEditing(false); }
    setSaving(false);
  };

  return (
    <form onSubmit={save}>
      <PanelHeader title="Personal info" action={!editing && <Button onClick={() => toggleEdit(true)}><Pencil className="size-4" /> Edit profile</Button>}>
        Keep your details up to date. Interests tune your AI picks.
      </PanelHeader>
      <fieldset disabled={!editing || saving} className="card min-w-0 rounded-3xl p-5 sm:p-6">
        <div className="mb-6 flex items-center gap-4 border-b border-line pb-6">
          <Avatar user={{ ...user, name: form.name || user.name }} className="size-16 text-2xl" />
          <div className="min-w-0">
            <p className="truncate font-semibold">{form.name || user.name}</p>
            <p className="text-xs text-muted">{user.avatar ? 'Photo from your Google account' : 'Your initial is used as your avatar'}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Full name">
            <input required minLength={2} maxLength={60} value={form.name} onChange={set('name')} className="field" autoComplete="name" />
          </Field>
          <Field label="Email" action={editing && <span className="flex items-center gap-1 text-[11px]"><Lock className="size-3" /> Can&apos;t be changed</span>}>
            <div className="field flex items-center gap-2 border-line bg-sand/50 text-muted"><Mail className="size-4" /><span className="truncate">{user.email}</span></div>
          </Field>
          <Field label="Phone" hint={editing && 'Optional · digits, spaces, + and - only'}>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input type="tel" maxLength={20} pattern="[0-9+\-\s()]*" value={form.phone} onChange={set('phone')} className="field pl-11" placeholder={editing ? '+91 98765 43210' : 'Not added'} autoComplete="tel" />
            </div>
          </Field>
          <Field label="City" hint={editing && 'Optional'}>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input maxLength={60} value={form.location} onChange={set('location')} className="field pl-11" placeholder={editing ? 'Chennai' : 'Not added'} autoComplete="address-level2" />
            </div>
          </Field>
          <Field label="About you" className="sm:col-span-2" action={editing && <span className="font-mono text-[11px]">{form.bio.length}/200</span>}>
            <textarea maxLength={200} rows={3} value={form.bio} onChange={set('bio')} className="field resize-none" placeholder={editing ? 'e.g. Student, love photography, always hunting for deals.' : 'Not added'} />
          </Field>
        </div>

        <div className="mt-5">
          <p className="mb-2.5 text-xs font-medium text-muted">Interests</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(CATEGORIES).map(([name, { icon: Icon }]) => (
              <Chip key={name} active={form.interests.includes(name)} onClick={() => toggleInterest(name)}><Icon className="size-3.5" /> {name}</Chip>
            ))}
          </div>
        </div>

        {editing && (
          <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-line pt-5">
            <Button variant="ghost" onClick={() => toggleEdit(false)}>Cancel</Button>
            <Button type="submit" loading={saving} disabled={!dirty}>Save changes</Button>
          </div>
        )}
      </fieldset>
    </form>
  );
}

const EMPTY_PASSWORDS = { current: '', next: '', confirm: '' };

/** Closed → (current password, if one is set) → new password. */
function PasswordForm() {
  const { user, signIn } = useApp();
  const [step, setStep] = useState(null); // null | 'current' | 'new'
  const [form, setForm] = useState(EMPTY_PASSWORDS);
  const [busy, setBusy] = useState(false);
  const setting = !user.has_password;
  const title = setting ? 'Set password' : 'Change password';
  const change = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const goTo = (next) => { setForm(EMPTY_PASSWORDS); setStep(next); };
  const ready = step === 'current' ? Boolean(form.current) : newPasswordReady(form);

  const verifyCurrent = async () => {
    if (await run(() => api('/auth/password/verify', { method: 'POST', body: { current_password: form.current } }))) setStep('new');
  };
  const savePassword = async () => {
    const session = await run(
      () => api('/auth/password', { method: 'POST', body: { current_password: form.current || null, new_password: form.next } }),
      setting ? 'Password set — you can now sign in with email too' : 'Password changed. Other devices were signed out.',
    );
    if (session) { signIn(session); goTo(null); }
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    await (step === 'current' ? verifyCurrent() : savePassword());
    setBusy(false);
  };

  return (
    <Section icon={KeyRound} title={title}
      description={setting ? 'You signed up with Google. Add a password to also sign in with your email.'
        : step === 'current' ? 'First, confirm your current password.'
          : 'Use 8+ characters with a letter and a number. Changing it signs you out on other devices.'}>
      {!step ? (
        <Button variant="outline" onClick={() => goTo(setting ? 'new' : 'current')}><KeyRound className="size-4" /> {title}</Button>
      ) : (
        <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {step === 'current' ? (
            <Field label="Current password" className="sm:col-span-2">
              <PasswordInput key="current" autoFocus required value={form.current} onChange={(e) => change('current', e.target.value)} autoComplete="current-password" />
            </Field>
          ) : (
            <NewPasswordFields form={form} onChange={change} />
          )}
          <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2">
            {/* A Google session has just proved the email is yours, so it can reset a forgotten password. */}
            {step === 'current' && user.session === 'google' && (
              <button type="button" disabled={busy} onClick={() => goTo('new')} className="mr-auto cursor-pointer text-xs font-semibold text-coral hover:underline">Forgot it?</button>
            )}
            <Button variant="ghost" disabled={busy} onClick={() => goTo(null)}>Cancel</Button>
            <Button type="submit" loading={busy} disabled={!ready}>{step === 'current' ? 'Continue' : setting ? 'Set password' : 'Update password'}</Button>
          </div>
        </form>
      )}
    </Section>
  );
}

function DeleteAccount() {
  const { user, signOut } = useApp();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const needsPassword = user.has_password && user.session !== 'google';
  const ready = confirm === 'DELETE' && (!needsPassword || password);

  const remove = async (e) => {
    e.preventDefault();
    setBusy(true);
    const ok = await run(() => api('/auth/me', { method: 'DELETE', body: { confirm, password: password || null } }));
    setBusy(false);
    if (!ok) return;
    clearChats(user.id);
    signOut();
    toast('Your account has been deleted. Sorry to see you go.');
    navigate('/', { replace: true });
  };

  return (
    <Section icon={ShieldAlert} title="Delete account" danger
      description="Permanently delete your account, wishlist, price alerts and search history. This can’t be undone.">
      <Button variant="danger" onClick={() => setOpen(true)}><Trash2 className="size-4" /> Delete my account</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Delete your account?">
        <form onSubmit={remove} className="space-y-4">
          <div className="flex gap-3 rounded-2xl border border-danger/30 bg-danger/[.06] p-4 text-sm">
            <TriangleAlert className="size-5 shrink-0 text-danger" />
            <p className="text-muted">Everything linked to <span className="text-ink">{user.email}</span> will be erased immediately.</p>
          </div>
          {needsPassword && (
            <Field label="Your password">
              <PasswordInput required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </Field>
          )}
          <Field label={<>Type <span className="font-mono text-danger">DELETE</span> to confirm</>}>
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} className="field font-mono" autoComplete="off" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={busy} disabled={!ready}>Delete forever</Button>
          </div>
        </form>
      </Sheet>
    </Section>
  );
}

function Security() {
  const { user, signIn } = useApp();
  const [busy, setBusy] = useState(null);

  const logoutAll = async () => {
    setBusy('sessions');
    const session = await run(() => api('/auth/logout-all', { method: 'POST' }), 'Signed out of all other devices');
    if (session) signIn(session);
    setBusy(null);
  };

  const exportData = async () => {
    setBusy('export');
    const data = await run(() => api('/auth/me/export'), 'Your data is downloading');
    if (data) {
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      Object.assign(document.createElement('a'), { href: url, download: `thedly-data-${new Date().toISOString().slice(0, 10)}.json` }).click();
      URL.revokeObjectURL(url);
    }
    setBusy(null);
  };

  const methods = [
    [Mail, 'Email & password', user.has_password ? 'Active' : 'Not set', user.has_password],
    [GoogleIcon, 'Google', user.google ? 'Connected' : 'Not connected', user.google],
  ];

  return (
    <>
      <PanelHeader title="Security">Manage how you sign in and what happens to your data.</PanelHeader>
      <div className="space-y-4">
        <Section icon={Lock} title="Sign-in methods" description={user.email}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {methods.map(([Icon, label, status, on]) => (
              <div key={label} className="flex items-center gap-3 rounded-2xl border border-line bg-sand p-3.5">
                <span className="grid size-9 place-items-center rounded-lg bg-sand"><Icon className="size-4" /></span>
                <span className="flex-1 text-sm font-medium">{label}</span>
                <span className={cx('rounded-full px-2.5 py-1 text-[11px] font-semibold', on ? 'bg-teal/15 text-teal' : 'bg-sand text-muted')}>{status}</span>
              </div>
            ))}
          </div>
        </Section>

        <PasswordForm />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Section icon={MonitorSmartphone} title="Active sessions" description="Lost a device? Sign out everywhere except here.">
            <Button variant="outline" loading={busy === 'sessions'} onClick={logoutAll}><LogOut className="size-4" /> Sign out other devices</Button>
          </Section>
          <Section icon={Download} title="Your data" description="Download your profile, wishlist, alerts and searches as JSON.">
            <Button variant="outline" loading={busy === 'export'} onClick={exportData}><Download className="size-4" /> Export my data</Button>
          </Section>
        </div>

        <DeleteAccount />
      </div>
    </>
  );
}

const PANELS = { overview: Overview, wishlist: Wishlist, alerts: Alerts, history: SearchHistory, profile: PersonalInfo, security: Security };

/* ───────────────────────── Page ───────────────────────── */

export default function Account() {
  const { user, signOut, refreshUser } = useApp();
  const [params, setParams] = useSearchParams();
  const tab = PANELS[params.get('tab')] ? params.get('tab') : 'overview';
  const Panel = PANELS[tab];
  const go = (key) => setParams({ tab: key });
  const score = completion(user);

  useEffect(() => { refreshUser(); }, [refreshUser, tab]);

  return (
    <Page>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[290px_minmax(0,1fr)] lg:gap-8">
        <aside className="min-w-0 lg:sticky lg:top-28 lg:h-fit">
          {/* Phones and tablets: one short peach card. lg+: a cover with the photo overlapping it. */}
          <div className="card relative overflow-hidden rounded-3xl">
            <div className="absolute inset-0 overflow-hidden bg-peach lg:relative lg:h-24">
              <div className="absolute -right-8 -top-10 size-32 animate-morph bg-blush" />
              <div className="absolute -left-6 top-8 size-20 animate-morph bg-mint/70 [animation-delay:-6s]" />
              <DotPatch className="absolute left-1/3 top-3 h-14 w-24 text-white/80" />
            </div>
            <div className="relative flex items-center gap-3.5 p-4 lg:-mt-10 lg:block lg:px-5 lg:pb-5 lg:pt-0">
              <Avatar user={user} className="size-14 text-2xl ring-4 lg:size-20 lg:text-3xl" />
              <div className="min-w-0 flex-1 text-ink/70 lg:mt-3 lg:text-muted">
                <p className="truncate font-display text-lg font-extrabold tracking-tight text-ink lg:text-xl">{user.name}</p>
                <p className="truncate text-[13px] lg:text-sm">{user.email}</p>
                <div className="mt-3 hidden flex-wrap gap-x-4 gap-y-1 text-xs lg:flex">
                  {user.location && <span className="flex items-center gap-1"><MapPin className="size-3" />{user.location}</span>}
                  {user.created_at && <span className="flex items-center gap-1"><CalendarDays className="size-3" />Since {longDate(user.created_at)}</span>}
                </div>
                <div className="mt-2.5 flex items-center gap-2.5 text-[11px] font-bold lg:mt-4 lg:grid lg:grid-cols-2 lg:gap-1.5 lg:text-[10px] lg:uppercase lg:tracking-wider">
                  <span>Profile</span>
                  <span className="order-last lg:order-none lg:text-right">{score}%</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper lg:col-span-2 lg:bg-sand">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${score}%` }} transition={{ duration: 1 }} className="h-full rounded-full bg-brand" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <nav aria-label="Account sections">
            <Rail bleed active={tab} className="mt-4" rowClassName="gap-1.5 lg:flex-col lg:gap-0.5 lg:overflow-visible">
              {ACCOUNT_SECTIONS.map(({ key, label, icon: Icon }) => {
                const active = tab === key;
                return (
                  <Link key={key} to={accountPath(key)} replace aria-current={active ? 'page' : undefined}
                    className={cx('relative flex shrink-0 items-center gap-2.5 rounded-full px-4 py-2.5 text-sm transition lg:gap-3 lg:rounded-xl',
                      active ? 'font-semibold text-white' : 'text-ink/70 hover:bg-paper hover:text-ink', !active && 'border border-line bg-paper/60 lg:border-transparent lg:bg-transparent')}>
                    {active && <motion.span layoutId="account-nav" className="absolute inset-0 rounded-full bg-ink lg:rounded-xl" transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }} />}
                    <Icon className={cx('relative size-4', active && 'text-mint')} />
                    <span className="relative">{label}</span>
                  </Link>
                );
              })}
              <button onClick={() => { signOut(); toast('Signed out'); }}
                className="flex shrink-0 cursor-pointer items-center gap-2.5 rounded-full border border-line px-4 py-2.5 text-sm text-danger transition hover:bg-danger/10 lg:mt-2 lg:gap-3 lg:rounded-xl lg:border-transparent">
                <LogOut className="size-4" /> Sign out
              </button>
            </Rail>
          </nav>
        </aside>

        <motion.section key={tab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="min-w-0">
          <Panel go={go} />
        </motion.section>
      </div>
    </Page>
  );
}
