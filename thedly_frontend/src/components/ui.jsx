import { AnimatePresence, motion } from 'motion/react';
import { Check, Eye, EyeOff, LoaderCircle, Star, WifiOff, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { PLATFORMS } from '../lib/format';
import { useScrollLock, useSvgId } from '../lib/hooks';
import AIGlyph from './AIGlyph';

export const cx = (...classes) => classes.filter(Boolean).join(' ');
export const EASE = [0.22, 1, 0.36, 1];
/** Product grid: two compact cards per row on phones, up to four on wide screens. */
export const grid = 'grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4';

/* ───────────────────────── Layout & type ───────────────────────── */

export function Page({ children, className }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.35, ease: EASE }}
      className={cx('mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 lg:px-8', className)}
    >
      {children}
    </motion.div>
  );
}

export function Reveal({ children, delay = 0, className }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.6, delay, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Script accent word, e.g. <Script>for you</Script> — the poster signature. */
export function Script({ children, className, color = 'text-coral' }) {
  return <span className={cx('font-script font-normal tracking-normal', color, className)}>{children}</span>;
}

export function Eyebrow({ children, className }) {
  return (
    <p className={cx('inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.24em] text-coral', className)}>
      <span className="size-1.5 rounded-full bg-coral" />
      {children}
    </p>
  );
}

/** Page heading block shared by every inner page. */
export function PageHeader({ eyebrow, title, children, actions }) {
  return (
    <div className="flex flex-col items-start gap-5 md:flex-row md:items-end md:justify-between md:gap-6">
      <div className="min-w-0">
        {eyebrow && (typeof eyebrow === 'string' ? <Eyebrow>{eyebrow}</Eyebrow> : eyebrow)}
        <h1 className="mt-3 font-display text-[clamp(2.1rem,5.4vw,3.6rem)] font-extrabold leading-[1] tracking-[-0.035em]">{title}</h1>
        {children && <div className="mt-3 max-w-xl text-muted">{children}</div>}
      </div>
      {actions}
    </div>
  );
}

export function SectionTitle({ eyebrow, title, children, action }) {
  return (
    <Reveal className="mb-5 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
      <div>
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h2 className="mt-3 font-display text-[2rem] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[2.9rem]">{title}</h2>
        {children && <p className="mt-3 max-w-2xl text-muted">{children}</p>}
      </div>
      {action}
    </Reveal>
  );
}

/* ───────────────────────── Actions ───────────────────────── */

const VARIANTS = {
  primary: 'bg-ink font-semibold text-white shadow-[0_12px_30px_-12px_rgba(30,35,52,.6)] hover:bg-coral hover:shadow-[0_14px_34px_-12px_rgba(239,107,79,.7)]',
  accent: 'bg-coral font-semibold text-white shadow-[0_12px_30px_-12px_rgba(239,107,79,.8)] hover:bg-ember',
  light: 'card font-semibold text-ink hover:border-line-strong hover:bg-sand',
  ghost: 'text-ink hover:bg-ink/[.05]',
  outline: 'border border-ink/15 font-medium text-ink hover:border-ink hover:bg-ink hover:text-white',
  danger: 'bg-danger font-semibold text-white hover:bg-[#c23434]',
};
const SIZES = {
  sm: 'h-9 px-4 text-xs pointer-coarse:h-10',
  md: 'h-11 px-5 text-sm',
  lg: 'h-13 px-7 text-[15px]',
  icon: 'size-10 p-0',
};

export function Button({ variant = 'primary', size = 'md', as: Tag = 'button', loading, className, children, ...props }) {
  return (
    <Tag
      className={cx(
        'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full transition-all duration-200 active:scale-[.97] disabled:pointer-events-none disabled:opacity-45',
        VARIANTS[variant], SIZES[size], className,
      )}
      {...props}
      {...(Tag === 'button' && { type: props.type ?? 'button', disabled: loading || props.disabled })}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" />}
      {children}
    </Tag>
  );
}

const CHIP_TONES = { // [selected, idle]
  light: ['border-ink bg-ink text-white', 'border-line-strong/70 bg-paper text-muted hover:border-ink/40 hover:text-ink'],
  dark: ['border-coral bg-coral text-white', 'border-white/20 text-white/75 hover:border-white/50'],
};

/** Chip / pill toggle used by filters, priorities and interests. */
export function Chip({ active, onClick, children, tone = 'light' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition disabled:pointer-events-none pointer-coarse:py-2',
        CHIP_TONES[tone][active ? 0 : 1],
      )}
    >
      {children}
    </button>
  );
}

