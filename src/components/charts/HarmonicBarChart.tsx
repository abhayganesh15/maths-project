import React, {useState} from 'react';
import type {FourierCoefficient} from '../../dsp/types';

interface HarmonicBarChartProps {
  coefficients: FourierCoefficient[];
  showAnalytical?: boolean;
  title?: string;
}

export const HarmonicBarChart: React.FC<HarmonicBarChartProps> = ({
  coefficients,
  showAnalytical = true,
  title = 'Harmonic Magnitude Distribution',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const display = coefficients.slice(0, 20);
  const maxAmp = Math.max(
    0.05,
    ...display.map((c) => Math.max(c.amplitude, c.analyticalAmplitude ?? 0)),
  );

  const w = 720;
  const h = 250;
  const padL = 50;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const step = pw / Math.max(1, display.length);
  const barW = Math.max(6, Math.min(28, step * 0.56));

  return (
    <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
        <div className="flex items-center gap-4 text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-cyan-500 inline-block rounded-xs" />
            Numerical |Cₙ|
          </span>
          {showAnalytical && display.some((d) => d.analyticalAmplitude !== undefined) && (
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-amber-400 inline-block" />
              Analytical Reference
            </span>
          )}
        </div>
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
                {(t * maxAmp).toFixed(2)}
              </text>
            </g>
          );
        })}

        {display.map((c, idx) => {
          const cx = padL + idx * step + step / 2;
          const barH = (c.amplitude / maxAmp) * (ph * 0.92);
          const y = padT + ph - barH;
          const isHovered = hoveredIdx === idx;
          const anaH =
            c.analyticalAmplitude !== undefined
              ? (c.analyticalAmplitude / maxAmp) * (ph * 0.92)
              : null;

          return (
            <g
              key={c.n}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={cx - barW / 2}
                y={y}
                width={barW}
                height={Math.max(1, barH)}
                fill={isHovered ? '#22D3EE' : '#06B6D4'}
                opacity={isHovered ? 1 : 0.85}
                rx={1}
              />
              {showAnalytical && anaH !== null && (
                <line
                  x1={cx - barW / 2 - 2}
                  x2={cx + barW / 2 + 2}
                  y1={padT + ph - anaH}
                  y2={padT + ph - anaH}
                  stroke="#F59E0B"
                  strokeWidth={2}
                />
              )}
              <text
                x={cx}
                y={padT + ph + 15}
                textAnchor="middle"
                className="fill-slate-400 text-[10px] font-mono"
              >
                H{c.n}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && display[hoveredIdx] && (
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono text-slate-300 bg-[#07090E] border border-slate-800 px-3 py-1.5 rounded">
          <span>Harmonic n = {display[hoveredIdx].n}</span>
          <span>f = {display[hoveredIdx].frequency.toFixed(2)} Hz</span>
          <span className="text-cyan-400">|Cₙ| = {display[hoveredIdx].amplitude.toFixed(5)}</span>
          <span>Phase = {display[hoveredIdx].phaseDeg.toFixed(1)}°</span>
          <span>Energy = {display[hoveredIdx].energyPercent.toFixed(2)}%</span>
        </div>
      )}
    </div>
  );
};
