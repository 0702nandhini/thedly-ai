import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, ChevronDown, Home, LogIn, LogOut, Search, TrendingUp, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { useApp } from '../context/AppContext';
import { categoryOf, cloudinary, inr, PLATFORMS, PRICES_CHECKED, TRENDING } from '../lib/format';
import { useApi, useDismiss, useScrolled } from '../lib/hooks';
import { ACCOUNT_SECTIONS, accountPath, searchPath, useNavLinks } from '../lib/nav';
import AIGlyph from './AIGlyph';
import { DotPatch, Triangles } from './Decor';
import Logo, { LogoMark, Wordmark } from './Logo';
import ProductImage from './ProductImage';
import Rail from './Rail';
import { Avatar, Button, PlatformDot, Popover, cx } from './ui';

/* ───────────────────────── Background ───────────────────────── */

export function Background() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="absolute -left-48 -top-48 size-[36rem] animate-morph bg-peach/90 blur-2xl" />
      <div className="absolute -right-56 top-[30%] size-[32rem] animate-morph bg-blush/25 blur-3xl [animation-delay:-5s]" />
      <div className="absolute -bottom-48 left-[30%] size-[30rem] animate-morph bg-mint/25 blur-3xl [animation-delay:-9s]" />
      <DotPatch className="absolute right-[5%] top-24 h-40 w-56 text-mint/60 [mask-image:radial-gradient(#000_30%,transparent_70%)]" />
      <Triangles className="absolute bottom-[12%] left-[3%] hidden text-mint/70 lg:block" />
      <div className="grain absolute inset-0 opacity-[.05] mix-blend-multiply" />
    </div>
  );
}

/* ───────────────────────── Navbar (desktop island + mobile bar) ───────────────────────── */

function SearchTrigger({ compact }) {
  const { setPaletteOpen } = useApp();
  return (
    <button
      onClick={() => setPaletteOpen(true)}
      aria-label="Search products"
      className={cx(
        'flex cursor-pointer items-center gap-2 rounded-full border border-line bg-paper text-sm text-muted transition hover:border-line-strong hover:text-ink',
        compact ? 'size-10 justify-center' : 'h-10 pl-3.5 pr-1.5',
      )}
    >
      <Search className="size-4" />
      {!compact && <>
        <span className="pr-5">Search</span>
        <kbd className="rounded-full bg-sand px-2 py-0.5 font-mono text-[10px] text-muted">Ctrl K</kbd>
      </>}
    </button>
  );
}

function MegaMenu({ onNavigate }) {
  const { data } = useApi('/products/meta');
  const categories = data?.categories ?? [];
  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }}
      transition={{ duration: 0.2 }}
      className="absolute left-1/2 top-full w-[min(800px,92vw)] -translate-x-1/2 pt-3"
    >
      <div className="card grid grid-cols-[1.6fr_1fr] gap-3 rounded-[28px] p-3">
        <div className="grid grid-cols-2 gap-2">
          {categories.map((c) => {
            const { tone } = categoryOf(c.name);
            return (
              <Link key={c.name} to={searchPath({ category: c.name })} onClick={onNavigate}
                className={cx('group relative flex h-28 items-end overflow-hidden rounded-2xl p-3.5', tone)}>
                {c.images?.[0] && (
                  <img src={cloudinary(c.images[0], 200)} alt="" className="absolute -right-2 top-2 h-24 w-24 photo object-contain transition duration-500 group-hover:-rotate-6 group-hover:scale-110" />
                )}
                <span className="relative">
                  <span className="block font-display text-[15px] font-bold">{c.name}</span>
                  <span className="text-xs text-ink/60">{c.count} products · from {inr(c.min_price)}</span>
                </span>
              </Link>
            );
          })}
        </div>
        <div className="flex flex-col rounded-2xl bg-sand p-4">
          <p className="text-[11px] font-bold uppercase tracking-[.22em] text-muted">Trending now</p>
          <div className="mt-2 flex-1 space-y-0.5">
            {TRENDING.slice(0, 5).map((t) => (
              <Link key={t} to={searchPath({ q: t })} onClick={onNavigate} className="flex items-center gap-2 rounded-lg py-1.5 text-sm text-ink/80 transition hover:text-coral">
                <TrendingUp className="size-3.5 text-teal" /> {t}
              </Link>
            ))}
          </div>
          <Link to="/search?sort=savings" onClick={onNavigate} className="mt-3 flex items-center justify-between rounded-xl bg-ink px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-coral">
            Biggest savings <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

