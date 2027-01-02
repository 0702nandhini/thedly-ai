import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Bell, ChevronRight, CircleAlert, Heart, Lightbulb, Scale, Share2, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import PriceBars from '../components/PriceBars';
import PriceChart from '../components/PriceChart';
import { ProductRow } from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import { AIBadge, Button, Card, LoadError, Page, PlatformDot, Reveal, SectionTitle, Spinner, Stars, cx } from '../components/ui';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { approxNote, inr, longDate, PLATFORMS } from '../lib/format';
import { useApi } from '../lib/hooks';
import { explorePath } from '../lib/nav';

const ADVICE_STYLE = {
  'Buy now': 'border-teal/30 bg-teal/15 text-teal',
  'Fair price': 'border-apricot/40 bg-butter text-ink',
  'Wait for a drop': 'border-coral/40 bg-coral/10 text-coral',
};

function Loadable({ loading, error, children }) {
  if (loading) return <div className="space-y-3">{[80, 95, 70].map((w) => <div key={w} className="skeleton h-4 rounded-full" style={{ width: `${w}%` }} />)}</div>;
  if (error) return <p className="flex items-center gap-2 text-sm text-muted"><CircleAlert className="size-4 text-coral" /> {error}</p>;
  return children;
}

function AlertForm({ product, onDone }) {
  const { refreshUser } = useApp();
  const [target, setTarget] = useState(Math.floor(product.lowest.price * 0.95));
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api('/me/alerts', { method: 'POST', body: { product_id: product.id, target_price: Number(target) } });
      toast.success(`We’ll email you when the price hits ${inr(target)}`);
      refreshUser();
      onDone();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <motion.form initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} onSubmit={submit} className="overflow-hidden">
      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-sand p-2">
        <span className="pl-2 text-sm text-muted">Alert me at</span>
        <div className="relative min-w-32 flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">₹</span>
          <input type="number" min="1" max="10000000" value={target} onChange={(e) => setTarget(e.target.value)} className="field py-2 pl-7" aria-label="Target price" />
        </div>
        <Button type="submit" size="sm" loading={saving}>Set alert</Button>
      </div>
    </motion.form>
  );
}

async function share(product) {
  const url = window.location.href;
  try {
    if (navigator.share) await navigator.share({ title: product.name, text: `${product.name} from ${inr(product.lowest.price)} on thedly`, url });
    else { await navigator.clipboard.writeText(url); toast.success('Link copied'); }
  } catch { /* share sheet dismissed */ }
}

