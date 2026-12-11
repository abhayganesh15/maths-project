import React from 'react';
import type {SignalConfig, TimeDomainMetrics} from '../../dsp/types';
import {WaveformPlot} from '../charts/WaveformPlot';

interface TimeDomainViewProps {
  config: SignalConfig;
  samples: Float64Array;
  metrics: TimeDomainMetrics;
  fundamentalFreq: number;
}

export const TimeDomainView: React.FC<TimeDomainViewProps> = ({
  config,
  samples,
  metrics,
  fundamentalFreq,
}) => {
  const stats = [
    {label: 'Signal Duration', value: `${metrics.duration.toFixed(4)} s`, sub: `${(metrics.duration * 1000).toFixed(2)} ms`},
    {label: 'Sampling Frequency (fₛ)', value: `${metrics.sampleRate.toLocaleString()} Hz`, sub: `Δt = ${((1 / Math.max(1, metrics.sampleRate)) * 1e6).toFixed(2)} µs`},
    {label: 'Number of Samples (N)', value: metrics.sampleCount.toLocaleString(), sub: 'Discrete PCM points'},
    {label: 'Maximum Amplitude', value: metrics.maxAmplitude.toFixed(5), sub: 'Positive peak'},
    {label: 'Minimum Amplitude', value: metrics.minAmplitude.toFixed(5), sub: 'Negative trough'},
    {label: 'RMS Value', value: metrics.rms.toFixed(5), sub: 'Root Mean Square'},
    {label: 'Mean Value (DC)', value: metrics.mean.toFixed(5), sub: 'Time-average offset'},
    {label: 'Peak-to-Peak / Crest', value: `${metrics.peakToPeak.toFixed(4)}`, sub: `Crest factor: ${metrics.crestFactor.toFixed(3)}`},
  ];

  return (
    <div className="space-y-6">
      <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
        <h2 className="text-base font-semibold text-slate-100">Module 2: Time-Domain Analysis</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Interactive oscilloscope inspection for <span className="text-cyan-400 font-medium">{config.label}</span>. Scroll to zoom, drag to pan, and hover for exact sample coordinates.
        </p>
      </div>

      {metrics.isSilent && (
        <div className="p-3 bg-amber-950/30 border border-amber-700/60 rounded text-xs text-amber-300">
          Warning: The active signal has near-zero amplitude (RMS &lt; 10⁻⁷). Time-domain metrics and spectral ratios reflect a silent frame.
        </div>
      )}

      <WaveformPlot
        samples={samples}
        sampleRate={metrics.sampleRate}
        fundamentalFreq={fundamentalFreq}
        title="Amplitude vs. Time Waveform"
        height={380}
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
            <p className="text-xs text-slate-400">{s.label}</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-slate-100 mt-1">{s.value}</p>
            <p className="text-xs font-mono text-slate-500 mt-1">{s.sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
