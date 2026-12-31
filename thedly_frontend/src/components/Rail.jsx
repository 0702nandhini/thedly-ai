import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Children, useEffect, useRef, useState } from 'react';
import { cx } from './ui';

const ARROWS = [
  { side: 'start', label: 'Scroll back', step: -0.8, Icon: ChevronLeft, className: 'left-1.5' },
  { side: 'end', label: 'Scroll for more', step: 0.8, Icon: ChevronRight, className: 'right-1.5' },
];

/**
 * Row that scrolls sideways and says so: an edge with more behind it fades out and shows an arrow.
 * `bleed` runs it to the screen edges on phones, `snap` lines cards up, and `active` (the selected
 * item's key) keeps the item marked aria-pressed or aria-current in view.
 */
export default function Rail({ children, className, rowClassName, bleed, snap, active }) {
  const row = useRef(null);
  const [more, setMore] = useState({ start: false, end: false });

  useEffect(() => {
    const el = row.current;
    const update = () => {
      const start = el.scrollLeft > 8;
      const end = el.scrollWidth - el.clientWidth - el.scrollLeft > 8;
      setMore((m) => (m.start === start && m.end === end ? m : { start, end }));
    };
    const resized = new ResizeObserver(update); // also reports once straight away
    [el, ...el.children].forEach((node) => resized.observe(node));
    el.addEventListener('scroll', update, { passive: true });
    return () => { resized.disconnect(); el.removeEventListener('scroll', update); };
  }, [children]);

  const count = Children.count(children);
  useEffect(() => {
    const el = row.current;
    const item = active !== undefined && el.querySelector('[aria-pressed="true"], [aria-current="page"]');
    if (!item) return;
    const view = el.getBoundingClientRect();
    const { left, width } = item.getBoundingClientRect();
    el.scrollBy({ left: left + width / 2 - (view.left + view.width / 2), behavior: 'smooth' });
  }, [active, count]);

  return (
    <div className={cx('relative min-w-0', bleed && '-mx-4 sm:mx-0', className)}>
      <div
        ref={row}
        style={{ '--rail-start': more.start ? undefined : '0px', '--rail-end': more.end ? undefined : '0px' }}
        className={cx(
          'no-scrollbar flex overflow-x-auto overscroll-x-contain',
          bleed && 'scroll-px-4 px-4 sm:scroll-px-0 sm:px-0', snap && 'snap-x snap-mandatory',
          (more.start || more.end) && 'rail-fade', rowClassName,
        )}
      >
        {children}
      </div>
      {ARROWS.map(({ side, label, step, Icon, className: place }) => more[side] && (
        <button key={side} type="button" tabIndex={-1} aria-label={label}
          onClick={() => row.current.scrollBy({ left: step * row.current.clientWidth, behavior: 'smooth' })}
          className={cx('absolute top-1/2 z-20 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-line bg-paper text-coral shadow-[0_8px_20px_-8px_rgba(120,60,30,.6)] transition hover:bg-ink hover:text-white', place)}>
          <Icon className={cx('size-[18px]', side === 'end' && 'animate-nudge')} strokeWidth={2.6} />
        </button>
      ))}
    </div>
  );
}
