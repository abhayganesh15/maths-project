import React from 'react';
import type {FourierSeriesResult, HarmonicAnalysisResult} from '../../dsp/types';
import {HarmonicBarChart} from '../charts/HarmonicBarChart';

interface HarmonicsViewProps {
  harmonics: HarmonicAnalysisResult;
  fourier: FourierSeriesResult;
}

export const HarmonicsView: React.FC<HarmonicsViewProps> = ({harmonics, fourier}) => {
  return (
    <div className="space-y-6">
      <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
        <h2 className="text-base font-semibold text-slate-100">Module 5: Harmonic Analysis &amp; THD</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Harmonic order decomposition, signal energy distribution, and Total Harmonic Distortion (THD) relative to fundamental f₀.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Fundamental Amplitude (C₁)</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-cyan-400 mt-1">
            {harmonics.fundamentalAmplitude.toFixed(5)}
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">
            f₀ = {harmonics.fundamentalFreq.toFixed(2)} Hz
          </p>
        </div>

        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Total Harmonic Distortion (THD)</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-amber-400 mt-1">
            {harmonics.thdPercent !== null ? `${harmonics.thdPercent.toFixed(2)} %` : 'N/A'}
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">
            {harmonics.thdDb !== null ? `${harmonics.thdDb.toFixed(2)} dB` : 'Requires C₁ > 0'}
          </p>
        </div>

        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Significant Harmonics</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-slate-100 mt-1">
            {harmonics.detectedHarmonicCount}
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">
            Above 0.5% peak threshold
          </p>
        </div>

        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Captured Harmonic Energy</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-emerald-400 mt-1">
            {harmonics.totalHarmonicEnergyPercent.toFixed(2)} %
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">
            Of total AC signal power
          </p>
        </div>
      </div>

      {/* THD Reliability Advisory */}
      <div
        className={`p-3.5 rounded-md border text-xs ${
          harmonics.thdReliable
            ? 'bg-emerald-950/20 border-emerald-800/60 text-emerald-200'
            : 'bg-amber-950/20 border-amber-800/60 text-amber-200'
        }`}
      >
        <span className="font-semibold">THD Reliability Assessment: </span>
        {harmonics.thdNote}
      </div>

      <HarmonicBarChart
        coefficients={fourier.coefficients}
        title="Harmonic Amplitudes (H1 – H20)"
      />

      {/* Harmonic Table */}
      <div className="bg-[#0D121B] border border-slate-800 rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">Harmonic Component Breakdown</h3>
          <span className="text-xs font-mono text-slate-400">THD = √(Σ Cₙ²) / C₁ × 100%</span>
        </div>
        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
            <thead className="bg-[#07090E] text-slate-400 sticky top-0 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-4">Harmonic #</th>
                <th className="py-2.5 px-4">Frequency (Hz)</th>
                <th className="py-2.5 px-4">Magnitude |Cₙ|</th>
                <th className="py-2.5 px-4">Level (dB)</th>
                <th className="py-2.5 px-4">Phase (deg)</th>
                <th className="py-2.5 px-4">Energy Share</th>
                <th className="py-2.5 px-4">FFT Peak Match</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {harmonics.harmonics.map((h) => (
                <tr key={h.n} className="hover:bg-slate-800/30">
                  <td className="py-2 px-4 text-slate-200">
                    {h.n === 1 ? 'H1 (Fundamental)' : `H${h.n}`}
                  </td>
                  <td className="py-2 px-4 text-slate-300">{h.frequency.toFixed(2)}</td>
                  <td className="py-2 px-4 text-cyan-400 font-semibold">{h.amplitude.toFixed(5)}</td>
                  <td className="py-2 px-4 text-slate-300">{h.amplitudeDb.toFixed(2)}</td>
                  <td className="py-2 px-4 text-slate-300">{h.phaseDeg.toFixed(1)}°</td>
                  <td className="py-2 px-4">
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1.5 bg-slate-800 rounded overflow-hidden">
                        <div
                          className="h-full bg-cyan-400"
                          style={{width: `${Math.min(100, h.energyPercent)}%`}}
                        />
                      </div>
                      <span className="text-slate-200">{h.energyPercent.toFixed(2)}%</span>
                    </div>
                  </td>
                  <td className="py-2 px-4 text-slate-400">
                    {h.fftMatchedMagnitude !== null ? h.fftMatchedMagnitude.toFixed(5) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
