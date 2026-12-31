import { AnimatePresence } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';
import { useCallback, useId, useRef, useState } from 'react';
import { useDismiss } from '../lib/hooks';
import { Popover, cx } from './ui';

/**
 * Pick-one dropdown in the site's own style; use it instead of a native <select>.
 * options: [{ key, label }]. Works with touch, mouse and the usual select keys.
 */
export default function Select({ label, options, value, onChange, icon: Icon, className }) {
  const id = useId();
  const root = useRef(null);
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0); // highlighted option while open
  const selected = Math.max(0, options.findIndex((o) => o.key === value));
  const close = useCallback(() => setOpen(false), []);
  useDismiss(root, open, close);

  const show = () => { setCursor(selected); setOpen(true); };
  const pick = (index) => { onChange(options[index].key); close(); };
  const onKeyDown = (e) => {
    const last = options.length - 1;
    const moves = { ArrowDown: Math.min(cursor + 1, last), ArrowUp: Math.max(cursor - 1, 0), Home: 0, End: last };
    const choose = e.key === 'Enter' || e.key === ' ';
    if (e.key === 'Tab') close();
    if (!choose && !(e.key in moves)) return;
    e.preventDefault();
    if (!open) show();
    else if (choose) pick(cursor);
    else setCursor(moves[e.key]);
  };

  return (
    <div ref={root} className={cx('relative', className)}>
      <button
        type="button" role="combobox" aria-label={label} aria-haspopup="listbox" aria-expanded={open}
        aria-controls={id} aria-activedescendant={open ? `${id}-${cursor}` : undefined}
        onClick={() => (open ? close() : show())} onKeyDown={onKeyDown}
        className={cx('card flex h-9 w-full cursor-pointer items-center gap-2 rounded-full pl-4 pr-3 text-xs font-semibold transition hover:border-line-strong hover:bg-sand pointer-coarse:h-10', open && 'border-line-strong bg-sand')}
      >
        {Icon && <Icon className="size-3.5 shrink-0 text-coral" />}
        <span className="flex-1 truncate text-left">{options[selected].label}</span>
        <ChevronDown className={cx('size-4 shrink-0 text-muted transition', open && 'rotate-180')} />
      </button>
      <AnimatePresence>
        {open && (
          <Popover as="ul" id={id} role="listbox" aria-label={label} ref={(el) => el?.scrollIntoView({ block: 'nearest' })} className="w-60 scroll-mb-40">
            {options.map((option, i) => (
              <li
                key={option.key} id={`${id}-${i}`} role="option" aria-selected={i === selected}
                onClick={() => pick(i)} onPointerMove={() => setCursor(i)}
                className={cx('flex cursor-pointer items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-sm transition-colors pointer-coarse:py-3',
                  i === selected ? 'font-bold text-ink' : 'text-ink/75', i === cursor && 'bg-peach/60')}
              >
                {option.label}
                {i === selected && <span className="grid size-5 place-items-center rounded-full bg-coral text-white"><Check className="size-3" strokeWidth={3.5} /></span>}
              </li>
            ))}
          </Popover>
        )}
      </AnimatePresence>
    </div>
  );
}
