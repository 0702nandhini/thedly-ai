import { useSvgId } from '../lib/hooks';

const BRAND_HUES = { Apple: 215, Samsung: 228, Google: 150, OnePlus: 350, Sony: 260, Nothing: 40, boAt: 0, Noise: 190 };
const hueOf = (brand) => BRAND_HUES[brand] ?? [...brand].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

/** Stylised device illustration, tinted per brand. Stands in when a product photo can't load. */
export default function ProductVisual({ category, brand, className }) {
  const id = useSvgId();
  const h = hueOf(brand);
  const body = `url(#${id}b)`;
  const screen = `url(#${id}s)`;
  const edge = `hsl(${h} 30% 55% / .35)`;

  const shapes = {
    Smartphones: (
      <>
        <rect x="64" y="26" width="72" height="148" rx="18" fill={body} stroke={edge} />
        <rect x="69" y="31" width="62" height="138" rx="14" fill={screen} />
        <rect x="89" y="37" width="22" height="6" rx="3" fill="#000" opacity=".7" />
      </>
    ),
    Laptops: (
      <>
        <rect x="38" y="46" width="124" height="84" rx="9" fill={body} stroke={edge} />
        <rect x="44" y="52" width="112" height="72" rx="5" fill={screen} />
        <path d="M24 134h152l-12 16H36z" fill={body} stroke={edge} />
        <rect x="86" y="134" width="28" height="4" rx="2" fill="#000" opacity=".4" />
      </>
    ),
    Audio: (
      <>
        <path d="M52 112a48 48 0 0 1 96 0" fill="none" stroke={body} strokeWidth="11" strokeLinecap="round" />
        <path d="M52 112a48 48 0 0 1 96 0" fill="none" stroke={edge} strokeWidth="1" />
        <rect x="36" y="100" width="30" height="54" rx="14" fill={body} stroke={edge} />
        <rect x="134" y="100" width="30" height="54" rx="14" fill={body} stroke={edge} />
        <rect x="42" y="108" width="18" height="38" rx="9" fill={screen} />
        <rect x="140" y="108" width="18" height="38" rx="9" fill={screen} />
      </>
    ),
    Smartwatches: (
      <>
        <rect x="80" y="22" width="40" height="44" rx="10" fill={body} opacity=".85" />
        <rect x="80" y="134" width="40" height="44" rx="10" fill={body} opacity=".85" />
        <rect x="62" y="58" width="76" height="84" rx="24" fill={body} stroke={edge} />
        <rect x="69" y="65" width="62" height="70" rx="18" fill={screen} />
        <rect x="138" y="88" width="6" height="20" rx="3" fill={edge} />
      </>
    ),
  };

  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden>
      <defs>
        <radialGradient id={`${id}g`}>
          <stop offset="0" stopColor={`hsl(${h} 85% 75% / .45)`} />
          <stop offset="1" stopColor={`hsl(${h} 85% 75% / 0)`} />
        </radialGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(${h} 20% 96%)`} />
          <stop offset="1" stopColor={`hsl(${h} 18% 82%)`} />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(${h} 80% 78%)`} />
          <stop offset=".6" stopColor={`hsl(${(h + 40) % 360} 70% 62%)`} />
          <stop offset="1" stopColor={`hsl(${(h + 70) % 360} 55% 42%)`} />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="92" fill={`url(#${id}g)`} />
      {shapes[category] ?? shapes.Smartphones}
      <path d="M40 30 170 160" stroke="white" strokeOpacity=".25" strokeWidth="26" />
    </svg>
  );
}