function UserMenu() {
  const { user, signOut } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-label="Account menu" aria-expanded={open}
        className="flex cursor-pointer items-center gap-1.5 rounded-full p-0.5 pr-2 transition hover:bg-ink/[.05]">
        <Avatar user={user} className="size-9 text-sm" />
        <ChevronDown className={cx('size-3.5 text-muted transition', open && 'rotate-180')} />
      </button>
      <AnimatePresence>
        {open && (
          <Popover className="w-64">
            <div className="flex items-center gap-3 rounded-[20px] bg-sand p-3">
              <Avatar user={user} className="size-10 text-base" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{user.name}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
            </div>
            <div className="py-1">
              {ACCOUNT_SECTIONS.map(({ key, label, icon: Icon }) => (
                <Link key={key} to={accountPath(key)} onClick={close} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink/80 transition hover:bg-sand hover:text-ink">
                  <Icon className="size-4 text-muted" /> {label}
                </Link>
              ))}
            </div>
            <button onClick={() => { close(); signOut(); toast('Signed out'); }}
              className="flex w-full cursor-pointer items-center gap-3 rounded-xl border-t border-line px-3 py-2.5 text-sm font-medium text-danger transition hover:bg-danger/[.06]">
              <LogOut className="size-4" /> Sign out
            </button>
          </Popover>
        )}
      </AnimatePresence>
    </div>
  );
}

function GuestActions() {
  return (
    <div className="flex items-center gap-1.5">
      <Button as={Link} to="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">Sign in</Button>
      <Button as={Link} to="/login?mode=signup" size="sm">Join free</Button>
    </div>
  );
}

export function Navbar() {
  const { user } = useApp();
  const { pathname } = useLocation();
  const links = useNavLinks();
  const scrolled = useScrolled();
  const [mega, setMega] = useState(false);
  useEffect(() => setMega(false), [pathname]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:pt-4">
      {/* Desktop: floating island */}
      <nav className={cx(
        'mx-auto hidden w-fit items-center gap-1 rounded-full py-1.5 pl-4 pr-1.5 transition-all duration-500 lg:flex',
        scrolled ? 'glass' : 'border border-transparent',
      )}>
        <Logo className="mr-6" />
        {links.map(({ to, label, icon: Icon }) => {
          const explore = label === 'Explore';
          return (
            <div key={label} className="relative" {...(explore && { onMouseEnter: () => setMega(true), onMouseLeave: () => setMega(false) })}>
              <NavLink to={to} className="relative flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-ink/70 transition hover:text-ink">
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-peach" transition={{ type: 'spring', bounce: 0.25, duration: 0.5 }} />}
                    {to === '/assistant' && <Icon className="relative size-4" />}
                    <span className={cx('relative', isActive && 'text-ink')}>{label}</span>
                    {explore && <ChevronDown className={cx('relative size-3.5 transition', mega && 'rotate-180')} />}
                  </>
                )}
              </NavLink>
              <AnimatePresence>{explore && mega && <MegaMenu onNavigate={() => setMega(false)} />}</AnimatePresence>
            </div>
          );
        })}
        <span className="mx-2 h-5 w-px bg-line-strong" />
        <SearchTrigger />
        <div className="ml-1">{user ? <UserMenu /> : <GuestActions />}</div>
      </nav>

      {/* Mobile / tablet: slim top bar (navigation lives in the dock) */}
      <nav className={cx(
        'flex items-center justify-between rounded-full py-1.5 pl-3 pr-1.5 transition-all duration-300 lg:hidden',
        scrolled ? 'glass' : 'border border-transparent',
      )}>
        <Logo />
        <div className="flex items-center gap-2">
          <SearchTrigger compact />
          {user
            ? <Link to={accountPath('overview')} aria-label="Your profile"><Avatar user={user} className="size-10 text-sm" /></Link>
            : <Button as={Link} to="/login" size="sm">Sign in</Button>}
        </div>
      </nav>
    </header>
  );
}

