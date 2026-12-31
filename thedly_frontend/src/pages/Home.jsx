import { AnimatePresence, animate, motion, useInView } from 'motion/react';
import { ArrowRight, ArrowUpRight, Bell, ChartLine, Scale, Search, Target } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AIGlyph from '../components/AIGlyph';
import { Blob, Cross, DotPatch, Ring, Squiggle, Triangles } from '../components/Decor';
import PriceBars from '../components/PriceBars';
import { MiniProduct, ProductRow } from '../components/ProductCard';
import Rail from '../components/Rail';
import {
  AIBadge, Button, CardSkeleton, Chip, EASE, LoadError, MatchRing, PlatformBadge, Reveal, Script, SectionTitle, Segmented, SpinBadge, Sticker, cx, grid,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { categoryOf, cloudinary, inr, PLATFORMS, TRENDING } from '../lib/format';
import { useApi, useDrift, useSvgId } from '../lib/hooks';
import { searchPath } from '../lib/nav';

const WRAP = 'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8';
const GAP = 'mt-16 sm:mt-28'; // space above each section
const WORDS = ['for you.', 'cheaper.', 'wiser.', 'better.'];
const q = encodeURIComponent;

const MODES = [
  { key: 'search', label: 'Search', icon: Search, path: (t) => searchPath({ q: t }) },
  { key: 'ask', label: 'Ask AI', icon: AIGlyph, placeholder: 'Ask anything — “best phone for gaming under ₹50k?”', path: (t) => `/assistant?q=${q(t)}` },
  { key: 'finder', label: 'Finder', icon: Target, placeholder: 'Describe your needs — “I travel a lot and take photos”', path: (t) => `/finder?needs=${q(t)}` },
];
const SUGGESTIONS = {
  search: TRENDING.slice(0, 4).map((t) => [t, searchPath({ q: t })]),
  ask: ['Best phone under ₹30,000?', 'MacBook or Windows for college?', 'Earbuds with the best ANC'].map((t) => [t, `/assistant?q=${q(t)}`]),
  finder: [['Camera phone', 'Smartphones', 'Great camera for travel'], ['Coding laptop', 'Laptops', 'Fast performance for coding'], ['Gym earbuds', 'Audio', 'Secure fit and sweat resistance'], ['Running watch', 'Smartwatches', 'Accurate GPS for running']]
    .map(([label, category, needs]) => [label, `/finder?category=${q(category)}&needs=${q(needs)}`]),
};

/* ───────────────────────── Small pieces ───────────────────────── */

function WordRotator() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % WORDS.length), 2600);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="relative inline-grid overflow-hidden px-[0.06em] pb-[0.12em] align-bottom">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={WORDS[i]}
          initial={{ y: '100%', opacity: 0, rotate: -4 }} animate={{ y: 0, opacity: 1, rotate: 0 }} exit={{ y: '-100%', opacity: 0, rotate: 4 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="col-start-1 row-start-1 whitespace-nowrap"
        >
          <Script className="text-[1.12em]">{WORDS[i]}</Script>
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

const TREND = [38, 34, 36, 30, 33, 26, 29, 21, 25, 17, 20, 10];

function Sparkline({ className }) {
  const id = useSvgId();
  const d = TREND.map((y, i) => `${i ? 'L' : 'M'}${(i / (TREND.length - 1)) * 200} ${y}`).join(' ');
  return (
    <svg viewBox="0 0 200 48" preserveAspectRatio="none" className={className} aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0e8a7b" stopOpacity=".25" /><stop offset="1" stopColor="#0e8a7b" stopOpacity="0" /></linearGradient></defs>
      <path d={`${d} L200 48 L0 48Z`} fill={`url(#${id})`} />
      <motion.path d={d} fill="none" stroke="#0e8a7b" strokeWidth="2.6" strokeLinecap="round" vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.6, ease: 'easeOut' }} />
    </svg>
  );
}

