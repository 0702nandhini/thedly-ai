import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Check, Scale, Search, Target, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import AIGlyph from '../components/AIGlyph';
import { Blob, Cross, DotPatch, Triangles } from '../components/Decor';
import ProductImage from '../components/ProductImage';
import { Button, Chip, Empty, LoadError, MatchRing, Page, PageHeader, PlatformBadge, Script, cx } from '../components/ui';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { categoryOf, CATEGORIES, cloudinary, inr, toggleItem } from '../lib/format';
import { useApi } from '../lib/hooks';

const PODIUM = [
  { place: 1, order: 'sm:order-2', height: 'sm:h-44', tone: 'bg-coral text-white' },
  { place: 2, order: 'sm:order-1', height: 'sm:h-32', tone: 'bg-ink text-white' },
  { place: 3, order: 'sm:order-3', height: 'sm:h-24', tone: 'bg-apricot text-white' },
];

function Step({ n, title, aside, children }) {
  return (
    <div>
      <div className="mb-4 flex items-end justify-between gap-3">
        <p className="flex items-center gap-3 font-display text-lg font-extrabold tracking-tight">
          <span className="text-outline text-3xl leading-none [-webkit-text-stroke:1.5px_#ef6b4f]">{n}</span>{title}
        </p>
        {aside}
      </div>
      {children}
    </div>
  );
}

/** Budget presets at roughly the quarter points of the category's price range. */
function presets(min, max, step) {
  return [0.25, 0.5, 0.75].map((f) => Math.round((min + (max - min) * f) / step) * step);
}

function Placeholder() {
  return (
    <div className="card relative hidden min-h-[34rem] flex-col items-center justify-center overflow-hidden rounded-[2rem] p-10 text-center lg:flex">
      <Blob className="absolute -right-20 -top-20 w-80 text-peach" />
      <DotPatch className="absolute bottom-10 left-8 h-24 w-32 text-mint" />
      <Triangles className="absolute right-10 top-1/2 text-mint" />
      <Cross className="absolute left-12 top-16 size-4 text-ink/30" />
      <div className="relative flex items-end gap-3">
        {[['h-20', '2'], ['h-32', '1'], ['h-14', '3']].map(([h, n]) => (
          <div key={n} className="flex flex-col items-center gap-2">
            <span className="grid size-14 place-items-center rounded-2xl border-2 border-dashed border-line-strong font-display text-xl font-extrabold text-line-strong">?</span>
            <span className={cx('grid w-20 place-items-start justify-center rounded-t-2xl bg-peach pt-2 font-display text-lg font-extrabold text-ember/40', h)}>{n}</span>
          </div>
        ))}
      </div>
      <p className="relative mt-8 font-display text-2xl font-extrabold">Your podium is waiting</p>
      <p className="relative mt-2 max-w-xs text-sm text-muted">Pick a category, set a budget and tell us what matters. The AI ranks your top three.</p>
    </div>
  );
}

function Thinking() {
  return (
    <div className="card flex min-h-[22rem] flex-col items-center justify-center gap-4 rounded-[2rem] p-8 text-center lg:min-h-[34rem]">
      <AIGlyph className="size-16" thinking />
      <p className="shimmer-text font-display text-xl font-bold">Ranking the best matches…</p>
      <p className="max-w-xs text-sm text-muted">Checking specs, prices and ratings against your priorities.</p>
    </div>
  );
}

