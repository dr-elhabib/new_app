'use client';

import { TrendingUp } from 'lucide-react';

export interface TermAveragePoint {
  term: string;
  average: number;
}

/** Small inline chart of the term averages, oldest to newest (right to left in RTL). */
function MarkTrendChart({ points }: { points: TermAveragePoint[] }) {
  const w = 240;
  const h = 60;
  const x = (i: number) => w - 20 - (i * (w - 40)) / (points.length - 1);
  const y = (v: number) => h - 10 - (Math.min(20, Math.max(0, v)) / 20) * (h - 20);
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(p.average)}`).join(' ');

  return (
    <svg
      width={w}
      height={h}
      role="img"
      aria-label={`تطور المعدل: ${points.map((p) => `${p.term} ${p.average}`).join('، ')}`}
    >
      <line
        x1={0}
        x2={w}
        y1={y(10)}
        y2={y(10)}
        stroke="currentColor"
        strokeOpacity={0.15}
        strokeDasharray="3 3"
      />
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        className="text-emerald-600"
      />
      {points.map((p, i) => (
        <g key={p.term}>
          <circle cx={x(i)} cy={y(p.average)} r={3} className="fill-emerald-600" />
          <text
            x={x(i)}
            y={h - 1}
            fontSize={9}
            textAnchor="middle"
            className="fill-current opacity-60"
          >
            {p.term}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function FollowUpMarkTrendSection({ points }: { points: TermAveragePoint[] }) {
  if (points.length < 2) return null;

  return (
    <div className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
          <TrendingUp className="size-4 text-emerald-600" />
          <span>تطور المعدل الفصلي</span>
        </h2>
        <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-bold text-emerald-700 tabular-nums">
          آخر معدل: {points[points.length - 1]!.average.toFixed(2)} / 20
        </span>
      </div>
      <MarkTrendChart points={points} />
    </div>
  );
}