function CountUp({ to, suffix = '' }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView || !to) return undefined;
    const controls = animate(0, to, { duration: 1.6, ease: 'easeOut', onUpdate: (v) => { if (ref.current) ref.current.textContent = Math.round(v) + suffix; } });
    return () => controls.stop();
  }, [inView, to, suffix]);
  return <span ref={ref}>0{suffix}</span>;
}

/* ───────────────────────── Hero ───────────────────────── */

function HeroComposer() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('search');
  const [text, setText] = useState('');
  const [hint, setHint] = useState(0);
  const current = MODES.find((m) => m.key === mode);
  const placeholder = current.placeholder ?? `Try “${TRENDING[hint]}”`;

  useEffect(() => {
    const id = setInterval(() => setHint((h) => (h + 1) % TRENDING.length), 2800);
    return () => clearInterval(id);
  }, []);

  const submit = (e) => {
    e.preventDefault();
    if (text.trim()) navigate(current.path(text.trim()));
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.7 }} className="relative mt-8 w-full max-w-xl">
      <div className="card rounded-[30px] p-2 shadow-lift">
        <Segmented options={MODES} value={mode} onChange={setMode} id="hero-mode" size="sm" className="w-fit" />
        <form onSubmit={submit} className="flex items-center gap-3 px-3 pt-1.5">
          <current.icon className="size-5 shrink-0 text-coral" />
          <div className="relative min-w-0 flex-1">
            <input value={text} maxLength={200} onChange={(e) => setText(e.target.value)} aria-label={current.label} className="h-12 w-full bg-transparent text-base" />
            {!text && (
              <AnimatePresence mode="wait">
                <motion.span key={placeholder} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                  className="pointer-events-none absolute inset-0 flex items-center text-muted">
                  <span className="truncate">{placeholder}</span>
                </motion.span>
              </AnimatePresence>
            )}
          </div>
          <Button type="submit" size="icon" className="size-11" aria-label={current.label}><ArrowRight className="size-5" /></Button>
        </form>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {SUGGESTIONS[mode].map(([label, path]) => (
          <Link key={label} to={path} className="rounded-full border border-line-strong/60 bg-paper/70 px-3 py-1.5 text-xs font-medium text-ink/70 transition hover:border-ink hover:text-ink pointer-coarse:py-2">{label}</Link>
        ))}
      </div>
    </motion.div>
  );
}