/* ───────────────────────── Mobile dock ───────────────────────── */

function DockItem({ to, label, icon: Icon, badge, end }) {
  return (
    <NavLink to={to} end={end} className="relative flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-semibold">
      {({ isActive }) => (
        <>
          <span className={cx('relative grid h-7 w-12 place-items-center rounded-full transition', isActive && 'bg-peach')}>
            <Icon className={cx('size-[18px] transition', isActive ? 'text-ink' : 'text-muted')} />
            {badge > 0 && <span className="absolute -right-0.5 -top-1 grid size-[18px] place-items-center rounded-full bg-coral text-[10px] font-bold text-white">{badge}</span>}
          </span>
          <span className={isActive ? 'text-ink' : 'text-muted'}>{label}</span>
        </>
      )}
    </NavLink>
  );
}

export function MobileDock() {
  const { user, compare } = useApp();
  const [explore, compareLink, , ai] = useNavLinks();
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-50 border-t border-white bg-paper/85 px-2 shadow-[0_-10px_30px_-20px_rgba(120,60,30,.5)] backdrop-blur-xl lg:hidden">
      <div className="mx-auto flex max-w-md items-end">
        <DockItem to="/" label="Home" icon={Home} end />
        <DockItem {...explore} />
        <NavLink to={ai.to} aria-label={ai.label} className="-mt-7 flex flex-1 flex-col items-center gap-1 text-[11px] font-semibold text-ink">
          <span className="grid size-14 place-items-center rounded-full border-4 border-canvas bg-ink shadow-[0_12px_26px_-10px_rgba(30,35,52,.7)]">
            <AIGlyph className="size-7" core="#fff" />
          </span>
          Ask AI
        </NavLink>
        <DockItem {...compareLink} badge={compare.length} />
        {user
          ? <DockItem to="/account" label="Profile" icon={({ className }) => <Avatar user={user} className={cx(className, 'text-[9px] ring-0')} />} />
          : <DockItem to="/login" label="Sign in" icon={LogIn} />}
      </div>
    </nav>
  );
}

/* ───────────────────────── Footer ───────────────────────── */

/** The compare tray floats above every page, except where it would cover the page's own controls. */
const showsTray = (compare, pathname) => compare.length > 0 && !['/compare', '/assistant'].includes(pathname);

function FooterColumn({ title, children }) {
  return (
    <div className="min-w-0 px-2.5 min-[360px]:px-4 md:px-0">
      <p className="text-[11px] font-bold uppercase tracking-[.14em] text-coral md:tracking-[.22em]">{title}</p>
      <ul className="mt-2 text-[13px] text-white/75 md:mt-3 md:text-sm">{children}</ul>
    </div>
  );
}

function FooterLinks({ title, links }) {
  return (
    <FooterColumn title={title}>
      {links.map(({ to, label }) => <li key={label}><Link to={to} className="block py-1.5 transition hover:text-white">{label}</Link></li>)}
    </FooterColumn>
  );
}

