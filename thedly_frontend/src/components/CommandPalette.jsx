import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CornerDownLeft, Search, TrendingUp, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { categoryOf, inr, TRENDING } from '../lib/format';
import { useApi, useDebounced, useScrollLock } from '../lib/hooks';
import { searchPath, useNavLinks } from '../lib/nav';
import AIGlyph from './AIGlyph';
import ProductImage from './ProductImage';
import { Spinner } from './ui';

const ROW = 'flex w-full cursor-pointer items-center gap-3 rounded-2xl p-2.5 text-left transition hover:bg-sand';

function Group({ title, children }) {
  return (
    <div className="p-2">
      <p className="px-2.5 pb-1.5 pt-1 text-[11px] font-bold uppercase tracking-[.22em] text-muted">{title}</p>
      {children}
    </div>
  );
}

export default function CommandPalette() {
  const { paletteOpen: open, setPaletteOpen: setOpen } = useApp();
  const navigate = useNavigate();
  const links = useNavLinks();
  const [q, setQ] = useState('');
  const term = useDebounced(q.trim(), 300);
  const { data, loading } = useApi(open && term.length > 1 ? `/products/search?q=${encodeURIComponent(term)}` : null);
  const results = term.length > 1 ? data?.results ?? [] : [];
  useScrollLock(open);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  useEffect(() => { if (!open) setQ(''); }, [open]);

  const go = (path) => { setOpen(false); navigate(path); };
  const submit = (e) => { e?.preventDefault(); if (q.trim()) go(searchPath({ q: q.trim() })); };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-start justify-center bg-ink/30 px-3 pt-3 backdrop-blur-sm sm:pt-[10vh]"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
        >
          <motion.div
            role="dialog" aria-modal="true" aria-label="Search"
            initial={{ opacity: 0, y: -16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -16, scale: 0.97 }}
            transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85dvh] w-full max-w-xl flex-col overflow-hidden rounded-[28px] bg-paper shadow-[0_40px_80px_-30px_rgba(30,35,52,.45)]"
          >
            <form onSubmit={submit} className="flex items-center gap-3 border-b border-line pl-5 pr-3">
              <Search className="size-5 shrink-0 text-coral" />
              <input
                autoFocus
                value={q}
                maxLength={200}
                onChange={(e) => setQ(e.target.value)}
                enterKeyHint="search"
                aria-label="Search products"
                placeholder="Search or describe a product…"
                className="h-16 min-w-0 flex-1 text-ellipsis bg-transparent text-base placeholder:text-muted"
              />
              {loading && <Spinner className="size-5" />}
              <button type="button" onClick={() => setOpen(false)} aria-label="Close search" className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition hover:bg-sand hover:text-ink">
                <kbd className="rounded-md bg-sand px-1.5 py-0.5 font-mono text-[10px] pointer-coarse:hidden">ESC</kbd>
                <X className="hidden size-5 pointer-coarse:block" />
              </button>
            </form>

            <div className="min-h-0 overflow-y-auto overscroll-contain sm:max-h-[60vh]">
              {q.trim() && (
                <Group title="Actions">
                  <button onClick={submit} className={ROW}>
                    <span className="grid size-9 place-items-center rounded-xl bg-peach"><Search className="size-4 text-coral" /></span>
                    <span className="flex-1 truncate text-sm">Search for “{q.trim()}”</span>
                    <CornerDownLeft className="size-4 text-muted" />
                  </button>
                  <button onClick={() => go(`/assistant?q=${encodeURIComponent(q.trim())}`)} className={ROW}>
                    <span className="grid size-9 place-items-center rounded-xl bg-ink"><AIGlyph className="size-5" core="#fff" /></span>
                    <span className="flex-1 truncate text-sm">Ask thedly AI about “{q.trim()}”</span>
                  </button>
                </Group>
              )}

              {results.length > 0 && (
                <Group title="Products">
                  {results.slice(0, 5).map((p) => (
                    <button key={p.id} onClick={() => go(`/product/${p.id}`)} className={ROW}>
                      <ProductImage product={p} width={120} tone={categoryOf(p.category).tone} className="size-11 rounded-xl" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{p.name}</span>
                        <span className="text-xs text-muted">{p.category}</span>
                      </span>
                      <span className="font-display text-sm font-extrabold">{inr(p.lowest?.price)}</span>
                    </button>
                  ))}
                  {data.total > 5 && (
                    <button onClick={submit} className="flex w-full cursor-pointer items-center justify-between rounded-2xl px-2.5 py-2.5 text-sm font-semibold text-coral hover:bg-sand">
                      See all {data.total} results <ArrowRight className="size-4" />
                    </button>
                  )}
                </Group>
              )}

              {!q.trim() && (
                <>
                  <Group title="Go to">
                    <div className="grid grid-cols-2 gap-1">
                      {links.map(({ to, label, icon: Icon, hint }) => (
                        <button key={to} onClick={() => go(to)} className={ROW}>
                          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sand"><Icon className="size-4 text-ink" /></span>
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold">{label}</span>
                            <span className="hidden truncate text-xs text-muted sm:block">{hint}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </Group>
                  <Group title="Trending searches">
                    <div className="flex flex-wrap gap-2 px-2.5 pb-2">
                      {TRENDING.map((t) => (
                        <button key={t} onClick={() => go(searchPath({ q: t }))} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm text-ink/75 transition hover:border-ink hover:text-ink">
                          <TrendingUp className="size-3.5 text-teal" /> {t}
                        </button>
                      ))}
                    </div>
                  </Group>
                </>
              )}

              {term.length > 1 && !loading && results.length === 0 && (
                <p className="px-5 pb-5 text-sm text-muted">No direct matches — try the AI options above.</p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