/** Poster collage: product on a morphing blob, stickers, a price card and an AI verdict. */
function HeroCollage({ product, failed }) {
  if (!product) return failed ? null : <div className="skeleton mx-auto aspect-square w-full max-w-md rounded-full" />;
  const prices = product.listings.map((l) => l.price);
  const spread = Math.max(...prices) - Math.min(...prices);
  const float = (delay) => ({ initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.7 } });

  return (
    <div className="relative mx-auto w-full max-w-[30rem]">
      <div className="relative aspect-square">
        <div className="absolute inset-[6%] animate-morph bg-blush/70" />
        <div className="absolute inset-[14%] animate-morph bg-peach [animation-delay:-4s]" />
        <DotPatch className="absolute -left-2 top-[8%] h-28 w-32 text-mint" />
        <Triangles className="absolute right-[6%] top-[4%] text-mint" />
        <Cross className="absolute bottom-[10%] left-[8%] size-4 text-ink/50" />
        <Ring className="absolute right-[2%] top-[46%] size-5 text-ink/40" />
        <span className="absolute left-[20%] top-[2%] size-2.5 rounded-full bg-ink" />

        <motion.div {...float(0.3)} className="absolute inset-[20%]">
          <Link to={`/product/${product.id}`} aria-label={product.name} className="relative block size-full rounded-full bg-paper shadow-lift">
            <img src={cloudinary(product.image, 500)} alt={product.name} className="photo absolute inset-[16%] size-[68%] object-contain transition duration-700 hover:-rotate-3 hover:scale-105" />
          </Link>
        </motion.div>

        {spread > 0 && (
          <motion.div {...float(0.6)} className="absolute right-[3%] top-[10%]">
            <SpinBadge text="AI · compare · save · decide · " className="size-28 text-ink sm:size-32">
              <Sticker tone="bg-coral text-white" className="size-16 sm:size-[4.5rem]">
                <span className="block text-[10px] font-bold tracking-wider">SAVE</span>
                <span className="block text-sm sm:text-base">{inr(spread)}</span>
              </Sticker>
            </SpinBadge>
          </motion.div>
        )}
      </div>

      {/* Phones: the cards stack under the circle. sm+: they float around it (`contents` lifts them out). */}
      <div className="relative z-10 -mt-12 flex flex-col gap-3 sm:contents">
        <motion.div {...float(0.8)} className="w-[80%] sm:absolute sm:-left-6 sm:bottom-[18%] sm:w-64">
          <div className="card animate-float rounded-3xl p-3">
            <p className="mb-2 flex items-center justify-between px-1 text-[11px] font-bold uppercase tracking-[.18em] text-muted">
              Store comparison <span className="size-1.5 rounded-full bg-teal" />
            </p>
            <PriceBars listings={product.listings} compact delay={1} />
          </div>
        </motion.div>

        <motion.div {...float(1)} className="-mt-1 ml-auto w-[64%] sm:absolute sm:-right-1 sm:bottom-[2%] sm:mt-0 sm:w-56">
          <div className="animate-float rounded-3xl bg-ink p-4 text-white shadow-lift [animation-delay:-3s]">
            <AIBadge tone="bg-white/10">AI verdict</AIBadge>
            <p className="mt-2.5 text-sm font-semibold leading-snug">Buy on {PLATFORMS[product.lowest.platform].name} — lowest of {product.listings.length} stores.</p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function Hero({ product, failed }) {
  return (
    <section className={cx(WRAP, 'relative grid grid-cols-1 items-center gap-6 pt-4 sm:gap-12 sm:pt-8 lg:grid-cols-[1.08fr_1fr] lg:gap-8')}>
      <div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 rounded-full bg-paper py-1 pl-1 pr-4 text-xs font-medium text-ink/70 shadow-soft">
          <span className="rounded-full bg-ink px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white">NEW</span>
          AI price engine for {Object.values(PLATFORMS).map((p) => p.name).join(' · ')}
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.1 }}
          className="mt-6 font-display text-[clamp(3rem,8.4vw,6.4rem)] font-extrabold leading-[.92] tracking-[-0.045em]"
        >
          Search smart.<br />Shop <WordRotator />
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }} className="mt-6 max-w-lg text-base text-ink/65 sm:text-lg">
          One search across every store, and an AI that tells you exactly what to buy — and where it&apos;s cheapest.
        </motion.p>

        <HeroComposer />

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-7 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold text-muted">Compares</span>
          {Object.keys(PLATFORMS).map((p) => <PlatformBadge key={p} platform={p} />)}
        </motion.div>
      </div>

      <HeroCollage product={product} failed={failed} />
    </section>
  );
}

/* ───────────────────────── Sections ───────────────────────── */

const PROMISE = Array.from({ length: 16 }, () => ['Compare', 'Save', 'Decide', 'Repeat']).flat();

function PromiseTape({ className }) {
  return (
    <div aria-hidden className={cx('overflow-hidden bg-coral text-white', className)}>
      <div className="flex w-max animate-marquee [animation-direction:reverse]">
        {PROMISE.map((word, i) => (
          <span key={i} className="flex items-center gap-[1.7em] pr-[1.7em] font-display font-extrabold uppercase tracking-wide">{word}<span className="size-[.45em] rounded-full bg-butter" /></span>
        ))}
      </div>
    </div>
  );
}

