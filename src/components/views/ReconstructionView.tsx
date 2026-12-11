import React, {useState} from 'react';
import {Play} from 'lucide-react';
import type {FourierSeriesResult, ReconstructionResult} from '../../dsp/types';
import {ConvergenceChart} from '../charts/ConvergenceChart';
import {WaveformPlot} from '../charts/WaveformPlot';

interface ReconstructionViewProps {
  original: Float64Array;
  sampleRate: number;
  fourier: FourierSeriesResult;
  reconstruction: ReconstructionResult;
  selectedHarmonics: number;
  onChangeSelectedHarmonics: (n: number) => void;
  onPlayOriginal: () => void;
  onPlayReconstructed: () => void;
}

export const ReconstructionView: React.FC<ReconstructionViewProps> = ({
  original,
  sampleRate,
  fourier,
  reconstruction,
  selectedHarmonics,
  onChangeSelectedHarmonics,
  onPlayOriginal,
  onPlayReconstructed,
}) => {
  const [showResidual, setShowResidual] = useState(false);
  const maxAvail = Math.max(1, fourier.coefficients.length);
  const presets = [1, 3, 5, 10, 20].filter((n) => n < maxAvail);

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Module 6: Fourier Signal Reconstruction
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Synthesize x̂ₙ(t) = a₀/2 + Σ [aₙ cos(nω₀t) + bₙ sin(nω₀t)] and evaluate Gibbs phenomenon &amp; L2 error convergence.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onPlayOriginal}
              className="px-3 py-1.5 text-xs font-medium bg-slate-900 border border-slate-700 hover:border-cyan-500/60 text-cyan-300 rounded flex items-center gap-1.5 whitespace-nowrap"
            >
              <Play className="w-3 h-3" />
              Play Original
            </button>
            <button
              type="button"
              onClick={onPlayReconstructed}
              className="px-3 py-1.5 text-xs font-medium bg-amber-400 hover:bg-amber-300 text-slate-950 rounded flex items-center gap-1.5 whitespace-nowrap"
            >
              <Play className="w-3 h-3" />
              Play Reconstructed ({reconstruction.metrics.harmonicsUsed}H)
            </button>
          </div>
        </div>

        {/* Harmonic Selector Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">Harmonics Used:</span>
            {presets.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onChangeSelectedHarmonics(n)}
                className={`px-3 py-1 text-xs font-mono rounded border transition-colors ${
                  selectedHarmonics === n
                    ? 'bg-cyan-500 border-cyan-500 text-slate-950 font-semibold'
                    : 'bg-[#07090E] border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                {n} {n === 1 ? 'Harmonic' : 'Harmonics'}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onChangeSelectedHarmonics(maxAvail)}
              className={`px-3 py-1 text-xs font-mono rounded border transition-colors ${
                selectedHarmonics >= maxAvail
                  ? 'bg-cyan-500 border-cyan-500 text-slate-950 font-semibold'
                  : 'bg-[#07090E] border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              All ({maxAvail})
            </button>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={1}
                max={maxAvail}
                value={Math.min(selectedHarmonics, maxAvail)}
                onChange={(e) => onChangeSelectedHarmonics(Number(e.target.value))}
                className="w-36"
              />
              <span className="text-xs font-mono text-amber-400 w-10 text-right">
                N={Math.min(selectedHarmonics, maxAvail)}
              </span>
            </div>

            <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={showResidual}
                onChange={(e) => setShowResidual(e.target.checked)}
              />
              Show Residual e(t)
            </label>
          </div>
        </div>
      </div>

      {/* Reconstruction Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Harmonics Included</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-cyan-400 mt-1">
            {reconstruction.metrics.harmonicsUsed}
            <span className="text-xs text-slate-500 ml-1">/ {maxAvail}</span>
          </p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Mean Squared Error (MSE)</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-slate-100 mt-1">
            {reconstruction.metrics.mse.toExponential(3)}
          </p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Root Mean Squared Error</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-slate-100 mt-1">
            {reconstruction.metrics.rmse.toFixed(5)}
          </p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Reconstruction Error</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-amber-400 mt-1">
            {reconstruction.metrics.errorPercent.toFixed(2)} %
          </p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Goodness of Fit (R²)</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-emerald-400 mt-1">
            {reconstruction.metrics.rSquared.toFixed(4)}
          </p>
        </div>
      </div>

      <WaveformPlot
        samples={original}
        secondarySamples={reconstruction.reconstructed}
        tertiarySamples={showResidual ? reconstruction.residual : undefined}
        sampleRate={sampleRate}
        fundamentalFreq={fourier.fundamentalFreq}
        primaryLabel="Original x(t)"
        secondaryLabel={`Reconstructed (${reconstruction.metrics.harmonicsUsed}H)`}
        tertiaryLabel="Residual e(t)"
        title="Original vs. Fourier Reconstructed Signal"
        height={350}
      />

      <ConvergenceChart
        points={reconstruction.convergence}
        selectedHarmonics={reconstruction.metrics.harmonicsUsed}
      />
    </div>
  );
};
