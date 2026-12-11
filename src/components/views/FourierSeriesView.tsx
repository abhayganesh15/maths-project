import React from 'react';
import type {FourierSeriesResult} from '../../dsp/types';
import {HarmonicBarChart} from '../charts/HarmonicBarChart';

interface FourierSeriesViewProps {
  fourier: FourierSeriesResult;
  detectedF0: number;
  maxHarmonicsRequested: number;
  onChangeMaxHarmonics: (n: number) => void;
  periodMode: 'auto' | 'manual' | 'frame';
  manualF0: number;
  onChangePeriodMode: (mode: 'auto' | 'manual' | 'frame') => void;
  onChangeManualF0: (f0: number) => void;
}

export const FourierSeriesView: React.FC<FourierSeriesViewProps> = ({
  fourier,
  detectedF0,
  maxHarmonicsRequested,
  onChangeMaxHarmonics,
  periodMode,
  manualF0,
  onChangePeriodMode,
  onChangeManualF0,
}) => {
  return (
    <div className="space-y-6">
      {/* Mathematical Header */}
      <div className="bg-[#0D121B] border border-slate-800 rounded-md p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Module 3: Full-Range Fourier Series Analysis
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Direct numerical quadrature of trigonometric Fourier coefficients a₀, aₙ, and bₙ over exact fundamental period boundaries.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#07090E] border border-slate-800 rounded">
              {(['auto', 'manual', 'frame'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangePeriodMode(mode)}
                  className={`px-2.5 py-1 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap ${
                    periodMode === mode ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {mode === 'auto' ? 'Auto f₀' : mode === 'manual' ? 'Manual f₀' : 'Frame Period'}
                </button>
              ))}
            </div>

            {periodMode === 'manual' && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-400">f₀ (Hz):</span>
                <input
                  type="number"
                  min={10}
                  max={8000}
                  step={1}
                  value={manualF0}
                  onChange={(e) => onChangeManualF0(Math.max(10, Number(e.target.value) || 100))}
                  className="w-24 px-2 py-1 text-xs font-mono bg-[#07090E] border border-slate-700 rounded text-slate-100"
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Harmonics N:</span>
              <input
                type="number"
                min={1}
                max={100}
                value={maxHarmonicsRequested}
                onChange={(e) =>
                  onChangeMaxHarmonics(Math.max(1, Math.min(100, Number(e.target.value) || 10)))
                }
                className="w-16 px-2 py-1 text-xs font-mono bg-[#07090E] border border-slate-700 rounded text-slate-100"
              />
            </div>
          </div>
        </div>

        {/* Equations */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 bg-[#07090E] border border-slate-800 rounded p-4 font-mono text-xs text-slate-200">
          <div className="space-y-1.5">
            <p className="text-cyan-400 font-semibold">Fourier Series Expansion:</p>
            <p>x(t) = a₀/2 + Σ [ aₙ cos(nω₀t) + bₙ sin(nω₀t) ],   ω₀ = 2πf₀ = 2π/T₀</p>
            <p className="text-slate-400">Polar Form: Cₙ = √(aₙ² + bₙ²),   φₙ = atan2(−bₙ, aₙ)</p>
          </div>
          <div className="space-y-1.5">
            <p className="text-amber-400 font-semibold">Numerical Trapezoidal Quadrature:</p>
            <p>a₀ = (2/T) ∫ x(t) dt  |  aₙ = (2/T) ∫ x(t) cos(nω₀t) dt</p>
            <p>bₙ = (2/T) ∫ x(t) sin(nω₀t) dt   (with sub-sample boundary interpolation)</p>
          </div>
        </div>

        {/* Assumptions & Notes */}
        <div className="text-xs text-slate-300 space-y-1">
          {fourier.notes.map((note, idx) => (
            <p key={idx} className="leading-relaxed">
              • {note}
            </p>
          ))}
          {fourier.isPeriodicExtension && (
            <p className="text-amber-300">
              • Note: Real-world audio signals are generally aperiodic; computing a Fourier Series on a finite frame defines the periodic extension x̃(t) with period T = {fourier.integrationDuration.toFixed(4)} s.
            </p>
          )}
        </div>
      </div>

      {/* DC and Integration Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">DC Component (a₀/2)</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-cyan-400 mt-1">
            {fourier.dcComponent.toFixed(6)}
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">a₀ = {fourier.a0.toFixed(6)}</p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Analysis Fundamental (f₀)</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-amber-400 mt-1">
            {fourier.fundamentalFreq.toFixed(2)} Hz
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">Detected: {detectedF0.toFixed(2)} Hz</p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Integration Span</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-slate-100 mt-1">
            {fourier.periodsIntegrated} cycles
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">
            T_int = {(fourier.integrationDuration * 1000).toFixed(2)} ms
          </p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Computed Harmonics</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-slate-100 mt-1">
            {fourier.maxHarmonicsComputed}
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">Nyquist-bounded</p>
        </div>
      </div>

      <HarmonicBarChart
        coefficients={fourier.coefficients}
        title="Fourier Series Harmonic Magnitudes |Cₙ| = √(aₙ² + bₙ²)"
      />

      {/* Coefficients Table */}
      <div className="bg-[#0D121B] border border-slate-800 rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">Fourier Series Coefficients Table</h3>
          <span className="text-xs font-mono text-slate-400">
            Showing {fourier.coefficients.length} harmonic terms
          </span>
        </div>
        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
            <thead className="bg-[#07090E] text-slate-400 sticky top-0 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-4">n</th>
                <th className="py-2.5 px-4">Freq (Hz)</th>
                <th className="py-2.5 px-4">aₙ (cos)</th>
                <th className="py-2.5 px-4">bₙ (sin)</th>
                <th className="py-2.5 px-4">|Cₙ| Amp</th>
                <th className="py-2.5 px-4">Phase φₙ (deg)</th>
                <th className="py-2.5 px-4">Energy (%)</th>
                {fourier.coefficients[0]?.analyticalAmplitude !== undefined && (
                  <th className="py-2.5 px-4 text-amber-400">Analytical |Cₙ|</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {fourier.coefficients.map((c) => (
                <tr key={c.n} className="hover:bg-slate-800/30">
                  <td className="py-2 px-4 text-slate-300">{c.n}</td>
                  <td className="py-2 px-4 text-slate-200">{c.frequency.toFixed(2)}</td>
                  <td className="py-2 px-4 text-slate-300">{c.an.toFixed(5)}</td>
                  <td className="py-2 px-4 text-slate-300">{c.bn.toFixed(5)}</td>
                  <td className="py-2 px-4 text-cyan-400 font-semibold">{c.amplitude.toFixed(5)}</td>
                  <td className="py-2 px-4 text-slate-300">{c.phaseDeg.toFixed(1)}°</td>
                  <td className="py-2 px-4 text-slate-300">{c.energyPercent.toFixed(2)}%</td>
                  {fourier.coefficients[0]?.analyticalAmplitude !== undefined && (
                    <td className="py-2 px-4 text-amber-400">
                      {c.analyticalAmplitude !== undefined ? c.analyticalAmplitude.toFixed(5) : '—'}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