/** Deals on the move. Phones: a card whose strip drifts by itself and can be swiped. md+: two crossing poster tapes. */
function DealBelt({ deals }) {
  const strip = useRef(null);
  useDrift(strip);
  const items = deals.filter((d) => d.savings > 0);
  if (!items.length) return null;
  // Everything appears twice so the loop has no seam; screen readers and the Tab key skip the copy.
  const loop = [...items, ...items].map((deal, i) => ({ deal, copy: i >= items.length && { 'aria-hidden': true, tabIndex: -1 } }));

  return (
    <section aria-label="Biggest savings" className="mt-12 md:mt-24">
      <div className={cx(WRAP, 'md:hidden')}>
        <div className="overflow-hidden rounded-[28px] bg-ink text-white shadow-lift">
          <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5">
            <div>
              <h2 className="font-display text-2xl font-extrabold leading-none tracking-tight">Save up to <span className="text-mint">{inr(items[0].savings)}</span></h2>
              <p className="mt-2 text-xs text-white/60">Same product, cheaper store. Swipe or tap one.</p>
            </div>
            <Link to="/search?sort=savings" aria-label="See all savings" className="grid size-11 shrink-0 place-items-center rounded-full bg-coral transition active:scale-95"><ArrowRight className="size-5" /></Link>
          </div>
          <div ref={strip} className="no-scrollbar rail-fade flex gap-2.5 overflow-x-auto overscroll-x-contain px-5 pb-5 [--rail-end:1.25rem] [--rail-start:1.25rem]">
            {loop.map(({ deal, copy }, i) => (
              <MiniProduct key={i} product={deal} note={<span className="rounded-full bg-mint px-2 py-0.5 text-[11px] font-bold text-ink">Save {inr(deal.savings)}</span>} {...copy} />
            ))}
          </div>
          <PromiseTape className="py-2 text-xs" />
        </div>
      </div>

      <div className="relative hidden overflow-x-clip py-10 md:block">
        <PromiseTape className="absolute inset-x-[-5%] top-1/2 -translate-y-1/2 rotate-[2.5deg] py-3 text-lg" />
        <div className="relative -rotate-[2deg] bg-ink py-4 text-white shadow-lift">
          <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
            {loop.map(({ deal, copy }, i) => (
              <Link key={i} to={`/product/${deal.id}`} className="flex items-center gap-3 whitespace-nowrap pr-10 text-sm" {...copy}>
                <span className="text-white/70">{deal.name}</span>
                <span className="font-display font-extrabold">{inr(deal.lowest.price)}</span>
                <span className="rounded-full bg-mint px-2 py-0.5 font-mono text-[11px] font-bold text-ink">▼ {inr(deal.savings)}</span>
                <span className="ml-6 text-coral">✦</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Stats({ categories }) {
  const total = categories.reduce((s, c) => s + c.count, 0);
  const brands = new Set(categories.flatMap((c) => c.brands)).size;
  const items = [[total, '', 'Products tracked', 'bg-peach'], [Object.keys(PLATFORMS).length, '', 'Stores compared', 'bg-[#d9f2ee]'], [brands, '+', 'Brands covered', 'bg-butter'], [90, 'd', 'Price history', 'bg-paper']];
  return (
    <div className={cx(WRAP, 'mt-4 grid grid-cols-2 gap-3 md:mt-14 md:grid-cols-4')}>
      {items.map(([value, suffix, label, tone], i) => (
        <Reveal key={label} delay={i * 0.06} className={cx('rounded-[26px] p-5 sm:p-7', tone, tone === 'bg-paper' && 'card')}>
          <p className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl"><CountUp to={value} suffix={suffix} /></p>
          <p className="mt-1.5 text-[11px] font-bold uppercase tracking-[.12em] text-ink/60 sm:mt-2 sm:text-xs sm:tracking-[.18em]">{label}</p>
        </Reveal>
      ))}
    </div>
  );
}

function Bento({ product }) {
  const tiles = [
    {
      to: '/search', span: 'sm:col-span-2 lg:col-span-4', tone: 'bg-paper card', icon: Scale, title: 'One search. Every store.',
      text: 'The same model on Amazon, Flipkart and Myntra, side by side, with the cheapest highlighted.',
      visual: product ? <PriceBars listings={product.listings} compact /> : <div className="skeleton h-32 rounded-2xl" />,
    },
    {
      to: '/assistant', span: 'lg:col-span-2', tone: 'bg-ink text-white', icon: AIGlyph, title: 'An AI that answers',
      text: 'Ask in plain words. Get a straight answer from real catalog data.', dark: true,
      visual: (
        <div className="space-y-2 text-xs">
          <p className="ml-auto w-fit rounded-2xl rounded-br-md bg-coral px-3 py-2 font-semibold">Best ANC earbuds under ₹10k?</p>
          <p className="flex w-fit max-w-[92%] items-center gap-2 rounded-2xl rounded-bl-md bg-white/10 px-3 py-2 text-white/80"><AIGlyph className="size-4" core="#fff" thinking /> Here are my top 3 picks…</p>
        </div>
      ),
    },
    { to: '/search?sort=savings', span: 'lg:col-span-2', tone: 'bg-[#d9f2ee]', icon: ChartLine, title: 'Price history', text: 'See where today’s price sits in its 90-day range.', visual: <Sparkline className="h-20 w-full" /> },
    {
      to: '/account?tab=alerts', span: 'lg:col-span-2', tone: 'bg-butter', icon: Bell, title: 'Price-drop alerts', text: 'Set a target price and we’ll email you when it’s hit.',
      visual: (
        <div className="flex items-center justify-between rounded-2xl bg-paper p-3 text-sm font-semibold shadow-soft">
          <span className="flex items-center gap-2"><span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-teal opacity-75" /><span className="relative size-2 rounded-full bg-teal" /></span>Target reached</span>
          <span className="font-mono text-xs text-teal">−8%</span>
        </div>
      ),
    },
    {
      to: '/finder', span: 'lg:col-span-2', tone: 'bg-peach', icon: Target, title: 'Smart Finder', text: 'Budget and priorities in — top 3 matches with a fit score out.',
      visual: <div className="flex items-center gap-3"><MatchRing value={94} /><MatchRing value={87} className="size-12 opacity-80" /><MatchRing value={78} className="size-10 opacity-60" /></div>,
    },
  ];

  return (
    <section className={cx(WRAP, GAP)}>
      <SectionTitle eyebrow="What thedly does" title={<>Everything you need<br className="hidden sm:block" /> to <Script className="text-[1.15em]">buy right.</Script></>} />
      <Reveal>
        <Rail bleed snap className="-mb-4" rowClassName="gap-3 pb-4 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible lg:grid-cols-6">
          {tiles.map(({ to, span, tone, icon: Icon, title, text, visual, dark }) => (
            <Link key={title} to={to} className={cx('group flex w-[82%] shrink-0 snap-start flex-col gap-6 rounded-[28px] p-5 transition duration-300 hover:-translate-y-1 hover:shadow-lift sm:w-auto sm:p-6', span, tone)}>
              <div className="flex items-start justify-between gap-4">
                <span className={cx('grid size-11 place-items-center rounded-full', dark ? 'bg-white/10' : 'bg-paper shadow-soft')}><Icon className={cx('size-5', dark ? 'text-white' : 'text-coral')} {...(dark && { core: '#fff' })} /></span>
                <span className={cx('grid size-9 place-items-center rounded-full transition group-hover:rotate-45', dark ? 'bg-coral' : 'bg-ink text-white')}><ArrowUpRight className="size-4" /></span>
              </div>
              <div className="flex-1">{visual}</div>
              <div>
                <h3 className="font-display text-xl font-extrabold tracking-tight">{title}</h3>
                <p className={cx('mt-1.5 text-sm leading-relaxed', dark ? 'text-white/65' : 'text-ink/65')}>{text}</p>
              </div>
            </Link>
          ))}
        </Rail>
      </Reveal>
    </section>
  );
}

/** Category panels with real product photos; the hovered panel widens on desktop. */
function Categories({ categories }) {
  return (
    <section className={cx(WRAP, GAP)}>
      <SectionTitle eyebrow="Categories" title={<>Shop by what <Script className="text-[1.15em]">you need</Script></>}
        action={<Button as={Link} to="/search" variant="outline">All products <ArrowRight className="size-4" /></Button>} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:flex lg:h-[28rem]">
        {categories.map((c, i) => {
          const { tone, blob, icon: Icon } = categoryOf(c.name);
          const [hero, ...extras] = c.images ?? [];
          return (
            <Reveal key={c.name} delay={i * 0.06} className="lg:flex-1 lg:transition-[flex-grow] lg:duration-700 lg:ease-out lg:hover:flex-[1.7]">
              <Link to={searchPath({ category: c.name })}
                className={cx('group relative flex h-52 flex-col justify-between overflow-hidden rounded-[28px] p-3.5 transition duration-500 hover:shadow-lift sm:h-80 sm:p-5 lg:h-full', tone)}>
                <Blob variant={i} className={cx('absolute left-1/2 top-[44%] w-[105%] -translate-x-1/2 -translate-y-1/2 transition duration-700 group-hover:rotate-12 group-hover:scale-110', blob)} />
                {hero && (
                  <img src={cloudinary(hero, 520)} alt="" loading="lazy"
                    className="absolute left-1/2 top-[44%] h-[52%] w-[78%] -translate-x-1/2 -translate-y-1/2 photo object-contain transition duration-700 group-hover:-rotate-6 group-hover:scale-110" />
                )}
                {extras.map((img, j) => (
                  <img key={img} src={cloudinary(img, 200)} alt="" loading="lazy"
                    className={cx('absolute hidden size-20 rounded-2xl bg-paper object-contain p-2 opacity-0 shadow-soft transition duration-700 group-hover:opacity-100 lg:block',
                      j === 0 ? 'right-4 top-16 rotate-6 group-hover:translate-y-2' : 'left-4 top-24 -rotate-6 group-hover:-translate-y-2')} />
                ))}
                <div className="relative flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-full bg-paper shadow-soft"><Icon className="size-4 text-coral" /></span>
                  <span className="font-display text-sm font-extrabold text-ink/40">0{i + 1}</span>
                </div>
                <div className="relative flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-[clamp(.95rem,4.6vw,1.25rem)] font-extrabold tracking-tight sm:text-3xl">{c.name}</h3>
                    <p className="mt-0.5 text-xs font-medium text-ink/60 sm:text-sm"><span className="hidden sm:inline">{c.count} products · </span>from {inr(c.min_price)}</p>
                  </div>
                  <span className="hidden size-10 shrink-0 place-items-center rounded-full bg-ink text-white transition group-hover:-rotate-45 sm:grid"><ArrowRight className="size-4" /></span>
                </div>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

function DealRadar({ deals, error, onRetry }) {
  const [category, setCategory] = useState('All');
  const categories = ['All', ...new Set((deals ?? []).map((d) => d.category))];
  const shown = (deals ?? []).filter((d) => category === 'All' || d.category === category).slice(0, 8);

  return (
    <section className={cx(WRAP, GAP)}>
      <SectionTitle eyebrow="Deal radar" title={<>Same product. <Script className="text-[1.15em]">Lower price.</Script></>}
        action={<Button as={Link} to="/search?sort=savings" variant="outline">View all deals <ArrowRight className="size-4" /></Button>}>
        The biggest price gaps between stores.
      </SectionTitle>
      {error ? (
        <LoadError title="Couldn’t load the deals" error={error} onRetry={onRetry} />
      ) : (
        <>
          <Rail bleed active={category} className="mb-4 sm:mb-6" rowClassName="gap-2">
            {categories.map((c) => <Chip key={c} active={category === c} onClick={() => setCategory(c)}>{c}</Chip>)}
          </Rail>
          {deals ? <ProductRow key={category} items={shown} /> : <div className={grid}><CardSkeleton count={4} /></div>}
        </>
      )}
    </section>
  );
}

function RecentlyViewed() {
  const { recent, clearRecent } = useApp();
  if (!recent.length) return null;
  return (
    <section className={cx(WRAP, GAP)}>
      <SectionTitle eyebrow="Pick up where you left off" title="Recently viewed"
        action={<button onClick={clearRecent} className="cursor-pointer py-1.5 text-sm font-semibold text-muted transition hover:text-danger">Clear</button>} />
      <ProductRow always items={recent} />
    </section>
  );
}

/* How it works — pinned "polaroid" steps on an ink board, joined by a hand-drawn path. */
function StepVisual({ step, product }) {
  if (step === 0) {
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 rounded-full bg-sand px-3 py-2 text-xs text-ink/70"><Search className="size-3.5 text-coral" />phone with great camera<span className="h-3.5 w-px animate-pulse bg-ink" /></div>
        <div className="flex gap-1.5">{['Camera', 'Under ₹50k', '5G'].map((t) => <span key={t} className="rounded-full bg-peach px-2 py-0.5 text-[10px] font-semibold">{t}</span>)}</div>
      </div>
    );
  }
  if (step === 1) return product ? <PriceBars listings={product.listings} compact /> : <div className="skeleton h-24 rounded-2xl" />;
  return (
    <div className="rounded-2xl bg-ink p-3 text-white">
      <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-mint"><AIGlyph className="size-4" core="#fff" /> Verdict</p>
      <p className="mt-1.5 text-xs leading-relaxed text-white/80">Buy now — it’s at its 90-day low on {product ? PLATFORMS[product.lowest.platform].name : 'Flipkart'}.</p>
    </div>
  );
}

const STEPS = [
  { title: 'Search or describe', text: 'Type a model, or just say what you need. The AI matches meaning, not only keywords.', tilt: 'lg:-rotate-3', tape: 'bg-mint/70', offset: 'lg:mt-0' },
  { title: 'Compare everywhere', text: 'Every store’s price for the exact same product, with the gap and the 90-day trend.', tilt: 'lg:rotate-2', tape: 'bg-blush/80', offset: 'lg:mt-20' },
  { title: 'Decide with AI', text: 'Pros, cons, a clear verdict and whether to buy now or wait for a drop.', tilt: 'lg:-rotate-2', tape: 'bg-butter', offset: 'lg:mt-6' },
];

function HowItWorks({ product }) {
  return (
    <section className={cx(GAP, 'mx-auto max-w-[88rem] px-3 sm:px-6')}>
      <div className="relative overflow-hidden rounded-[2.5rem] bg-ink px-4 py-10 text-white sm:rounded-[3.5rem] sm:px-10 sm:py-16 lg:px-16 lg:py-20">
        <DotPatch className="absolute -left-4 top-10 h-40 w-40 text-white/10" />
        <DotPatch className="absolute -right-4 bottom-6 h-32 w-56 text-mint/20" />
        <Triangles className="absolute right-10 top-12 hidden text-coral lg:block" />

        <Reveal className="relative max-w-2xl">
          <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.24em] text-mint"><span className="size-1.5 rounded-full bg-mint" />How it works</p>
          <h2 className="mt-3 font-display text-[2rem] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[3rem]">
            From search to smart buy in <Script className="text-[1.15em] text-coral">three moves.</Script>
          </h2>
        </Reveal>

        <Reveal className="relative mt-6 lg:mt-14">
          {/* hand-drawn path joining the cards on wide screens; smaller ones swipe through them */}
          <svg aria-hidden viewBox="0 0 1000 200" preserveAspectRatio="none" className="absolute inset-x-[8%] top-24 hidden h-40 w-[84%] lg:block">
            <motion.path d="M10 60 C 200 -10, 300 190, 500 120 S 820 10, 990 90" fill="none" stroke="#93ddd3" strokeWidth="3" strokeDasharray="10 12" strokeLinecap="round"
              initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 2, ease: 'easeInOut' }} />
          </svg>
          <Rail bleed snap rowClassName="gap-3 pt-4 sm:gap-5 lg:grid lg:grid-cols-3 lg:gap-10 lg:overflow-visible lg:pt-0">
            {STEPS.map(({ title, text, tilt, tape, offset }, i) => (
              <div key={title} className={cx('relative w-[82%] shrink-0 snap-start sm:w-[46%] lg:w-auto', offset)}>
                <div className={cx('relative h-full rounded-[26px] bg-paper p-5 text-ink transition duration-500 hover:rotate-0 hover:scale-[1.03] lg:h-auto lg:shadow-[0_30px_60px_-30px_rgba(0,0,0,.8)]', tilt)}>
                  <span aria-hidden className={cx('absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 -rotate-3 rounded-sm opacity-90', tape)} />
                  <div className="flex items-start justify-between">
                    <span className="text-outline font-display text-6xl font-extrabold leading-none [-webkit-text-stroke:2px_#ef6b4f]">0{i + 1}</span>
                    <Squiggle className="mt-3 w-12 text-mint" />
                  </div>
                  <div className="mt-5 min-h-24"><StepVisual step={i} product={product} /></div>
                  <h3 className="mt-5 font-display text-xl font-extrabold tracking-tight">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink/65">{text}</p>
                </div>
              </div>
            ))}
          </Rail>
        </Reveal>
      </div>
    </section>
  );
}

function FinalCTA({ categories }) {
  const images = categories.map((c) => c.images?.[0]).filter(Boolean).slice(0, 3);
  return (
    <Reveal className={cx(WRAP, GAP)}>
      <div className="relative overflow-hidden rounded-[2.5rem] bg-coral px-6 py-12 text-white sm:rounded-[3.5rem] sm:px-12 sm:py-20">
        <Blob variant={1} className="absolute -left-24 -top-24 w-80 text-white/10" />
        <Blob className="absolute -bottom-32 -right-20 w-96 text-ember/40" />
        <DotPatch className="absolute right-8 top-8 h-24 w-40 text-white/30" />
        <Triangles className="absolute bottom-10 left-8 text-butter" />
        {images.map((img, i) => (
          <img key={img} src={cloudinary(img, 220)} alt="" aria-hidden
            className={cx('absolute hidden size-28 rounded-[1.75rem] bg-paper object-contain p-3 shadow-lift lg:block',
              ['left-[7%] top-[18%] -rotate-12', 'right-[8%] top-[46%] rotate-12', 'bottom-[10%] left-[18%] rotate-6'][i])} />
        ))}
        <div className="relative mx-auto max-w-3xl text-center">
          <AIBadge>Powered by thedly AI</AIBadge>
          <h2 className="mt-6 font-display text-[2.6rem] font-extrabold leading-[.98] tracking-[-0.04em] sm:text-7xl">
            Your next buy,<br /><Script color="text-butter" className="text-[1.1em]">decided in seconds.</Script>
          </h2>
          <p className="mx-auto mt-5 max-w-lg text-white/85">Stop opening ten tabs. Ask once, compare everywhere, and buy with confidence.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button as={Link} to="/assistant" size="lg"><AIGlyph className="size-5" core="#fff" /> Ask thedly AI</Button>
            <Button as={Link} to="/finder" size="lg" variant="light">Find my match <Target className="size-4" /></Button>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

/* ───────────────────────── Page ───────────────────────── */

export default function Home() {
  const { data: deals, error, reload } = useApi('/products/deals?limit=16');
  const { data: meta } = useApi('/products/meta');
  const categories = meta?.categories ?? [];
  const featured = deals?.find((d) => d.listings.length > 2 && d.image) ?? deals?.find((d) => d.listings.length > 1);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="overflow-x-clip pb-8">
      <Hero product={featured} failed={Boolean(error)} />
      {deals && <DealBelt deals={deals} />}
      {categories.length > 0 && <Stats categories={categories} />}
      <Bento product={featured} />
      {categories.length > 0 && <Categories categories={categories} />}
      <DealRadar deals={deals} error={error} onRetry={reload} />
      <RecentlyViewed />
      <HowItWorks product={featured} />
      <FinalCTA categories={categories} />
    </motion.div>
  );
}
