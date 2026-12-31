/* Poster-style decorations: organic blobs, dot patches and "Memphis" confetti. Purely visual (aria-hidden). */
import { cx } from './ui';

const BLOBS = [
  'M43.8 -58.6C56.4 -49.6 65.8 -36.1 70.4 -20.8C75 -5.5 74.8 11.6 67.6 25.1C60.4 38.6 46.2 48.5 31.4 56.7C16.6 64.9 1.2 71.4 -15.4 70.6C-32 69.8 -49.8 61.7 -60.7 48C-71.6 34.3 -75.6 15 -73.1 -3C-70.6 -21 -61.6 -37.7 -48.6 -46.8C-35.6 -55.9 -18.6 -57.4 -1.6 -55.2C15.4 -53 31.2 -67.6 43.8 -58.6Z',
  'M52.1 -66.7C64.8 -55.9 69.9 -36.7 72.1 -18.4C74.3 -0.1 73.6 17.3 66.1 31.1C58.6 44.9 44.3 55.1 28.6 62.2C12.9 69.3 -4.2 73.3 -21.6 69.9C-39 66.5 -56.7 55.7 -65.9 40.1C-75.1 24.5 -75.8 4.1 -70.6 -13.7C-65.4 -31.5 -54.3 -46.7 -40.1 -57.2C-25.9 -67.7 -8.6 -73.5 8.9 -74.4C26.4 -75.3 39.4 -77.5 52.1 -66.7Z',
];

export function Blob({ className, variant = 0 }) {
  return (
    <svg viewBox="-80 -80 160 160" aria-hidden className={cx('pointer-events-none', className)}>
      <path d={BLOBS[variant % BLOBS.length]} fill="currentColor" />
    </svg>
  );
}

export function DotPatch({ className }) {
  return <div aria-hidden className={cx('dots pointer-events-none', className)} />;
}

export function Triangles({ className }) {
  return (
    <svg viewBox="0 0 12 44" aria-hidden className={cx('pointer-events-none w-3', className)}>
      {[0, 11, 22, 33].map((y) => <path key={y} d={`M6 ${y} 12 ${y + 8}H0Z`} fill="currentColor" />)}
    </svg>
  );
}

export function Cross({ className }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden className={cx('pointer-events-none size-3', className)}>
      <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function Ring({ className }) {
  return <span aria-hidden className={cx('pointer-events-none block size-4 rounded-full border-2 border-current', className)} />;
}

export function Squiggle({ className }) {
  return (
    <svg viewBox="0 0 60 14" aria-hidden className={cx('pointer-events-none w-14', className)}>
      <path d="M2 7c5-6 9-6 14 0s9 6 14 0 9-6 14 0 9 6 14 0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
