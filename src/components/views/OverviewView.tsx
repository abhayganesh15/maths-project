import React from 'react';
import {Activity, ArrowRight, Play, Sliders, Waves} from 'lucide-react';
import type {
  FFTAnalysisResult,
  FourierSeriesResult,
  HarmonicAnalysisResult,
  ReconstructionResult,
  SignalConfig,
  TimeDomainMetrics,
} from '../../dsp/types';
import {WaveformPlot} from '../charts/WaveformPlot';

interface OverviewViewProps {
  config: SignalConfig;
  samples: Float64Array;
  timeMetrics: TimeDomainMetrics;
  fourier: FourierSeriesResult;
  fft: FFTAnalysisResult;
  harmonics: HarmonicAnalysisResult;
  reconstruction: ReconstructionResult;
  onApplyPreset: (presetId: string) => void;
  onNavigate: (tab: string) => void;
  onPlayOriginal: () => void;
}

const PRESETS = [
  {id: 'sine-440', label: 'Pure Sine (440 Hz)', detail: 'Single fundamental · Zero THD'},
  {id: 'square-220', label: 'Square Wave (220 Hz)', detail: 'Odd harmonics 4A/(nπ) · Gibbs test'},
  {id: 'triangle-250', label: 'Triangle Wave (250 Hz)', detail: 'Rapid 1/n² decay · Odd harmonics'},
  {id: 'sawtooth-200', label: 'Sawtooth Wave (200 Hz)', detail: 'Full harmonic spectrum 2A/(nπ)'},
  {id: 'composite-chord', label: 'Composite (300+600+900 Hz)', detail: 'Multi-tone harmonic verification'},
  {id: 'noisy-hum', label: 'Noisy Sine + 60 Hz Hum', detail: 'SNR & non-harmonic peak isolation'},
];

export const OverviewView: React.FC<OverviewViewProps> = ({
  config,
  samples,
  timeMetrics,
  fourier,
  harmonics,
  reconstruction,
  onApplyPreset,
  onNavigate,
  onPlayOriginal,
}) => {
  const inputStatusText =
    config.source === 'microphone'
      ? 'Live Microphone Capture'
      : config.source === 'file'
        ? 'Decoded Audio File'
        : 'Internal Signal Generator';

  return (
    <div className="space-y-6">
      {/* Header summary */}
      <div className="bg-[#0D121B] border border-slate-800 rounded-md p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-xs font-mono text-cyan-400 tracking-wide mb-1.5">
              Signals &amp; Systems · Engineering Mathematics · Digital Signal Processing
            </p>
            <h1 className="text-2xl font-semibold text-slate-100 tracking-tight text-balance">
              Full-Range Fourier Series Audio Signal Analyzer
            </h1>
            <p className="text-sm text-slate-400 mt-2 leading-relaxed">
              Interactive DSP instrument computing full-range trigonometric Fourier Series coefficients
              (a₀, aₙ, bₙ) via sub-sample numerical integration alongside windowed Radix-2 FFT spectral
              decomposition, harmonic distortion metrics, and progressive waveform reconstruction.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onPlayOriginal}
              className="px-4 py-2 text-xs font-medium text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              Play Active Signal
            </button>
            <button
              type="button"
              onClick={() => onNavigate('input')}
              className="px-4 py-2 text-xs font-medium text-slate-200 bg-slate-900 border border-slate-700 hover:border-cyan-500/60 rounded transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sliders className="w-3.5 h-3.5" />
              Configure Input
            </button>
          </div>
        </div>
      </div>

      {/* Required Home Telemetry Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400 mb-1">Audio Input Status</p>
          <p className="text-sm font-semibold text-slate-100 truncate">{inputStatusText}</p>
          <p className="text-xs font-mono text-cyan-400 mt-1 truncate">{config.label}</p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400 mb-1">Sampling Frequency</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-100">
            {timeMetrics.sampleRate.toLocaleString()}
            <span className="text-xs text-slate-400 ml-1.5 font-normal">Hz</span>
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">
            {timeMetrics.sampleCount.toLocaleString()} samples · {timeMetrics.duration.toFixed(3)} s
          </p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400 mb-1">Fundamental Frequency (f₀)</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-amber-400">
            {fourier.fundamentalFreq.toFixed(2)}
            <span className="text-xs text-slate-400 ml-1.5 font-normal">Hz</span>
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">
            T₀ = {(fourier.fundamentalPeriod * 1000).toFixed(3)} ms
          </p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400 mb-1">Detected Harmonics</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-100">
            {harmonics.detectedHarmonicCount}
            <span className="text-xs text-slate-400 ml-1.5 font-normal">
              / {fourier.maxHarmonicsComputed}
            </span>
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">
            THD: {harmonics.thdPercent !== null ? `${harmonics.thdPercent.toFixed(2)}%` : 'N/A'}
          </p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400 mb-1">Signal RMS Value</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-cyan-400">
            {timeMetrics.rms.toFixed(4)}
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">
            DC (a₀/2): {fourier.dcComponent.toFixed(5)}
          </p>
        </div>
      </div>

      {/* Live Waveform & Reconstruction Preview */}
      <WaveformPlot
        samples={samples}
        secondarySamples={reconstruction.reconstructed}
        sampleRate={timeMetrics.sampleRate}
        fundamentalFreq={fourier.fundamentalFreq}
        primaryLabel="Original x(t)"
        secondaryLabel={`Fourier Reconstructed (${reconstruction.metrics.harmonicsUsed}H)`}
        title="Signal Overview: Original vs. Fourier Series Reconstruction"
        height={290}
      />

      {/* Quick Test Signal Presets + Mathematical Distinction */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#0D121B] border border-slate-800 rounded-md p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Waves className="w-4 h-4 text-cyan-400" />
              Calibration &amp; Benchmark Signal Presets
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
            >
              Run Validation Suite
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onApplyPreset(p.id)}
                className="text-left p-3 rounded bg-[#07090E] border border-slate-800 hover:border-cyan-500/60 transition-colors"
              >
                <p className="text-xs font-semibold text-slate-100">{p.label}</p>
                <p className="text-xs text-slate-400 mt-0.5">{p.detail}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#0D121B] border border-slate-800 rounded-md p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Activity className="w-4 h-4 text-amber-400" />
            Fourier Series vs. Finite-Frame DFT/FFT
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            The <span className="text-cyan-400 font-medium">Full-Range Fourier Series</span> expands a
            periodic signal over its true fundamental period T₀ = 1/f₀ into discrete harmonic basis
            functions cos(nω₀t) and sin(nω₀t) via quadrature of a₀, aₙ, and bₙ.
          </p>
          <p className="text-xs text-slate-400 leading-relaxed">
            By contrast, the <span className="text-amber-400 font-medium">DFT/FFT</span> operates on a
            finite N-sample frame with uniform frequency bins Δf = fₛ/N. Arbitrary real-world audio is
            generally non-periodic; when analyzing non-periodic audio, Fourier Series coefficients
            represent the periodic extension of the selected frame or local pitch period.
          </p>
          <div className="pt-1 flex flex-wrap gap-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('fourier-series')}
              className="text-cyan-400 hover:underline font-medium"
            >
              Inspect Fourier Coefficients →
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reconstruction')}
              className="text-amber-400 hover:underline font-medium"
            >
              Explore Harmonic Reconstruction →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