/** Segmented control with a sliding indicator. options: [{ key, label, icon? }] */
export function Segmented({ options, value, onChange, id, className, size = 'md' }) {
  return (
    <div role="tablist" className={cx('relative flex gap-1 rounded-full border border-line bg-sand p-1', className)}>
      {options.map(({ key, label, icon: Icon }) => {
        const active = value === key;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(key)}
            className={cx('relative flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold', size === 'sm' ? 'px-3 py-1.5 text-xs pointer-coarse:py-2' : 'px-4 py-2 text-sm')}
          >
            {active && <motion.span layoutId={id} className="absolute inset-0 rounded-full bg-paper shadow-[0_4px_14px_-6px_rgba(120,60,30,.45)]" transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }} />}
            {Icon && <Icon className={cx('relative size-4', active ? 'text-coral' : 'text-muted')} />}
            <span className={cx('relative', active ? 'text-ink' : 'text-muted')}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ───────────────────────── Surfaces ───────────────────────── */

/** White paper card. */
export function Card({ className, children }) {
  return <div className={cx('card rounded-[28px]', className)}>{children}</div>;
}

/** Card that drops down from its button (account menu, selects). Render it inside <AnimatePresence>. */
export function Popover({ as = 'div', className, children, ...props }) {
  const Tag = motion[as];
  return (
    <Tag
      initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }}
      transition={{ duration: 0.16 }}
      className={cx('card absolute right-0 top-[calc(100%+10px)] z-30 origin-top-right rounded-3xl p-1.5', className)}
      {...props}
    >
      {children}
    </Tag>
  );
}

