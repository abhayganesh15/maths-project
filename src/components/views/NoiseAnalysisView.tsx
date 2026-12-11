import React from 'react';
import type {
  FFTAnalysisResult,
  HarmonicAnalysisResult,
  NoiseAnalysisResult,
  SignalConfig,
} from '../../dsp/types';
import {SpectrumPlot} from '../charts/SpectrumPlot';
import {WaveformPlot} from '../charts/WaveformPlot';

interface NoiseAnalysisViewProps {
  config: SignalConfig;
  cleanSamples: Float64Array;
  activeSamples: Float64Array;
  sampleRate: number;
  fft: FFTAnalysisResult;
  harmonics: HarmonicAnalysisResult;
  noise: NoiseAnalysisResult;
  onUpdateConfig: (updater: (prev: SignalConfig) => SignalConfig) => void;
}

export const NoiseAnalysisView: React.FC<NoiseAnalysisViewProps> = ({
  config,
  cleanSamples,
  activeSamples,
  sampleRate,
  fft,
  harmonics,
  noise,
  onUpdateConfig,
}) => {
  return (
    <div className="space-y-6">
      <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
        <h2 className="text-base font-semibold text-slate-100">
          Module 7: Noise &amp; Distortion Analysis
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Inject calibrated Additive White Gaussian Noise (AWGN) or tonal interference to inspect SNR degradation, noise floor rise, and non-harmonic peak isolation.
        </p>
      </div>

      {/* Noise & Interference Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Broadband Gaussian Noise (AWGN)</h3>
              <p className="text-xs text-slate-400">Simulates thermal/ambient channel noise at target SNR</p>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={config.noiseEnabled}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({...prev, noiseEnabled: e.target.checked}))
                }
              />
              Enable Noise
            </label>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400">Injected Target SNR</span>
              <span className="font-mono text-cyan-400">{config.noiseSnrDb} dB</span>
            </div>
            <input
              type="range"
              min={0}
              max={45}
              step={1}
              disabled={!config.noiseEnabled}
              value={config.noiseSnrDb}
              onChange={(e) =>
                onUpdateConfig((prev) => ({...prev, noiseSnrDb: Number(e.target.value)}))
              }
              className="w-full disabled:opacity-40"
            />
          </div>
        </div>

        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Narrowband Tonal Interference</h3>
              <p className="text-xs text-slate-400">Simulates 50/60 Hz mains hum or spurious carrier tone</p>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={config.interferenceEnabled}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({...prev, interferenceEnabled: e.target.checked}))
                }
              />
              Enable Tone
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Interference Freq (Hz)</label>
              <input
                type="number"
                min={10}
                max={8000}
                step={10}
                disabled={!config.interferenceEnabled}
                value={config.interferenceFreq}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    interferenceFreq: Math.max(10, Number(e.target.value) || 60),
                  }))
                }
                className="w-full px-3 py-1.5 text-xs font-mono bg-[#07090E] border border-slate-700 rounded text-slate-100 disabled:opacity-40"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Interference Amplitude</label>
              <input
                type="number"
                min={0.01}
                max={1.5}
                step={0.05}
                disabled={!config.interferenceEnabled}
                value={config.interferenceAmp}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    interferenceAmp: Math.max(0, Number(e.target.value) || 0.2),
                  }))
                }
                className="w-full px-3 py-1.5 text-xs font-mono bg-[#07090E] border border-slate-700 rounded text-slate-100 disabled:opacity-40"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Noise Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Estimated SNR</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-cyan-400 mt-1">
            {noise.estimatedSnrDb !== null ? `${noise.estimatedSnrDb.toFixed(2)} dB` : 'N/A'}
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">Harmonic vs residual power</p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">SINAD</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-amber-400 mt-1">
            {noise.sinadDb !== null ? `${noise.sinadDb.toFixed(2)} dB` : 'N/A'}
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">Signal to noise + distortion</p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Median Spectral Floor</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-slate-100 mt-1">
            {noise.noiseFloorDb.toFixed(1)} dB
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">Noise RMS: {noise.noiseRmsEstimate.toFixed(5)}</p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Measured THD</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-slate-100 mt-1">
            {harmonics.thdPercent !== null ? `${harmonics.thdPercent.toFixed(2)} %` : 'N/A'}
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">
            {noise.nonHarmonicPeaks.length} non-harmonic peak(s)
          </p>
        </div>
      </div>

      <div className="p-3.5 bg-[#0D121B] border border-slate-800 rounded text-xs text-slate-300">
        <span className="font-semibold text-cyan-400">Assessment: </span>
        {noise.summary}
      </div>

      {/* Clean vs Noisy Overlay */}
      <WaveformPlot
        samples={activeSamples}
        secondarySamples={config.source === 'generator' && (config.noiseEnabled || config.interferenceEnabled) ? cleanSamples : undefined}
        sampleRate={sampleRate}
        fundamentalFreq={fft.fundamentalFreq}
        primaryLabel="Analyzed Signal (With Noise)"
        secondaryLabel="Clean Reference"
        title="Clean vs. Noisy Time-Domain Comparison"
        height={290}
      />

      <SpectrumPlot fft={fft} freqScale="linear" magScale="db" showHarmonicMarkers={true} height={290} />

      {/* Non-Harmonic Peaks Table */}
      <div className="bg-[#0D121B] border border-slate-800 rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800">
          <h3 className="text-sm font-semibold text-slate-100">
            Identified Non-Harmonic &amp; Noise Frequencies
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
            <thead className="bg-[#07090E] text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-4">Frequency (Hz)</th>
                <th className="py-2.5 px-4">Magnitude</th>
                <th className="py-2.5 px-4">Level (dB)</th>
                <th className="py-2.5 px-4">Classification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {noise.nonHarmonicPeaks.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-5 text-center text-slate-500">
                    No significant non-harmonic interfering tones detected above threshold.
                  </td>
                </tr>
              ) : (
                noise.nonHarmonicPeaks.map((p, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/30">
                    <td className="py-2 px-4 text-rose-400">{p.frequency.toFixed(2)} Hz</td>
                    <td className="py-2 px-4 text-slate-200">{p.magnitude.toFixed(5)}</td>
                    <td className="py-2 px-4 text-slate-300">{p.magnitudeDb.toFixed(2)} dB</td>
                    <td className="py-2 px-4 text-slate-400">Spurious / Non-harmonic interference</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