function Results({ result }) {
  const { compare, toggleCompare } = useApp();
  if (!result.picks.length) {
    return <Empty icon={Search} title="No matches in this budget">{result.summary || 'Try increasing your budget a little.'}</Empty>;
  }
  return (
    <div>
      <div className="flex gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-peach"><AIGlyph className="size-6" /></span>
        <p className="card rounded-[22px] rounded-tl-md p-4 text-[15px] leading-relaxed text-ink/80">{result.summary}</p>
      </div>

      {/* Podium */}
      <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
        {result.picks.map(({ product: p, match }, i) => {
          const spot = PODIUM[i];
          return (
            <motion.div key={p.id} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.15, type: 'spring', bounce: 0.3 }}
              className={cx('flex flex-col', spot.order)}>
              <Link to={`/product/${p.id}`} className="card group relative z-10 flex items-center gap-3 rounded-[24px] p-3 transition hover:-translate-y-1 hover:shadow-lift sm:flex-col sm:text-center">
                {i === 0 && <span className="absolute -top-3 left-1/2 hidden -translate-x-1/2 items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-[10px] font-bold text-white sm:flex"><Trophy className="size-3 text-butter" /> TOP MATCH</span>}
                <ProductImage product={p} width={260} tone={categoryOf(p.category).tone} className="size-20 rounded-2xl sm:aspect-square sm:size-auto sm:w-full" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 font-display text-[15px] font-extrabold leading-snug group-hover:text-coral">{p.name}</p>
                  <p className="mt-1 font-display text-lg font-extrabold">{inr(p.lowest?.price)}</p>
                </div>
                <MatchRing value={match} className="size-14 sm:hidden" />
              </Link>
              <div className={cx('-mt-4 hidden flex-col items-center justify-center gap-1 rounded-b-[22px] rounded-t-md pt-6 sm:flex', spot.height, spot.tone)}>
                <span className="font-display text-4xl font-extrabold leading-none">{spot.place}</span>
                <span className="text-xs font-bold opacity-80">{match}% match</span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Why these picks */}
      <div className="card mt-6 divide-y divide-line rounded-[28px]">
        {result.picks.map(({ product: p, reason, match }, i) => {
          const comparing = compare.some((c) => c.id === p.id);
          return (
            <div key={p.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
              <MatchRing value={match} className="hidden size-14 sm:grid" />
              <div className="min-w-0 flex-1">
                <p className="font-bold leading-snug"><span className="mr-1.5 text-coral">#{i + 1}</span>{p.name}</p>
                <p className="mt-1 text-sm text-muted">{reason}</p>
                {p.lowest && <PlatformBadge platform={p.lowest.platform} className="mt-2" />}
              </div>
              <div className="flex gap-2 *:flex-1 sm:*:flex-none">
                <Button variant={comparing ? 'primary' : 'outline'} size="sm" onClick={() => toggleCompare(p)}>{comparing ? <Check className="size-3.5" /> : <Scale className="size-3.5" />} {comparing ? 'Comparing' : 'Compare'}</Button>
                <Button as={Link} to={`/product/${p.id}`} size="sm">View <ArrowUpRight className="size-3.5" /></Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Finder() {
  const [params] = useSearchParams();
  const { data: meta, error, reload } = useApi('/products/meta');
  const categories = meta?.categories ?? [];
  const [category, setCategory] = useState(() => (CATEGORIES[params.get('category')] ? params.get('category') : 'Smartphones'));
  const [budget, setBudget] = useState(0);
  const [priorities, setPriorities] = useState([]);
  const [needs, setNeeds] = useState((params.get('needs') ?? '').slice(0, 400));
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const current = categories.find((c) => c.name === category);
  const step = current && current.max_price > 20000 ? 1000 : 100;
  const min = current ? Math.floor(current.min_price / step) * step : 0;
  const max = current ? Math.ceil(current.max_price / step) * step : 0;

  useEffect(() => {
    if (current) setBudget(Math.round((current.min_price + current.max_price) / 2 / step) * step);
    setPriorities([]);
    setResult(null);
  }, [current, step]);

  // On stacked (mobile) layouts, bring the results into view once they arrive.
  const resultsRef = useRef(null);
  useEffect(() => {
    if ((busy || result) && window.innerWidth < 1024) resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [busy, result]);

  const togglePriority = (p) => setPriorities((list) => toggleItem(list, p));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      setResult(await api('/ai/recommend', { method: 'POST', body: { category, budget, priorities, needs } }));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <PageHeader eyebrow="Smart Finder" title={<>Find your <Script className="text-[1.15em]">perfect match.</Script></>}>
        Three quick steps. The AI ranks the best options for you, with a fit score.
      </PageHeader>

      <div className="mt-6 grid grid-cols-1 gap-6 sm:mt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
        <form onSubmit={submit} className="card space-y-8 rounded-[2rem] p-5 sm:space-y-9 sm:p-8 lg:sticky lg:top-28">
          <Step n="01" title="What are you buying?">
            {error && <LoadError title="Couldn’t load the categories" error={error} onRetry={reload} />}
            <div className="grid grid-cols-2 gap-2.5">
              {categories.map((c) => {
                const { tone } = categoryOf(c.name);
                const active = c.name === category;
                return (
                  <button type="button" key={c.name} onClick={() => setCategory(c.name)} aria-pressed={active}
                    className={cx('group relative flex h-24 cursor-pointer items-end overflow-hidden rounded-2xl p-3 text-left transition sm:h-28', tone,
                      active ? 'ring-2 ring-ink ring-offset-2 ring-offset-paper' : 'opacity-80 hover:opacity-100')}>
                    {c.images?.[0] && <img src={cloudinary(c.images[0], 200)} alt="" className="absolute -right-0.5 top-1 size-15 photo object-contain transition duration-500 group-hover:scale-110 sm:-right-1 sm:size-24" />}
                    <span className="relative text-sm font-bold">{c.name}</span>
                    {active && <span className="absolute left-2.5 top-2.5 grid size-5 place-items-center rounded-full bg-ink text-white"><Check className="size-3" strokeWidth={3} /></span>}
                  </button>
                );
              })}
            </div>
          </Step>

          {current && (
            <Step n="02" title="Your budget" aside={<p className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{inr(budget)}</p>}>
              <input type="range" min={min} max={max} step={step} value={budget} onChange={(e) => setBudget(Number(e.target.value))}
                style={{ '--fill': `${((budget - min) / (max - min || 1)) * 100}%` }} className="w-full" aria-label="Budget" />
              <div className="mt-2 flex justify-between font-mono text-[11px] text-muted"><span>{inr(current.min_price)}</span><span>{inr(current.max_price)}</span></div>
              <div className="mt-3 flex flex-wrap gap-2">
                {presets(min, max, step).map((v) => <Chip key={v} active={budget === v} onClick={() => setBudget(v)}>Under {inr(v)}</Chip>)}
              </div>
            </Step>
          )}

          <Step n="03" title="What matters most?">
            <div className="flex flex-wrap gap-2">
              {categoryOf(category).priorities.map((p) => <Chip key={p} active={priorities.includes(p)} onClick={() => togglePriority(p)}>{p}</Chip>)}
            </div>
            <textarea value={needs} onChange={(e) => setNeeds(e.target.value)} maxLength={400} rows={2}
              placeholder="Anything else? e.g. “I travel a lot and take many photos”" className="field mt-4 resize-none" />
          </Step>

          <Button type="submit" size="lg" loading={busy} disabled={!current} className="w-full">
            {!busy && <Target className="size-5" />} Find my match
          </Button>
        </form>

        <section ref={resultsRef} aria-live="polite" className="scroll-mt-24">
          <AnimatePresence mode="wait">
            <motion.div key={busy ? 'busy' : result ? 'result' : 'idle'} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {busy ? <Thinking /> : result ? <Results result={result} /> : <Placeholder />}
            </motion.div>
          </AnimatePresence>
        </section>
      </div>
    </Page>
  );
}