/** Bottom sheet on mobile, centred dialog on larger screens. The title and `footer` stay put while the content scrolls. */
export function Sheet({ open, onClose, title, footer, children }) {
  useScrollLock(open);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Rendered on <body>: inside the page it would sit under the header and the bottom dock.
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/35 backdrop-blur-sm sm:items-center sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog" aria-modal="true" aria-label={title}
            initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }}
            onClick={(e) => e.stopPropagation()}
            className="pb-safe flex max-h-[88dvh] w-full flex-col rounded-t-[2rem] bg-paper shadow-2xl sm:max-w-lg sm:rounded-[2rem]"
          >
            <div className="flex items-center justify-between gap-4 px-6 pb-3 pt-5">
              <p className="font-display text-xl font-bold">{title}</p>
              <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close" className="bg-sand"><X className="size-4" /></Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-4 pt-1">{children}</div>
            {footer && <div className="flex gap-2 border-t border-line px-6 pb-1 pt-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function Empty({ icon: Icon, title, children, action }) {
  return (
    <div className="card relative flex flex-col items-center overflow-hidden rounded-[28px] px-6 py-16 text-center">
      {Icon && (
        <div className="relative mb-5 grid size-16 place-items-center rounded-full bg-peach">
          <span className="absolute -right-1 -top-1 size-4 rounded-full bg-mint" />
          <Icon className="relative size-6 text-coral" />
        </div>
      )}
      <h3 className="font-display text-xl font-bold">{title}</h3>
      {children && <p className="mt-2 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** Shown in place of content that couldn't be loaded. */
export function LoadError({ title, error, onRetry }) {
  return <Empty icon={WifiOff} title={title} action={<Button onClick={onRetry}>Try again</Button>}>{error}</Empty>;
}

/** A circular "sale sticker", e.g. <Sticker>30%<small>OFF</small></Sticker>. */
export function Sticker({ children, className, tone = 'bg-paper text-ink' }) {
  return (
    <span className={cx('grid aspect-square place-items-center rounded-full text-center', tone, 'font-display font-extrabold leading-none shadow-[0_14px_30px_-14px_rgba(120,60,30,.55)]', className)}>
      <span>{children}</span>
    </span>
  );
}

/** Text running around a slowly rotating circle; `textLength` spaces it to fill the circle exactly once. */
export function SpinBadge({ text, className, children }) {
  const id = useSvgId();
  return (
    <span className={cx('relative grid place-items-center', className)}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 animate-spin-slow" aria-hidden>
        <defs><path id={id} d="M50 50m-38 0a38 38 0 1 1 76 0a38 38 0 1 1-76 0" /></defs>
        <text className="fill-current font-mono text-[10.5px] font-medium uppercase tracking-[.28em]"><textPath href={`#${id}`} textLength="238">{text}</textPath></text>
      </svg>
      {children}
    </span>
  );
}

/* ───────────────────────── Forms ───────────────────────── */

export function Field({ label, hint, error, action, children, className }) {
  return (
    <div className={cx('relative min-w-0', className)}>
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold text-ink/80">{label}</span>
        {children}
        {(error || hint) && <span role={error ? 'alert' : undefined} className={cx('mt-1.5 block text-xs', error ? 'font-medium text-danger' : 'text-muted')}>{error || hint}</span>}
      </label>
      {/* Outside the label, so tapping the label text focuses the input instead of pressing this. */}
      {action && <div className="absolute right-0 top-0 text-xs font-semibold text-ink/80">{action}</div>}
    </div>
  );
}

/** Password rules, mirrored by the API (schemas.NewPassword). */
const PASSWORD_RULES = [
  ['8+ characters', (pw) => pw.length >= 8],
  ['A letter', (pw) => /[A-Za-z]/.test(pw)],
  ['A number', (pw) => /\d/.test(pw)],
];
export const passwordValid = (pw) => PASSWORD_RULES.every(([, test]) => test(pw));

const STRENGTH = [['Too weak', 'bg-danger'], ['Weak', 'bg-danger'], ['Fair', 'bg-gold'], ['Good', 'bg-mint'], ['Strong', 'bg-teal']];
function strength(pw) {
  if (!passwordValid(pw)) return pw.length >= 8 ? 1 : 0;
  return 2 + [/[a-z]/.test(pw) && /[A-Z]/.test(pw), /[^\w\s]/.test(pw) || pw.length >= 14].filter(Boolean).length;
}

/** Password input: show/hide toggle, Caps Lock warning, optional rules + strength meter. */
export function PasswordInput({ value, onChange, showStrength, invalid, ...props }) {
  const [visible, setVisible] = useState(false);
  const [caps, setCaps] = useState(false);
  const score = strength(value);
  const onKey = (e) => setCaps(e.getModifierState?.('CapsLock') ?? false);

  return (
    <div>
      <div className="relative">
        <input
          type={visible ? 'text' : 'password'} value={value} onChange={onChange} maxLength={72}
          onKeyUp={onKey} onKeyDown={onKey} onBlur={() => setCaps(false)} aria-invalid={invalid || undefined}
          className={cx('field pr-11', invalid && 'border-danger/60 focus:border-danger focus:ring-danger/10')} {...props}
        />
        <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center text-muted transition hover:text-ink">
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {caps && <p className="mt-1.5 text-xs font-medium text-ember">Caps Lock is on</p>}
      {showStrength && value && (
        <div className="mt-2.5 space-y-2">
          <div className="flex items-center gap-3">
            <div className="flex flex-1 gap-1">
              {[1, 2, 3, 4].map((i) => <span key={i} className={cx('h-1.5 flex-1 rounded-full transition-colors', i <= score ? STRENGTH[score][1] : 'bg-line')} />)}
            </div>
            <span className="w-16 text-right text-[11px] font-semibold text-muted">{STRENGTH[score][0]}</span>
          </div>
          <ul className="flex flex-wrap gap-x-3 gap-y-1">
            {PASSWORD_RULES.map(([label, test]) => {
              const ok = test(value);
              return (
                <li key={label} className={cx('flex items-center gap-1 text-[11px] font-medium transition', ok ? 'text-teal' : 'text-muted')}>
                  <span className={cx('grid size-3.5 place-items-center rounded-full', ok ? 'bg-teal text-white' : 'border border-line-strong')}>{ok && <Check className="size-2.5" strokeWidth={4} />}</span>
                  {label}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export const newPasswordReady = ({ next, confirm }) => passwordValid(next) && next === confirm;

/** New password + confirmation. `form` holds { next, confirm }; `onChange(key, value)` updates it. */
export function NewPasswordFields({ form, onChange }) {
  const mismatch = Boolean(form.confirm) && form.confirm !== form.next;
  const bind = (key) => ({ value: form[key], onChange: (e) => onChange(key, e.target.value), autoComplete: 'new-password', required: true, minLength: 8 });
  return (
    <>
      <Field label="New password"><PasswordInput autoFocus showStrength {...bind('next')} /></Field>
      <Field label="Confirm new password" error={mismatch && 'Passwords don’t match'}><PasswordInput invalid={mismatch} {...bind('confirm')} /></Field>
    </>
  );
}

/* ───────────────────────── Data display ───────────────────────── */

export function GoogleIcon({ className = 'size-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.43.34-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.6 10.6 0 0 0 12 1 11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}

export function Avatar({ user, className = 'size-9 text-sm' }) {
  return user.avatar ? (
    <img src={user.avatar} alt="" referrerPolicy="no-referrer" className={cx('shrink-0 rounded-full object-cover ring-2 ring-paper', className)} />
  ) : (
    <span className={cx('grid shrink-0 place-items-center rounded-full bg-coral font-display font-bold text-white ring-2 ring-paper', className)}>
      {user.name.trim()[0]?.toUpperCase()}
    </span>
  );
}

export function Stars({ rating, count, className }) {
  return (
    <div className={cx('flex items-center gap-1 text-sm', className)}>
      <Star className="size-3.5 fill-gold text-gold" />
      <span className="font-semibold">{rating}</span>
      {count != null && <span className="text-xs text-muted">({count.toLocaleString('en-IN')})</span>}
    </div>
  );
}

export function PlatformDot({ platform }) {
  return <span className="size-2 shrink-0 rounded-full" style={{ background: PLATFORMS[platform].color }} />;
}

export function PlatformBadge({ platform, className }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 text-xs font-semibold', className)}>
      <PlatformDot platform={platform} />
      {PLATFORMS[platform].name}
    </span>
  );
}

export function AIBadge({ children, tone = 'bg-ink' }) {
  return (
    <span className={cx('inline-flex w-fit items-center gap-1.5 rounded-full py-1 pl-1.5 pr-3 text-[11px] font-bold uppercase tracking-wider text-white', tone)}>
      <AIGlyph className="size-4" core="#fff" /> {children}
    </span>
  );
}

/** Animated 0–100 score ring. */
export function MatchRing({ value, className = 'size-16' }) {
  const id = useSvgId();
  const r = 26;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={cx('relative grid shrink-0 place-items-center', className)}>
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90">
        <defs><linearGradient id={id}><stop offset="0" stopColor="#ef6b4f" /><stop offset=".6" stopColor="#f4a861" /><stop offset="1" stopColor="#0e8a7b" /></linearGradient></defs>
        <circle cx="32" cy="32" r={r} fill="none" stroke="#f3e2d7" strokeWidth="6" />
        <motion.circle cx="32" cy="32" r={r} fill="none" stroke={`url(#${id})`} strokeWidth="6" strokeLinecap="round" strokeDasharray={c}
          initial={{ strokeDashoffset: c }} whileInView={{ strokeDashoffset: c * (1 - pct / 100) }} viewport={{ once: true }} transition={{ duration: 1.2, ease: 'easeOut' }} />
      </svg>
      <span className="font-display text-sm font-extrabold">{pct}%</span>
    </div>
  );
}

export function Spinner({ className }) {
  return <LoaderCircle className={cx('size-6 animate-spin text-coral', className)} />;
}

export function CardSkeleton({ count = 8 }) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} className="card rounded-[22px] p-1.5 sm:rounded-[28px] sm:p-2.5">
      <div className="skeleton aspect-[6/5] rounded-[17px] sm:aspect-[4/3] sm:rounded-[22px]" />
      <div className="space-y-2.5 p-2 pt-3 sm:space-y-3 sm:pt-4">
        <div className="skeleton h-3 w-1/3 rounded-full" />
        <div className="skeleton h-4 w-3/4 rounded-full sm:h-5" />
        <div className="skeleton h-6 w-1/2 rounded-full sm:h-7" />
      </div>
    </div>
  ));
}