export default function Product() {
  const { id } = useParams();
  const { wishlist, toggleWishlist, compare, toggleCompare, requireUser, addRecent } = useApp();
  const [alertOpen, setAlertOpen] = useState(false);
  const { data: p, loading, error, reload } = useApi(`/products/${id}`);
  const history = useApi(`/products/${id}/history`);
  const similar = useApi(`/products/${id}/similar`);
  const insights = useApi(`/ai/insights/${id}`);
  const trend = useApi(`/ai/price-insight/${id}`);

  useEffect(() => { if (p) addRecent(p); }, [p, addRecent]);

  if (loading) return <div className="grid h-[60vh] place-items-center"><Spinner className="size-8" /></div>;
  if (error) return <Page><LoadError title="Couldn’t open this product" error={error} onRetry={reload} /></Page>;

  const saved = wishlist.has(p.id);
  const comparing = compare.some((c) => c.id === p.id);
  const best = p.listings.find((l) => l.platform === p.lowest.platform);
  const actions = [
    [saved ? 'Saved' : 'Save', Heart, () => toggleWishlist(p), saved],
    [comparing ? 'Comparing' : 'Compare', Scale, () => toggleCompare(p), comparing],
    ['Price alert', Bell, () => requireUser('Sign in to set price alerts') && setAlertOpen((o) => !o), alertOpen],
    ['Share', Share2, () => share(p), false],
  ];

  return (
    <Page>
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 overflow-hidden text-sm text-muted sm:mb-4">
        <Link to={explorePath()} className="shrink-0 py-2 hover:text-ink">Explore</Link><ChevronRight className="size-4 shrink-0" />
        <Link to={explorePath(p.category)} className="shrink-0 py-2 hover:text-ink">{p.category}</Link><ChevronRight className="size-4 shrink-0" />
        <span className="truncate text-ink">{p.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-12">
        <Reveal className="lg:sticky lg:top-28 lg:h-fit">
          <div className="card relative overflow-hidden rounded-[2rem] p-3">
            <div aria-hidden className="orb absolute -bottom-20 left-1/2 size-72 -translate-x-1/2 opacity-30" />
            <ProductImage product={p} width={900} className="relative aspect-square rounded-[1.5rem]" />
            {p.savings > 0 && <span className="absolute left-7 top-7 rounded-full bg-ink px-3 py-1.5 text-sm font-bold text-white">Save {inr(p.savings)}</span>}
          </div>
        </Reveal>

        <div>
          <p className="text-[11px] font-bold uppercase tracking-[.24em] text-coral">{p.brand} · {p.category}</p>
          <h1 className="mt-2 font-display text-[2rem] font-extrabold leading-[1.04] tracking-[-0.035em] sm:mt-3 sm:text-[3.4rem] sm:leading-[1]">{p.name}</h1>
          {p.variant && <p className="mt-2 text-muted">{p.variant}</p>}
          <Stars rating={p.rating} count={p.rating_count} className="mt-4" />
          {p.summary && <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">{p.summary}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {p.specs.slice(0, 4).map((s) => <span key={s.label} className="rounded-full border border-line bg-sand px-3 py-1 text-xs text-muted">{s.value}</span>)}
          </div>

          <div className="beam card mt-6 rounded-3xl p-5 sm:mt-7 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 text-sm text-muted">Best price on <PlatformDot platform={p.lowest.platform} /><span className="text-ink">{PLATFORMS[p.lowest.platform].name}</span></p>
                <p className="mt-1 font-display text-5xl font-extrabold tracking-[-0.04em] sm:text-6xl">{inr(p.lowest.price)}</p>
                <p className="mt-1 font-mono text-[11px] text-muted">{approxNote(best) ?? `Checked ${longDate(p.price_date)}`}</p>
              </div>
              {p.savings > 0 && <p className="rounded-2xl border border-teal/30 bg-[#e3f6f2] px-4 py-2 text-sm text-teal">Save {inr(p.savings)} vs next store</p>}
            </div>

            <div className="mt-6 grid grid-cols-4 gap-1.5 sm:gap-2">
              {actions.map(([label, Icon, onClick, active]) => (
                <button key={label} onClick={onClick}
                  className={cx('flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border py-3 text-[11px] transition sm:text-xs', active ? 'border-coral/30 bg-peach text-coral' : 'border-line text-muted hover:border-line-strong hover:text-ink')}>
                  <Icon className={cx('size-4', active && label === 'Saved' && 'fill-current')} />{label}
                </button>
              ))}
            </div>
            <AnimatePresence>{alertOpen && <AlertForm product={p} onDone={() => setAlertOpen(false)} />}</AnimatePresence>
          </div>

          <h2 className="mt-10 font-display text-2xl font-extrabold tracking-tight">Compare across stores</h2>
          <p className="mt-1 text-sm text-muted">Prices change often — confirm the final price on the store before buying.</p>
          <div className="mt-4">
            <PriceBars listings={p.listings} showTitle action={(l, best) => (
              <Button as="a" href={l.url} target="_blank" rel="noopener noreferrer" variant={best ? 'primary' : 'outline'} size="sm" className="ml-1">
                Visit <ArrowUpRight className="size-3.5" />
              </Button>
            )} />
          </div>
        </div>
      </div>

      {/* Price history + AI trend */}
      <section className="mt-12 grid grid-cols-1 gap-4 sm:mt-20 lg:grid-cols-[1.6fr_1fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight">90-day price history</h2>
              <p className="mt-1 text-xs text-muted">Simulated trend for this demo · the latest point is the store price above</p>
            </div>
            <div className="flex gap-3 text-xs">
              {p.listings.map((l) => <span key={l.platform} className="flex items-center gap-1.5 text-muted"><PlatformDot platform={l.platform} />{PLATFORMS[l.platform].name}</span>)}
            </div>
          </div>
          <div className="mt-6">
            <Loadable loading={history.loading} error={history.error}>
              {history.data && <PriceChart series={history.data.series} platforms={p.listings.map((l) => l.platform)} />}
            </Loadable>
          </div>
          {history.data && (
            <div className="mt-4 grid grid-cols-3 gap-2 text-center sm:gap-3">
              {[['Lowest', 'low', 'text-teal'], ['Average', 'avg', 'text-ink'], ['Highest', 'high', 'text-coral']].map(([label, key, color]) => (
                <div key={label} className="rounded-2xl border border-line bg-sand px-1 py-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</p>
                  {p.listings.map(({ platform }) => (
                    <p key={platform} title={PLATFORMS[platform].name} className={cx('mt-1 flex items-center justify-center gap-1.5 font-display text-[clamp(.75rem,3.6vw,1.125rem)] font-extrabold tracking-tight', color)}>
                      <PlatformDot platform={platform} />{inr(history.data.stats[platform][key])}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card className="flex flex-col p-5 sm:p-6">
          <AIBadge>Price trend insight</AIBadge>
          <div className="mt-5 flex-1">
            <Loadable loading={trend.loading} error={trend.error}>
              {trend.data && <>
                <span className={cx('inline-block rounded-full border px-3 py-1 text-sm font-semibold', ADVICE_STYLE[trend.data.advice] ?? ADVICE_STYLE['Fair price'])}>{trend.data.advice}</span>
                <p className="mt-4 leading-relaxed text-muted">{trend.data.summary}</p>
                {trend.data.tip && <p className="mt-4 flex gap-2 rounded-2xl border border-line bg-sand p-3 text-sm"><Lightbulb className="size-4 shrink-0 text-gold" />{trend.data.tip}</p>}
              </>}
            </Loadable>
          </div>
        </Card>
      </section>

      {/* AI pros & cons */}
      <section className="mt-4">
        <Card className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">Pros & cons</h2>
            <AIBadge>Generated by thedly AI</AIBadge>
          </div>
          <div className="mt-6">
            <Loadable loading={insights.loading} error={insights.error}>
              {insights.data && <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {[['pros', 'What’s great', ThumbsUp, 'text-teal', 'bg-teal'], ['cons', 'Think about', ThumbsDown, 'text-coral', 'bg-coral']].map(([key, title, Icon, color, dot]) => (
                    <div key={key} className="rounded-2xl border border-line bg-sand p-4 sm:p-5">
                      <p className={cx('mb-4 flex items-center gap-2 font-semibold', color)}><Icon className="size-4" /> {title}</p>
                      <ul className="space-y-2.5">
                        {(insights.data[key] ?? []).map((t) => <li key={t} className="flex gap-3 text-sm text-muted"><span className={cx('mt-2 size-1.5 shrink-0 rounded-full', dot)} />{t}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
                {(insights.data.best_for || insights.data.verdict) && (
                  <div className="mt-4 rounded-2xl border border-coral/20 bg-peach/50 p-4 sm:p-5">
                    {insights.data.best_for && <p className="text-sm"><span className="text-muted">Best for:</span> <span className="font-semibold">{insights.data.best_for}</span></p>}
                    {insights.data.verdict && <p className="mt-2 text-sm text-muted">{insights.data.verdict}</p>}
                  </div>
                )}
              </>}
            </Loadable>
          </div>
        </Card>
      </section>

      {/* Specs */}
      <section className="mt-4">
        <Card className="p-5 sm:p-8">
          <h2 className="font-display text-2xl font-extrabold tracking-tight">Specifications</h2>
          <dl className="mt-4 grid grid-cols-1 gap-x-10 sm:mt-6 md:grid-cols-2">
            {p.specs.map((s) => (
              <div key={s.label} className="grid grid-cols-[minmax(0,130px)_1fr] gap-4 border-b border-line py-3 text-sm">
                <dt className="text-muted">{s.label}</dt><dd className="font-medium">{s.value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </section>

      {similar.data?.length > 0 && (
        <section className="mt-12 sm:mt-20">
          <SectionTitle eyebrow="You may also like" title="Similar products" />
          <ProductRow items={similar.data.slice(0, 4)} />
        </section>
      )}
    </Page>
  );
}
