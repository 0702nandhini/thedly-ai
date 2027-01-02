import { motion } from 'motion/react';
import { Check, Heart, Plus, Scale } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { categoryOf, inr, PLATFORMS, sameVersion } from '../lib/format';
import ProductImage from './ProductImage';
import Rail from './Rail';
import { Stars, cx } from './ui';

function IconToggle({ active, onClick, label, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cx(
        'grid size-8 cursor-pointer place-items-center rounded-full shadow-[0_6px_16px_-8px_rgba(120,60,30,.5)] transition @card:size-9',
        active ? 'bg-coral text-white' : 'bg-paper text-ink hover:bg-ink hover:text-white',
      )}
    >
      {children}
    </button>
  );
}

/** Overlapping store initials, e.g. for "3 stores compared". */
function StoreStack({ listings, className }) {
  return (
    <div className={cx('flex -space-x-1.5', className)}>
      {listings.map((l) => (
        <span key={l.platform} title={PLATFORMS[l.platform].name}
          className="grid size-6 place-items-center rounded-full border-2 border-paper text-[9px] font-bold text-white"
          style={{ background: PLATFORMS[l.platform].color }}>
          {PLATFORMS[l.platform].name[0]}
        </span>
      ))}
    </div>
  );
}

/**
 * Sized by its own width, not the screen's: compact when two share a phone row, roomier from `@card` up.
 * `selection` ({ active, toggle }) adds a select button.
 */
export default function ProductCard({ product, index = 0, selection }) {
  const { wishlist, toggleWishlist, compare, toggleCompare } = useApp();
  const { lowest, listings } = product;
  const saved = wishlist.has(product.id);
  const comparing = compare.some((p) => p.id === product.id);
  const same = sameVersion(listings);
  const highest = Math.max(...same.map((l) => l.price));
  const tied = same.length > 1 && highest === lowest.price;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: Math.min(index, 8) * 0.04 }}
      className="@container h-full"
    >
      <div className={cx(
        'card group relative flex h-full flex-col rounded-[22px] p-1.5 transition duration-300 hover:-translate-y-1 hover:shadow-lift @card:rounded-[28px] @card:p-2',
        selection?.active && 'outline-2 outline-coral',
      )}>
        <Link to={`/product/${product.id}`} className="absolute inset-0 z-0 rounded-[inherit]" aria-label={product.name} />

        <div className="relative">
          <ProductImage product={product} tone={categoryOf(product.category).tone} className="aspect-[6/5] rounded-[17px] @card:aspect-[4/3] @card:rounded-[22px]" imgClassName="transition-transform duration-500 group-hover:scale-[1.07] group-hover:-rotate-2" />
          {product.savings > 0 && (
            <span className="absolute bottom-1.5 left-1.5 rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-white @card:bottom-auto @card:left-3 @card:top-3 @card:px-2.5 @card:py-1">
              Save {inr(product.savings)}
            </span>
          )}
          <div className={cx(
            'absolute right-1.5 top-1.5 z-10 flex flex-col gap-1.5 transition @card:right-3 @card:top-3 @card:gap-2',
            !saved && !comparing && 'lg:pointer-fine:not-group-hover:not-focus-within:translate-x-1 lg:pointer-fine:not-group-hover:not-focus-within:opacity-0',
          )}>
            <IconToggle active={saved} onClick={() => toggleWishlist(product)} label={saved ? 'Remove from wishlist' : 'Save to wishlist'}>
              <Heart className={cx('size-4', saved && 'fill-current')} />
            </IconToggle>
            <IconToggle active={comparing} onClick={() => toggleCompare(product)} label={comparing ? 'Remove from compare' : 'Add to compare'}>
              <Scale className="size-4" />
            </IconToggle>
          </div>
        </div>

        <div className="pointer-events-none flex flex-1 flex-col p-2 @card:p-3 @card:pt-4">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[11px] font-bold uppercase tracking-[.12em] text-muted @card:tracking-[.2em]">{product.brand}</p>
            <Stars rating={product.rating} className="text-xs" />
          </div>
          <h3 className="mt-1 line-clamp-2 font-display text-sm font-bold leading-snug tracking-tight @card:mt-1.5 @card:text-[17px]">{product.name}</h3>
          {product.variant && <p className="mt-0.5 line-clamp-1 text-[11px] text-muted @card:text-xs">{product.variant}</p>}

          <div className="mt-auto grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 pt-3 @card:pt-5">
            <p className="font-display text-lg font-extrabold leading-none tracking-tight @card:text-2xl @card:leading-none">{inr(lowest.price)}</p>
            <StoreStack listings={listings} className="@max-[9.5rem]:hidden @card:row-span-2 @card:self-end" />
            <p className="col-span-2 mt-1 truncate text-[11px] text-muted @card:col-span-1 @card:mt-1.5 @card:text-xs">
              {highest > lowest.price ? <span className="line-through decoration-coral">{inr(highest)}</span> : tied ? 'Same' : 'Best price'}
              {' '}{tied ? 'in' : 'on'} <span className="font-semibold text-ink/80">{tied ? `${same.length} stores` : PLATFORMS[lowest.platform].name}</span>
            </p>
          </div>
        </div>

        {selection && (
          <button type="button" onClick={selection.toggle} aria-pressed={selection.active} aria-label={`Select ${product.name}`}
            className={cx(
              'relative z-10 flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-bold transition',
              selection.active ? 'bg-coral text-white hover:bg-ember' : 'bg-sand text-ink hover:bg-peach',
            )}>
            {selection.active ? <><Check className="size-3.5" strokeWidth={3} /> Selected</> : <><Plus className="size-3.5" /> Select</>}
          </button>
        )}
      </div>
    </motion.div>
  );
}

/** Product cards in a row you swipe on phones; from `sm` up a grid, or still a row with `always`. */
export function ProductRow({ items, always, children }) {
  return (
    <Rail bleed snap className="-mb-5" rowClassName={cx('gap-3 pb-5 pt-1 sm:gap-5', !always && 'sm:grid sm:grid-cols-2 sm:overflow-visible md:grid-cols-3 xl:grid-cols-4')}>
      {items.map((p, i) => (
        <div key={p.id} className={cx('w-[44%] min-w-36 shrink-0 snap-start', always ? 'sm:w-64' : 'sm:w-auto')}><ProductCard product={p} index={i} /></div>
      ))}
      {children}
    </Rail>
  );
}

/** Small one-line product card: photo, name, price and a short `note`. */
export function MiniProduct({ product: p, note, ...props }) {
  return (
    <Link to={`/product/${p.id}`} className="card group flex w-64 shrink-0 items-center gap-3 rounded-2xl p-2 text-ink transition hover:-translate-y-0.5 hover:shadow-lift" {...props}>
      <ProductImage product={p} width={140} tone={categoryOf(p.category).tone} className="size-14 rounded-xl" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold group-hover:text-coral">{p.name}</span>
        <span className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-xs text-muted">
          <span className="font-display text-sm font-extrabold text-ink">{inr(p.lowest?.price)}</span>{note}
        </span>
      </span>
    </Link>
  );
}
