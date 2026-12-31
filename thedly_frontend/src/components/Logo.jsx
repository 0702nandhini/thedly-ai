import { Link } from 'react-router-dom';
import { useSvgId } from '../lib/hooks';
import { cx } from './ui';

/**
 * thedly mark — a swinging price tag stamped with a "t", tied to a mint "AI" bead.
 * Kept in sync with /public/favicon.svg.
 */
export function LogoMark({ className = 'size-9', string = '#1e2334' }) {
  const id = useSvgId();
  return (
    <svg viewBox="0 0 48 48" className={cx('shrink-0', className)} aria-hidden>
      <defs>
        <mask id={id}>
          <rect width="48" height="48" fill="#fff" />
          <circle cx="24" cy="14.6" r="3" fill="#000" />
        </mask>
      </defs>
      <g transform="rotate(-18 24 24)">
        <path mask={`url(#${id})`} d="M24 5 35 14.6Q37 16.4 37 19V38Q37 43 32 43H16Q11 43 11 38V19Q11 16.4 13 14.6Z" fill="#ef6b4f" />
        <path d="M22.2 21.5V33a3.6 3.6 0 0 0 3.6 3.6h2.6M18.4 25.6h10.4" fill="none" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <path d="M21.2 15.4C25 6.5 33 4 38.6 7.4" fill="none" stroke={string} strokeWidth="2" strokeLinecap="round" />
      <circle cx="40.5" cy="8.5" r="4.6" fill="#93ddd3" stroke={string} strokeWidth="2" />
    </svg>
  );
}

/** "thed" in heavy grotesque + "ly" in coral script. */
export function Wordmark({ className = 'text-[26px]', light }) {
  return (
    <span className={cx('inline-flex items-baseline font-display font-extrabold leading-none tracking-[-0.045em]', light ? 'text-white' : 'text-ink', className)}>
      thed<span className="ml-[0.02em] font-script text-[1.12em] font-normal tracking-normal text-coral">ly</span>
    </span>
  );
}

export default function Logo({ className, light }) {
  return (
    <Link to="/" className={cx('group flex items-center gap-1.5', className)} aria-label="thedly home">
      <LogoMark className="size-9 origin-[80%_15%] transition-transform duration-500 group-hover:rotate-[10deg]" string={light ? '#fff' : undefined} />
      <Wordmark light={light} />
    </Link>
  );
}
