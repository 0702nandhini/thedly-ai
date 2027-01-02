import { ArrowRight, ArrowUpDown, Check, Search as SearchIcon, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ProductCard, { ProductRow } from '../components/ProductCard';
import Rail from '../components/Rail';
import Select from '../components/Select';
import { AIBadge, Button, CardSkeleton, Chip, Empty, Eyebrow, LoadError, Page, PageHeader, PlatformDot, Script, Sheet, cx, grid } from '../components/ui';
import { inr, PLATFORMS, toggleItem } from '../lib/format';
import { PHONE, useApi, useMediaQuery } from '../lib/hooks';
import { rememberExplore, searchPath } from '../lib/nav';

const SORTS = [
  { key: 'relevance', label: 'Best match' }, { key: 'price_asc', label: 'Price: low to high' }, { key: 'price_desc', label: 'Price: high to low' },
  { key: 'rating', label: 'Top rated' }, { key: 'savings', label: 'Biggest savings' },
];
const RATINGS = ['4.0', '4.3', '4.5'];
const FILTER_KEYS = ['brands', 'platforms', 'min_price', 'max_price', 'min_rating'];
const SHELF_SIZE = 8;

function FilterGroup({ title, children }) {
  return (
    <div className="border-b border-line py-5 first:pt-0 last:border-0 last:pb-0">
      <p className="mb-3 text-[11px] font-bold uppercase tracking-[.22em] text-muted">{title}</p>
      {children}
    </div>
  );
}

function CheckRow({ checked, onChange, children }) {
  return (
    <button type="button" onClick={onChange} aria-pressed={checked}
      className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm text-muted transition hover:bg-sand hover:text-ink pointer-coarse:py-2.5">
      <span className={cx('grid size-[18px] shrink-0 place-items-center rounded-md border transition', checked ? 'border-ink bg-ink text-white' : 'border-line-strong bg-paper')}>
        {checked && <Check className="size-3" strokeWidth={3.5} />}
      </span>
      {children}
    </button>
  );
}

function PriceRange({ min, max, onApply }) {
  const [range, setRange] = useState({ min, max });
  useEffect(() => { setRange({ min, max }); }, [min, max]);
  const apply = () => onApply(range);
  return (
    <form onSubmit={(e) => { e.preventDefault(); apply(); }} className="flex items-center gap-2">
      {['min', 'max'].map((k) => (
        <input key={k} type="number" min="0" inputMode="numeric" placeholder={k === 'min' ? 'Min ₹' : 'Max ₹'} value={range[k]}
          onChange={(e) => setRange((r) => ({ ...r, [k]: e.target.value }))} onBlur={apply} className="field px-3 py-2" />
      ))}
    </form>
  );
}

function Shelf({ title, count, to, children }) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-extrabold tracking-tight">{title}</h2>
        <Link to={to} className="flex items-center gap-1 py-2 text-xs font-bold text-coral">See all {count} <ArrowRight className="size-3.5" /></Link>
      </div>
      {children}
    </section>
  );
}

