import { motion } from 'motion/react';
import { approxNote, inr, PLATFORMS } from '../lib/format';
import { PlatformDot, cx } from './ui';

/**
 * Store-by-store price board: each listing as a row with a bar scaled to the highest price.
 * `action(listing, best)` renders an optional control on the right (e.g. a Visit button).
 */
export default function PriceBars({ listings, action, showTitle, compact, delay = 0 }) {
  const sorted = [...listings].sort((a, b) => a.price - b.price);
  const max = sorted.at(-1).price;
  const min = sorted[0].price;

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      {sorted.map((l, i) => {
        const best = l.price === min && max > min;
        return (
          <motion.div
            key={l.platform}
            initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: delay + i * 0.1 }}
            className={cx(
              'rounded-2xl border transition',
              compact ? 'px-3.5 py-2.5' : 'p-4',
              best ? 'border-teal/30 bg-[#e3f6f2]' : 'border-line bg-paper',
            )}
          >
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">
                  <span className="flex items-center gap-2"><PlatformDot platform={l.platform} />{PLATFORMS[l.platform].name}</span>
                  {best && <span className="rounded-full bg-teal px-2 py-0.5 text-[10px] font-bold tracking-wider text-white">LOWEST</span>}
                </p>
                {showTitle && <p className="mt-0.5 line-clamp-1 text-xs text-muted" title={l.title}>{l.title}</p>}
                {l.differs && <p className="mt-0.5 text-[11px] font-semibold text-ember">{l.differs}</p>}
                {l.seen && <p className="mt-0.5 text-[11px] text-muted">{approxNote(l)}</p>}
              </div>
              <div className="shrink-0 text-right">
                <p className={cx('font-display font-extrabold tracking-tight', compact ? 'text-base' : 'text-xl')}>{inr(l.price)}</p>
                {l.price > min && <p className="font-mono text-[11px] font-medium text-ember">+{inr(l.price - min)}</p>}
              </div>
              {action?.(l, best)}
            </div>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-ink/[.06]">
              <motion.div
                initial={{ width: 0 }} animate={{ width: `${(l.price / max) * 100}%` }}
                transition={{ duration: 0.9, delay: delay + 0.2 + i * 0.1, ease: 'easeOut' }}
                className={cx('h-full rounded-full', best ? 'bg-gradient-to-r from-teal to-mint' : 'bg-blush')}
              />
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
