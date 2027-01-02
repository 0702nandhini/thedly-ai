import { AnimatePresence, motion } from 'motion/react';
import { Check, Crown, Plus, Scale, Search, Star, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import AIGlyph from '../components/AIGlyph';
import { Blob, DotPatch } from '../components/Decor';
import ProductImage from '../components/ProductImage';
import Rail from '../components/Rail';
import { Button, Chip, Empty, LoadError, Page, PageHeader, PlatformDot, Script, Spinner, Sticker, cx } from '../components/ui';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { categoryOf, inr, PLATFORMS, toggleItem } from '../lib/format';
import { useApi, useDebounced, useSessionState } from '../lib/hooks';
import { explorePath } from '../lib/nav';

/** Each slot gets a letter and colour, repeated in every row so columns are easy to follow. */
const SLOTS = [
  { letter: 'A', dot: 'bg-coral', outline: 'outline-coral' },
  { letter: 'B', dot: 'bg-teal', outline: 'outline-teal' },
  { letter: 'C', dot: 'bg-apricot', outline: 'outline-apricot' },
];

function SlotTag({ index, size = 'size-6 text-[11px]', className }) {
  return <span className={cx('grid shrink-0 place-items-center rounded-full font-extrabold text-white', size, SLOTS[index].dot, className)}>{SLOTS[index].letter}</span>;
}

/* ───────────────────────── Empty slot: suggestions, replaced by matches as you type ───────────────────────── */

function AddSlot({ category, index }) {
  const { compare, toggleCompare } = useApp();
  const [q, setQ] = useState('');
  const term = useDebounced(q.trim(), 300);
  const matches = useApi(term.length > 1 ? `/products/search?q=${encodeURIComponent(term)}` : null);
  const popular = useApi(category ? `/products/search?category=${encodeURIComponent(category)}&sort=rating` : '/products/deals?limit=8');
  const data = matches.data ?? popular.data;
  const options = (data?.results ?? data ?? []).filter((p) => !compare.some((c) => c.id === p.id)).slice(0, 4);

  return (
    <div className="flex h-full flex-col rounded-[28px] border-2 border-dashed border-line-strong bg-paper/60 p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <SlotTag index={index} className="opacity-50" />
        <p className="text-sm font-bold text-ink/70">Add a product</p>
      </div>
      <div className="mt-4 flex items-center gap-2 rounded-full border border-line-strong/70 bg-paper px-3.5 focus-within:border-coral/60 focus-within:ring-4 focus-within:ring-coral/10">
        <Search className="size-4 shrink-0 text-coral" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a model…" aria-label="Search a product to compare" className="h-11 min-w-0 flex-1 bg-transparent text-sm" />
        {matches.loading && <Spinner className="size-4" />}
      </div>
      {data && (
        <div className="mt-5" aria-live="polite">
          <p className="text-[11px] font-bold uppercase tracking-[.2em] text-muted">{matches.data ? 'Matches' : category ? `Popular in ${category}` : 'Popular right now'}</p>
          <div className="mt-2 space-y-1.5">
            {options.map((p) => (
              <button key={p.id} onClick={() => { toggleCompare(p); setQ(''); }} className="group flex w-full cursor-pointer items-center gap-2.5 rounded-2xl p-1.5 text-left transition hover:bg-paper">
                <ProductImage product={p} width={80} tone={categoryOf(p.category).tone} className="size-10 rounded-xl" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="text-xs text-muted">{inr(p.lowest?.price)}</span>
                </span>
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink text-white opacity-60 transition group-hover:bg-coral group-hover:opacity-100"><Plus className="size-3.5" /></span>
              </button>
            ))}
            {!options.length && <p className="py-2 text-sm text-muted">No matches. Try another name.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── Product slot ───────────────────────── */

function ProductSlot({ product: p, index, winner, label, onRemove }) {
  const { tone, blob } = categoryOf(p.category);
  return (
    <div className={cx('card relative flex h-full flex-col overflow-hidden rounded-[28px] transition', winner && 'outline-4 outline-offset-2', winner && SLOTS[index].outline)}>
      <div className={cx('relative h-48 overflow-hidden sm:h-56', tone)}>
        <Blob variant={index} className={cx('absolute left-1/2 top-1/2 w-64 -translate-x-1/2 -translate-y-1/2', blob)} />
        <ProductImage product={p} width={360} tone="bg-paper" className="absolute left-1/2 top-1/2 size-36 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-lift sm:size-40" imgClassName="size-[68%]" />
        <SlotTag index={index} size="size-8 text-sm" className="absolute left-4 top-4" />
        <button onClick={onRemove} className="absolute right-3 top-3 grid size-8 cursor-pointer place-items-center rounded-full bg-paper text-muted shadow-soft transition hover:bg-ink hover:text-white" aria-label={`Remove ${p.name}`}><X className="size-4" /></button>
        {winner && (
          <Sticker tone="bg-ink text-white" className="absolute bottom-3 right-3 size-[4.5rem] rotate-[-10deg]">
            <Crown className="mx-auto size-4 text-butter" />
            <span className="block text-[11px] tracking-wide">AI PICK</span>
          </Sticker>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-[11px] font-bold uppercase tracking-[.2em] text-muted">{p.brand}</p>
        <Link to={`/product/${p.id}`} className="mt-1 font-display text-lg font-extrabold leading-snug tracking-tight transition hover:text-coral">{p.name}</Link>
        {label && <p className="mt-2 w-fit rounded-full bg-peach px-2.5 py-1 text-xs font-semibold text-ember">{label}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-4">
          <div>
            <p className="font-display text-2xl font-extrabold tracking-tight">{inr(p.lowest.price)}</p>
            <p className="flex items-center gap-1.5 text-xs text-muted"><PlatformDot platform={p.lowest.platform} />{PLATFORMS[p.lowest.platform].name}</p>
          </div>
          <span className="flex items-center gap-1 rounded-full bg-sand px-2.5 py-1 text-sm font-bold"><Star className="size-3.5 fill-gold text-gold" />{p.rating}</span>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── AI verdict ───────────────────────── */

function Verdict({ products, verdict, setVerdict }) {
  const priorities = categoryOf(products[0]?.category).priorities.slice(0, 5);
  const [chosen, setChosen] = useSessionState('thedly_compare_priorities', []);
  const [extra, setExtra] = useSessionState('thedly_compare_extra', '');
  const picked = chosen.filter((p) => priorities.includes(p)); // other categories have other priorities
  const [thinking, setThinking] = useState(false);
  const answer = useRef(null);
  const winner = products.find((p) => p.id === verdict?.winner_id);
  const toggle = (p) => setChosen(toggleItem(picked, p));

  // On phones the answer sits below the button: bring it into view as it appears.
  const showAnswer = () => answer.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  const ask = async () => {
    setThinking(true);
    setVerdict(null);
    try {
      const priority = [...picked, extra.trim()].filter(Boolean).join(', ');
      setVerdict(await api('/ai/compare', { method: 'POST', body: { ids: products.map((p) => p.id), priority } }));
    } catch (e) {
      toast.error(e.message);
    } finally {
      setThinking(false);
    }
  };

  return (
    <div className="relative mt-6 overflow-hidden rounded-[2rem] bg-ink p-5 text-white sm:p-8">
      <DotPatch className="absolute -right-4 -top-4 h-28 w-44 text-white/10" />
      <div className="relative grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div>
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.22em] text-mint"><AIGlyph className="size-5" core="#fff" thinking={thinking} /> AI verdict</p>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight">Which one should <Script className="text-[1.15em] text-coral">you</Script> buy?</h2>
          <p className="mt-2 text-sm text-white/60">Tell the AI what matters most — or let it weigh everything.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {priorities.map((p) => <Chip key={p} tone="dark" active={picked.includes(p)} onClick={() => toggle(p)}>{p}</Chip>)}
          </div>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={120} placeholder="Anything else? e.g. “I game a lot”"
              className="h-12 min-w-0 shrink-0 rounded-full border border-white/15 sm:flex-1 bg-white/5 px-5 text-sm text-white placeholder:text-white/40 focus:border-coral" />
            <Button variant="accent" size="lg" onClick={ask} loading={thinking}>{!thinking && <AIGlyph className="size-5" core="#fff" />} Get verdict</Button>
          </div>
        </div>

        <div ref={answer} className="min-h-44 scroll-mb-28 rounded-[1.5rem] bg-white/[.06] p-5 sm:p-6 lg:scroll-mb-6" aria-live="polite">
          <AnimatePresence mode="wait">
            {thinking ? (
              <motion.div key="t" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onAnimationStart={showAnswer} className="flex h-full min-h-36 flex-col items-center justify-center gap-3 text-center">
                <AIGlyph className="size-12" core="#fff" thinking />
                <p className="shimmer-text text-sm font-semibold">Weighing specs, prices and ratings…</p>
              </motion.div>
            ) : verdict ? (
              <motion.div key="v" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} onAnimationStart={showAnswer}>
                {winner && (
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10 text-butter"><Crown className="size-5" /></span>
                    <p className="min-w-0 text-sm font-bold leading-snug">
                      <span className="block text-[11px] uppercase tracking-[.18em] text-butter">Winner · {SLOTS[products.indexOf(winner)].letter}</span>
                      {winner.name}
                    </p>
                  </div>
                )}
                <p className="mt-3 font-display text-2xl font-extrabold leading-tight">{verdict.headline}</p>
                <p className="mt-2 text-sm leading-relaxed text-white/70">{verdict.reason}</p>
              </motion.div>
            ) : (
              <motion.div key="e" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex h-full min-h-36 flex-col items-center justify-center text-center text-white/50">
                <Scale className="size-8" />
                <p className="mt-3 text-sm">The verdict appears here.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Scoreboard & spec sheet ───────────────────────── */

const COLUMNS = 'grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] gap-1.5 sm:gap-3';

/** One panel of the scoreboard. Below `lg` the product names stay pinned above the values while you scroll. */
function Table({ title, action, products, className, children }) {
  return (
    <div className={cx('card overflow-clip rounded-[28px]', className)} style={{ '--cols': products.length }}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <p className="font-display text-xl font-extrabold">{title}</p>
        {action}
      </div>
      <div className={cx(COLUMNS, 'sticky top-18 z-10 border-t border-line bg-paper px-3 py-2.5 shadow-[0_10px_16px_-14px_rgba(120,60,30,.6)] sm:px-6 lg:hidden')}>
        {products.map((p, i) => (
          <p key={p.id} className="flex min-w-0 items-start gap-1.5 text-[11px] font-bold leading-tight sm:text-xs">
            <SlotTag index={i} size="size-4 text-[9px]" /><span className="line-clamp-2 min-w-0 break-words">{p.name}</span>
          </p>
        ))}
      </div>
      {children}
    </div>
  );
}

function Row({ label, cells, badge }) {
  return (
    <div className="border-t border-line px-3 py-3.5 sm:px-6 sm:py-4">
      <p className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.18em] text-muted sm:mb-2.5">{label}{badge}</p>
      <div className={COLUMNS}>
        {cells.map((cell, i) => (
          <div key={i} className={cx('flex min-w-0 items-start gap-2 rounded-xl p-2 text-[13px] leading-snug sm:rounded-2xl sm:p-2.5 sm:text-sm', cell.best ? 'bg-[#e3f6f2]' : 'bg-sand/70')}>
            <SlotTag index={i} size="size-5 text-[10px]" className="max-lg:hidden" />
            <span className="min-w-0 flex-1 break-words font-medium">{cell.value}</span>
            {cell.best && <Check className="mt-0.5 size-3.5 shrink-0 text-teal sm:size-4" strokeWidth={3} aria-label="Best" />}
          </div>
        ))}
      </div>
    </div>
  );
}

function SpecSheet({ products }) {
  const [onlyDiff, setOnlyDiff] = useSessionState('thedly_compare_diff', false);
  const best = (values, pick) => { const target = pick(...values); return values.map((v) => values.length > 1 && v === target && values.filter((x) => x === target).length < values.length); };
  const prices = products.map((p) => p.lowest.price);
  const ratings = products.map((p) => p.rating);
  const counts = products.map((p) => p.rating_count);
  const glance = [
    ['Best price', products.map((p) => inr(p.lowest.price)), best(prices, Math.min)],
    ['Rating', products.map((p) => `${p.rating} ★`), best(ratings, Math.max)],
    ['Reviews', products.map((p) => p.rating_count.toLocaleString('en-IN')), best(counts, Math.max)],
    ['Stores', products.map((p) => p.listings.map((l) => PLATFORMS[l.platform].name).join(', ')), products.map(() => false)],
  ];
  const labels = [...new Set(products.flatMap((p) => p.specs.map((s) => s.label)))];
  const specs = labels.map((label) => {
    const values = products.map((p) => p.specs.find((s) => s.label === label)?.value ?? '—');
    return { label, values, same: new Set(values).size === 1 };
  }).filter((s) => !onlyDiff || !s.same);

  return (
    <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.3fr] lg:items-start">
      <Table title="At a glance" products={products} className="lg:sticky lg:top-28">
        {glance.map(([label, values, flags]) => <Row key={label} label={label} cells={values.map((value, i) => ({ value, best: flags[i] }))} />)}
      </Table>
      <Table title="Spec sheet" products={products} action={<Chip active={onlyDiff} onClick={() => setOnlyDiff((v) => !v)}>Only differences</Chip>}>
        {specs.length ? specs.map((s) => (
          <Row key={s.label} label={s.label} cells={s.values.map((value) => ({ value }))}
            badge={!s.same && <span className="rounded-full bg-peach px-2 py-0.5 text-[10px] tracking-wider text-ember">differs</span>} />
        )) : <p className="px-6 py-10 text-center text-sm text-muted">These products have identical specs.</p>}
      </Table>
    </div>
  );
}

/* ───────────────────────── Page ───────────────────────── */

export default function Compare() {
  const { compare, toggleCompare, clearCompare } = useApp();
  const ids = compare.map((c) => c.id).join(',');
  const { data, error, reload } = useApi(ids ? `/products/compare?ids=${ids}` : null);
  const [answer, setAnswer] = useSessionState('thedly_compare_verdict', null);
  const verdict = answer?.ids === ids ? answer : null; // a verdict only counts for the products it compared

  const products = compare.map((c) => data?.find((p) => p.id === c.id)).filter(Boolean);
  const loading = ids && !data;
  const labelFor = (id) => verdict?.best_for.find((b) => b.id === id)?.label;
  const slots = [...products, ...Array(Math.max(0, 3 - products.length)).fill(null)];

  return (
    <Page>
      <PageHeader eyebrow="Face-off" title={<>Compare, then let <Script className="text-[1.15em]">AI decide.</Script></>}
        actions={compare.length > 0 && <Button variant="outline" size="sm" onClick={clearCompare}><X className="size-3.5" /> Clear all</Button>}>
        Pick up to 3 products. thedly AI weighs specs, prices and ratings to name a winner.
      </PageHeader>

      {compare.length === 0 ? (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:mt-10 lg:grid-cols-[1fr_1.2fr]">
          <Empty icon={Scale} title="Start a face-off" action={<Button as={Link} to={explorePath()}>Browse products</Button>}>
            Tap the compare icon on any product card — or add one right here.
          </Empty>
          <AddSlot index={0} />
        </div>
      ) : error ? (
        <div className="mt-6 sm:mt-10"><LoadError title="Couldn’t load your comparison" error={error} onRetry={reload} /></div>
      ) : (
        <>
          {/* Slots: swipeable on phones, three columns with VS stickers on larger screens */}
          <div className="relative mt-6 sm:mt-10">
            <Rail bleed snap rowClassName="gap-3 pb-2 pt-1.5 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible">
              {slots.map((p, i) => (
                <motion.div key={p?.id ?? `empty-${i}`} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                  className={cx('w-[80%] shrink-0 snap-start sm:w-auto', i > products.length && !loading && 'hidden sm:block')}>
                  {p ? <ProductSlot product={p} index={i} winner={verdict?.winner_id === p.id} label={labelFor(p.id)} onRemove={() => toggleCompare(p)} />
                    : loading ? <div className="skeleton h-full min-h-80 rounded-[28px]" />
                      : <AddSlot index={i} category={products[0]?.category} />}
                </motion.div>
              ))}
            </Rail>
            {products.length > 1 && [1, 2].slice(0, products.length - 1).map((n) => (
              <span key={n} aria-hidden className="absolute top-24 z-10 hidden -translate-x-1/2 sm:block" style={{ left: `${(n * 100) / 3}%` }}>
                <Sticker tone="bg-coral text-white" className="size-12 text-sm">VS</Sticker>
              </span>
            ))}
          </div>

          {products.length >= 2 ? (
            <>
              <Verdict products={products} verdict={verdict} setVerdict={(result) => setAnswer(result && { ...result, ids })} />
              <SpecSheet products={products} />
            </>
          ) : !loading && (
            <p className="mt-8 rounded-2xl bg-paper/70 p-4 text-center text-sm font-medium text-muted">Add one more product to unlock the AI verdict and the spec sheet.</p>
          )}
        </>
      )}
    </Page>
  );
}
