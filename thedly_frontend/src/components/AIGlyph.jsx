const PETALS = ['#ef6b4f', '#f4a861', '#7fd6ca', '#f8b9a6'];

/**
 * thedly AI "bloom": four petals around a core. Used wherever the assistant appears.
 * `thinking` spins the bloom while the petals breathe in and out — the live "working" signal.
 */
export default function AIGlyph({ className = 'size-5', thinking, core = '#1e2334' }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 overflow-visible ${thinking ? 'bloom-spin' : ''} ${className}`} aria-hidden>
      {PETALS.map((color, i) => (
        <g key={color} transform={`rotate(${i * 90} 12 12)`}>
          <ellipse
            cx="12" cy="6.4" rx="3.7" ry="5.4" fill={color}
            className={thinking ? 'bloom-petal' : undefined}
            style={thinking ? { animationDelay: `${i * 0.18}s` } : undefined}
          />
        </g>
      ))}
      <circle cx="12" cy="12" r="2.6" fill={core} className={thinking ? 'bloom-core' : undefined} />
    </svg>
  );
}