export function Footer() {
  const { user, compare } = useApp();
  const { pathname } = useLocation();
  const links = useNavLinks();
  const account = [
    user ? { to: accountPath('overview'), label: 'My profile' } : { to: '/login', label: 'Sign in' },
    { to: accountPath('wishlist'), label: 'Wishlist' },
    { to: accountPath('alerts'), label: 'Price alerts' },
    { to: accountPath('security'), label: 'Security' },
  ];

  return (
    <footer className={cx(
      'relative z-10 mt-8 overflow-hidden rounded-t-[2.5rem] bg-ink text-white sm:mt-16 sm:rounded-t-[3.5rem]',
      // Clear the floating dock and tray.
      showsTray(compare, pathname) ? 'pb-40 lg:pb-20' : 'pb-24 lg:pb-0',
      pathname === '/assistant' && 'hidden lg:block', // on phones the chat fills the screen
    )}>
      <DotPatch className="absolute -right-6 top-10 h-32 w-48 text-white/10" />
      <div className="relative mx-auto grid max-w-7xl grid-cols-1 gap-7 px-4 pt-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:gap-10 md:pt-16 lg:px-8">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60 md:mt-5">
            The AI price companion for Indian shoppers. From <span className="font-tamil text-white">தேடல்</span> — Tamil for <em>search, discovery</em>.
          </p>
        </div>
        {/* Phones: one panel with the three columns side by side. md+: `contents` hands them to the outer grid. */}
        <div className="grid grid-cols-3 divide-x divide-white/10 rounded-3xl bg-white/[.05] py-5 md:contents md:divide-x-0">
          <FooterLinks title="Product" links={links} />
          <FooterLinks title="Account" links={account} />
          <FooterColumn title={<>Stores<span className="hidden md:inline"> compared</span></>}>
            {Object.entries(PLATFORMS).map(([key, { name }]) => (
              <li key={key} className="flex items-center gap-2 py-1.5"><PlatformDot platform={key} />{name}</li>
            ))}
          </FooterColumn>
        </div>
      </div>

      <div aria-hidden className="relative mx-auto mt-6 hidden h-[0.78em] max-w-7xl select-none justify-center overflow-hidden px-4 text-[clamp(5.5rem,26vw,22rem)] sm:px-6 md:flex lg:px-8">
        <Wordmark light className="text-[1em] opacity-[.07]" />
      </div>

      <div className="relative mx-auto flex max-w-7xl flex-col gap-1.5 px-4 py-6 text-xs text-white/50 sm:px-6 md:flex-row md:items-center md:justify-between md:border-t md:border-white/10 lg:px-8">
        <p>© {new Date().getFullYear()} thedly · Shop smart, just for you.</p>
        <p>Demo project · store prices checked {PRICES_CHECKED}, not live · price history simulated · images © their brands.</p>
      </div>
    </footer>
  );
}

/* ───────────────────────── Compare tray ───────────────────────── */

export function CompareTray() {
  const { compare, toggleCompare, clearCompare } = useApp();
  const { pathname } = useLocation();

  return (
    <AnimatePresence>
      {showsTray(compare, pathname) && (
        <motion.div
          initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 100, opacity: 0 }}
          transition={{ type: 'spring', bounce: 0.3 }}
          className="fixed inset-x-3 bottom-[6.25rem] z-40 mx-auto w-fit max-w-[calc(100%-1.5rem)] lg:bottom-5"
        >
          <div className="flex items-center gap-2 rounded-full bg-ink p-1.5 text-white shadow-[0_20px_50px_-20px_rgba(30,35,52,.8)] sm:gap-3">
            <LogoMark className="ml-1.5 hidden size-7 sm:block" string="#fff" />
            {/* Phones show just the photos so all three fit; names join in from `sm`. */}
            <Rail className="flex-1" rowClassName="gap-1.5">
              {compare.map((p) => (
                <button key={p.id} onClick={() => toggleCompare(p)} aria-label={`Remove ${p.name} from compare`} title={p.name}
                  className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white/10 p-1 pr-2.5 text-xs transition hover:bg-white/20">
                  <ProductImage product={p} width={80} tone={categoryOf(p.category).tone} className="size-8 rounded-full" />
                  <span className="hidden max-w-[8rem] truncate sm:block">{p.name}</span>
                  <X className="size-3.5 shrink-0 text-white/70" />
                </button>
              ))}
            </Rail>
            <button onClick={clearCompare} className="hidden cursor-pointer text-xs text-white/60 hover:text-white sm:block">Clear</button>
            <Button as={Link} to="/compare" size="sm" variant="accent" className="h-10">Compare {compare.length} <ArrowUpRight className="size-3.5" /></Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