/** The whole catalog on a phone: top savings as a grid, then one row to swipe per category. */
function Shelves({ products }) {
  const deals = products.filter((p) => p.savings > 0).sort((a, b) => b.savings - a.savings);
  return (
    <div className="space-y-10">
      {deals.length > 0 && (
        <Shelf title="Biggest savings" to="/search?sort=savings">
          <div className={grid}>{deals.slice(0, 4).map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>
        </Shelf>
      )}
      {[...new Set(products.map((p) => p.category))].map((name) => {
        const items = products.filter((p) => p.category === name);
        const to = searchPath({ category: name });
        return (
          <Shelf key={name} title={name} count={items.length} to={to}>
            <ProductRow items={items.slice(0, SHELF_SIZE)}>
              {items.length > SHELF_SIZE && (
                <Link to={to} className="flex w-[44%] min-w-36 shrink-0 snap-start flex-col items-center justify-center gap-3 rounded-[22px] bg-peach text-center font-display font-bold">
                  <span className="grid size-12 place-items-center rounded-full bg-coral text-white"><ArrowRight className="size-5" /></span>
                  All {items.length}<br />{name}
                </Link>
              )}
            </ProductRow>
          </Shelf>
        );
      })}
    </div>
  );
}

export default function Search() {
  const [params, setParams] = useSearchParams();
  useEffect(() => rememberExplore(params), [params]);
  const [drawer, setDrawer] = useState(false);
  const q = params.get('q') || '';
  const [input, setInput] = useState(q);
  useEffect(() => { setInput(q); }, [q]);

  const { data: meta } = useApi('/products/meta');
  const query = new URLSearchParams(params);
  query.set('save', '1');
  const { data, loading, error, reload } = useApi(`/products/search?${query}`);

  const category = params.get('category');
  const list = (key) => (params.get(key) || '').split(',').filter(Boolean);
  const categories = meta?.categories ?? [];
  const brands = category
    ? categories.find((c) => c.name === category)?.brands ?? []
    : [...new Set(categories.flatMap((c) => c.brands))].sort();

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };
  const toggleIn = (key, value) => update({ [key]: toggleItem(list(key), value).join(',') });
  const clearFilters = () => update(Object.fromEntries(FILTER_KEYS.map((k) => [k, ''])));

  /* Removable tokens for every active filter */
  const tokens = [
    ...list('brands').map((b) => [b, () => toggleIn('brands', b)]),
    ...list('platforms').map((p) => [PLATFORMS[p]?.name ?? p, () => toggleIn('platforms', p)]),
    ...(params.get('min_price') ? [[`From ${inr(params.get('min_price'))}`, () => update({ min_price: '' })]] : []),
    ...(params.get('max_price') ? [[`Up to ${inr(params.get('max_price'))}`, () => update({ max_price: '' })]] : []),
    ...(params.get('min_rating') ? [[`${params.get('min_rating')}★ & up`, () => update({ min_rating: '' })]] : []),
  ];

  const phone = useMediaQuery(PHONE);
  const browsing = phone && !q && !category && !tokens.length && !params.get('sort');

  const filters = (
    <div>
      <FilterGroup title="Stores">
        <div className="grid grid-cols-2 lg:block">
          {Object.entries(PLATFORMS).map(([key, p]) => (
            <CheckRow key={key} checked={list('platforms').includes(key)} onChange={() => toggleIn('platforms', key)}>
              <PlatformDot platform={key} />{p.name}
            </CheckRow>
          ))}
        </div>
      </FilterGroup>
      <FilterGroup title="Price">
        <PriceRange min={params.get('min_price') || ''} max={params.get('max_price') || ''} onApply={({ min, max }) => update({ min_price: min, max_price: max })} />
      </FilterGroup>
      <FilterGroup title="Rating">
        <div className="flex flex-wrap gap-2">
          {RATINGS.map((r) => <Chip key={r} active={params.get('min_rating') === r} onClick={() => update({ min_rating: params.get('min_rating') === r ? '' : r })}>{r}★ +</Chip>)}
        </div>
      </FilterGroup>
      <FilterGroup title="Brand">
        <div className="grid grid-cols-2 lg:block lg:max-h-64 lg:overflow-y-auto lg:pr-1">
          {brands.map((b) => <CheckRow key={b} checked={list('brands').includes(b)} onChange={() => toggleIn('brands', b)}>{b}</CheckRow>)}
        </div>
      </FilterGroup>
    </div>
  );

  const results = data?.results ?? [];

  return (
    <Page>
      <PageHeader
        eyebrow={category || 'All products'}
        title={q ? <>Results for <Script className="text-[1.1em]">“{q}”</Script></> : category ? <>Explore <Script className="text-[1.15em]">{category}</Script></> : <>Explore the <Script className="text-[1.15em]">catalog</Script></>}
        actions={(
          <form onSubmit={(e) => { e.preventDefault(); update({ q: input.trim() }); }} className="card flex w-full items-center gap-2 rounded-full p-1.5 pl-4 md:max-w-md">
            <SearchIcon className="size-4 shrink-0 text-coral" />
            <input value={input} maxLength={200} onChange={(e) => setInput(e.target.value)} placeholder="Search or describe a product…" aria-label="Search" className="h-9 min-w-0 flex-1 bg-transparent text-sm" />
            {input && <button type="button" onClick={() => { setInput(''); update({ q: '' }); }} className="-m-1 cursor-pointer p-2 text-muted hover:text-ink" aria-label="Clear search"><X className="size-4" /></button>}
            <Button type="submit" size="sm">Search</Button>
          </form>
        )}
      >
        <span className="flex flex-wrap items-center gap-3 text-sm">
          {data && <span className="font-mono text-xs">{data.total} products</span>}
          {data?.ai && <AIBadge>Matched by meaning</AIBadge>}
        </span>
      </PageHeader>

      <div className="mt-6 grid grid-cols-2 items-center gap-3 sm:mt-8 sm:flex">
        <Rail bleed active={category} className="col-span-2 sm:flex-1" rowClassName="gap-2">
          <Chip active={!category} onClick={() => update({ category: '', brands: '' })}>All</Chip>
          {categories.map((c) => (
            <Chip key={c.name} active={category === c.name} onClick={() => update({ category: c.name, brands: '' })}>
              {c.name} <span className="font-mono text-[10px] opacity-60">{c.count}</span>
            </Chip>
          ))}
        </Rail>
        <Button variant="light" size="sm" className="lg:hidden" onClick={() => setDrawer(true)}>
          <SlidersHorizontal className="size-3.5 text-coral" /> Filters {tokens.length > 0 && <span className="grid size-4 place-items-center rounded-full bg-coral text-[10px] text-white">{tokens.length}</span>}
        </Button>
        <Select label="Sort results" icon={ArrowUpDown} options={SORTS} value={params.get('sort') || 'relevance'}
          onChange={(sort) => update({ sort: sort === 'relevance' ? '' : sort })} className="min-w-0 sm:w-48" />
      </div>

      {tokens.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {tokens.map(([label, remove]) => (
            <button key={label} onClick={remove} className="flex cursor-pointer items-center gap-1.5 rounded-full bg-ink py-1 pl-3 pr-2 text-xs font-medium text-white transition hover:bg-coral pointer-coarse:py-2">
              {label} <X className="size-3" />
            </button>
          ))}
          <button onClick={clearFilters} className="cursor-pointer px-2 py-1 text-xs font-semibold text-muted hover:text-ink pointer-coarse:py-2">Clear all</button>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="card hidden h-fit rounded-3xl p-5 lg:sticky lg:top-28 lg:block">
          <Eyebrow className="mb-5">Refine</Eyebrow>
          {filters}
        </aside>
        <div>
          {error ? (
            <LoadError title="Couldn’t load products" error={error} onRetry={reload} />
          ) : loading && (!data || browsing) ? (
            <div className={grid}><CardSkeleton count={8} /></div>
          ) : results.length === 0 ? (
            <Empty icon={SearchX} title="No products found" action={tokens.length > 0 && <Button variant="outline" onClick={clearFilters}>Clear filters</Button>}>
              Try different words, or describe what you need — our AI matches by meaning.
            </Empty>
          ) : browsing ? (
            <Shelves products={results} />
          ) : (
            <div className={cx(grid, loading && 'opacity-60 transition-opacity')}>
              {results.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
            </div>
          )}
        </div>
      </div>

      <Sheet open={drawer} onClose={() => setDrawer(false)} title="Filters" footer={(
        <>
          {tokens.length > 0 && <Button variant="ghost" onClick={clearFilters}>Clear all</Button>}
          <Button className="flex-1" onClick={() => setDrawer(false)}>Show {data?.total ?? 0} results</Button>
        </>
      )}>
        {filters}
      </Sheet>
    </Page>
  );
}
