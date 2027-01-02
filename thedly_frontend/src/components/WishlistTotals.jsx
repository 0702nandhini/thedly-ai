import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { inr, PLATFORMS, plural } from '../lib/format';
import { totalsOf } from '../lib/totals';
import PriceBars from './PriceBars';
import { Button, PlatformDot, Sheet } from './ui';

const HEADING = 'text-[11px] font-bold uppercase tracking-[.2em] text-muted';

/** One line under the total: the store that is cheapest for everything selected. */
function Verdict({ stores, count }) {
  const [best, next] = stores;
  if (!best) return 'No single store has them all. Total with each one at its cheapest store.';
  const name = <span className="inline-flex items-center gap-1.5 font-semibold text-ink"><PlatformDot platform={best.platform} />{PLATFORMS[best.platform].name}</span>;
  if (!next) return <>{name} is the only store with {count === 1 ? 'it' : `all ${count}`}</>;
  if (next.price === best.price) return 'Same total in every store that has them';
  return <>{name} is cheapest, by {inr(next.price - best.price)}</>;
}

function Breakdown({ products, totals: { stores, partial, split } }) {
  const saving = stores.length ? stores[0].price - split : 0;
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <p className={HEADING}>Everything from one store</p>
        {stores.length > 0 && <PriceBars listings={stores} compact />}
        {partial.map(({ platform, price, count }) => (
          <p key={platform} className="flex items-center gap-2 px-3.5 text-sm text-muted">
            <PlatformDot platform={platform} />{PLATFORMS[platform].name} has only {count} of {products.length}<span className="ml-auto">{inr(price)}</span>
          </p>
        ))}
      </section>
      <section>
        <div className="flex items-end justify-between gap-3">
          <p className={HEADING}>Each at its cheapest store</p>
          <p className="font-display text-lg font-extrabold tracking-tight">{inr(split)}</p>
        </div>
        {saving > 0 && <p className="mt-0.5 text-sm font-medium text-teal">Buying this way saves {inr(saving)} more</p>}
        <ul className="mt-2 divide-y divide-line">
          {products.map((p) => (
            <li key={p.id}>
              <Link to={`/product/${p.id}`} className="flex items-center gap-3 py-2.5 text-sm transition hover:text-coral">
                <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                <span className="flex items-center gap-1.5 text-xs text-muted"><PlatformDot platform={p.lowest.platform} />{PLATFORMS[p.lowest.platform].name}</span>
                <span className="font-semibold">{inr(p.lowest.price)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <p className="text-xs text-muted">Prices are not live. Delivery charges and bank offers are not included.</p>
    </div>
  );
}

/** Stays in view above the wishlist: the total of the selected products and the store where they cost least together. */
export default function WishlistTotals({ items, selected, onSelect }) {
  const [open, setOpen] = useState(false);
  const count = selected.length;
  const totals = totalsOf(selected);
  const all = count === items.length;

  return (
    <>
      <div className="card sticky top-18 z-20 mb-5 flex flex-col gap-2.5 rounded-3xl p-3.5 sm:flex-row sm:items-center sm:gap-5 sm:px-5 lg:top-24" aria-live="polite">
        <div className="min-w-0 flex-1">
          {count ? (
            <>
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-display text-2xl font-extrabold tracking-tight">{inr(totals.stores[0]?.price ?? totals.split)}</span>
                <span className="text-xs text-muted">for {plural(count, 'product')}</span>
              </p>
              <p className="mt-0.5 text-[13px] leading-snug text-muted"><Verdict stores={totals.stores} count={count} /></p>
            </>
          ) : <p className="text-sm text-muted">Select products to see their total and the store where they cost least together.</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => onSelect(all ? [] : items.map((p) => p.id))}>{all ? 'Clear' : 'Select all'}</Button>
          {count > 0 && <Button size="sm" className="flex-1 sm:flex-none" onClick={() => setOpen(true)}>Compare stores <ArrowRight className="size-3.5" /></Button>}
        </div>
      </div>
      <Sheet open={open && count > 0} onClose={() => setOpen(false)} title={`Total for ${plural(count, 'product')}`}>
        <Breakdown products={selected} totals={totals} />
      </Sheet>
    </>
  );
}
