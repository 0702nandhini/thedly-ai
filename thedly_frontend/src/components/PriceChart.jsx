import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { inr, PLATFORMS, shortDate } from '../lib/format';
import { PlatformDot } from './ui';

const TICK = { fill: '#6c7184', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' };

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="card rounded-2xl px-4 py-3 text-sm">
      <p className="mb-2 font-mono text-[11px] text-muted">{shortDate(label)}</p>
      {[...payload].sort((a, b) => a.value - b.value).map((p) => (
        <p key={p.dataKey} className="flex items-center justify-between gap-6 py-0.5">
          <span className="flex items-center gap-2"><PlatformDot platform={p.dataKey} />{PLATFORMS[p.dataKey].name}</span>
          <span className="font-bold">{inr(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

export default function PriceChart({ series, platforms }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={series} margin={{ top: 10, right: 24, left: 0, bottom: 0 }}>
        <defs>
          {platforms.map((p) => (
            <linearGradient key={p} id={`fill-${p}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={PLATFORMS[p].color} stopOpacity={0.22} />
              <stop offset="1" stopColor={PLATFORMS[p].color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke="#f1e0d5" strokeDasharray="3 6" vertical={false} />
        <XAxis dataKey="date" tickFormatter={shortDate} tick={TICK} axisLine={false} tickLine={false} minTickGap={40} />
        <YAxis
          domain={[(min) => Math.floor(min * 0.97), (max) => Math.ceil(max * 1.03)]}
          tickFormatter={(v) => `₹${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k`}
          tick={TICK} axisLine={false} tickLine={false} width={52}
        />
        <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#1e2334', strokeOpacity: 0.25, strokeDasharray: '4 4' }} />
        {platforms.map((p) => (
          <Area key={p} type="monotone" dataKey={p} stroke={PLATFORMS[p].color} strokeWidth={2.4} fill={`url(#fill-${p})`} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}
