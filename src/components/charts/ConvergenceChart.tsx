import React from 'react';
import type {ConvergencePoint} from '../../dsp/types';

interface ConvergenceChartProps {
  points: ConvergencePoint[];
  selectedHarmonics: number;
}

export const ConvergenceChart: React.FC<ConvergenceChartProps> = ({
  points,
  selectedHarmonics,
}) => {
  if (points.length === 0) return null;

  const w = 640;
  const h = 210;
  const padL = 54;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const maxErr = Math.max(5, ...points.map((p) => p.errorPercent));

  const coords = points.map((p, idx) => {
    const x = padL + (idx / Math.max(1, points.length - 1)) * pw;
    const y = padT + ph - (p.errorPercent / maxErr) * (ph * 0.9);
    return {x, y, p};
  });

  const pathD = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');

  return (
    <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-slate-100">
          Harmonic Convergence: Reconstruction Error vs Harmonic Count
        </h3>
        <span className="text-xs font-mono text-slate-400">Relative L2 Error (%)</span>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto block">
        <rect x={padL} y={padT} width={pw} height={ph} fill="#070A10" stroke="#1E293B" />

        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + (1 - t) * ph;
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={padL + pw} y2={y} stroke="#131C2B" />
              <text
                x={padL - 7}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-500 text-[10px] font-mono"
              >
                {(t * maxErr).toFixed(1)}%
              </text>
            </g>
          );
        })}

        {coords.length > 1 && (
          <path d={pathD} fill="none" stroke="#06B6D4" strokeWidth={2} />
        )}

        {coords.map(({x, y, p}) => {
          const active = p.harmonics === selectedHarmonics;
          return (
            <g key={p.harmonics}>
              <circle
                cx={x}
                cy={y}
                r={active ? 5 : 3.5}
                fill={active ? '#F59E0B' : '#06B6D4'}
                stroke="#07090E"
                strokeWidth={1.5}
              />
              <text
                x={x}
                y={y - 9}
                textAnchor="middle"
                className={`text-[10px] font-mono ${active ? 'fill-amber-300 font-semibold' : 'fill-slate-300'}`}
              >
                {p.errorPercent.toFixed(1)}%
              </text>
              <text
                x={x}
                y={padT + ph + 16}
                textAnchor="middle"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
