import React, {useState} from 'react';
import type {FFTAnalysisResult, WindowType} from '../../dsp/types';
import {SpectrumPlot} from '../charts/SpectrumPlot';

interface SpectrumViewProps {
  fft: FFTAnalysisResult;
  windowType: WindowType;
  fftSizeSetting: number | 'auto';
  onChangeWindow: (w: WindowType) => void;
  onChangeFftSize: (size: number | 'auto') => void;
}

export const SpectrumView: React.FC<SpectrumViewProps> = ({
  fft,
  windowType,
  fftSizeSetting,
  onChangeWindow,
  onChangeFftSize,
}) => {
  const [freqScale, setFreqScale] = useState<'linear' | 'log'>('linear');
  const [magScale, setMagScale] = useState<'linear' | 'db'>('linear');
  const [showMarkers, setShowMarkers] = useState(true);

  return (
    <div className="space-y-6">
      <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-100">Module 4: FFT Spectrum Analyzer</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Windowed Radix-2 FFT spectral decomposition with coherent gain compensation and parabolic peak interpolation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400">Window:</span>
            <select
              value={windowType}
              onChange={(e) => onChangeWindow(e.target.value as WindowType)}
              className="px-2.5 py-1.5 text-xs bg-[#07090E] border border-slate-700 rounded text-slate-100 capitalize"
            >
              <option value="hann">Hann</option>
              <option value="hamming">Hamming</option>
              <option value="blackman">Blackman</option>
              <option value="rectangular">Rectangular</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400">FFT Size:</span>
            <select
              value={String(fftSizeSetting)}
              onChange={(e) =>
                onChangeFftSize(e.target.value === 'auto' ? 'auto' : Number(e.target.value))
              }
              className="px-2.5 py-1.5 text-xs font-mono bg-[#07090E] border border-slate-700 rounded text-slate-100"
            >
              <option value="auto">Auto ({fft.fftSize})</option>
              <option value="2048">2048</option>
              <option value="4096">4096</option>
              <option value="8192">8192</option>
              <option value="16384">16384</option>
            </select>
          </div>

          <div className="flex items-center gap-1 p-0.5 bg-[#07090E] border border-slate-800 rounded">
            <button
              type="button"
              onClick={() => setFreqScale('linear')}
              className={`px-2.5 py-1 text-xs rounded ${freqScale === 'linear' ? 'bg-cyan-500 text-slate-950 font-medium' : 'text-slate-300'}`}
            >
              Lin Freq
            </button>
            <button
              type="button"
              onClick={() => setFreqScale('log')}
              className={`px-2.5 py-1 text-xs rounded ${freqScale === 'log' ? 'bg-cyan-500 text-slate-950 font-medium' : 'text-slate-300'}`}
            >
              Log Freq
            </button>
          </div>

          <div className="flex items-center gap-1 p-0.5 bg-[#07090E] border border-slate-800 rounded">
            <button
              type="button"
              onClick={() => setMagScale('linear')}
              className={`px-2.5 py-1 text-xs rounded ${magScale === 'linear' ? 'bg-amber-400 text-slate-950 font-medium' : 'text-slate-300'}`}
            >
              Linear Mag
            </button>
            <button
              type="button"
              onClick={() => setMagScale('db')}
              className={`px-2.5 py-1 text-xs rounded ${magScale === 'db' ? 'bg-amber-400 text-slate-950 font-medium' : 'text-slate-300'}`}
            >
              dB Scale
            </button>
          </div>

          <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showMarkers}
              onChange={(e) => setShowMarkers(e.target.checked)}
            />
            Harmonic Markers
          </label>
        </div>
      </div>

      {/* Spectral KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Detected Fundamental (f₀)</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-amber-400 mt-1">
            {fft.fundamentalFreq.toFixed(2)} Hz
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">
            Confidence: {(fft.fundamentalConfidence * 100).toFixed(0)}%
          </p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Frequency Resolution (Δf)</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-cyan-400 mt-1">
            {fft.frequencyResolution.toFixed(3)} Hz
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">N_fft = {fft.fftSize}</p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Nyquist Frequency</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-slate-100 mt-1">
            {fft.nyquistFreq.toFixed(0)} Hz
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">fₛ / 2 limit</p>
        </div>
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
          <p className="text-xs text-slate-400">Window Function</p>
          <p className="text-xl font-semibold font-mono capitalize text-slate-100 mt-1">
            {fft.windowType}
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">Leakage suppression</p>
        </div>
      </div>

      <SpectrumPlot
        fft={fft}
        freqScale={freqScale}
        magScale={magScale}
        showHarmonicMarkers={showMarkers}
        height={360}
      />

      {/* Dominant Peaks Table */}
      <div className="bg-[#0D121B] border border-slate-800 rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">Detected Spectral Peaks</h3>
          <span className="text-xs font-mono text-slate-400">
            Top {fft.dominantFrequencies.length} peaks (parabolic bin interpolation)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
            <thead className="bg-[#07090E] text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-4">Rank</th>
                <th className="py-2.5 px-4">Frequency (Hz)</th>
                <th className="py-2.5 px-4">Magnitude</th>
                <th className="py-2.5 px-4">Level (dB)</th>
                <th className="py-2.5 px-4">FFT Bin</th>
                <th className="py-2.5 px-4">Classification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {fft.dominantFrequencies.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No significant spectral peaks detected above noise floor.
                  </td>
                </tr>
              ) : (
                fft.dominantFrequencies.map((p, idx) => (
                  <tr key={`${p.binIndex}-${idx}`} className="hover:bg-slate-800/30">
                    <td className="py-2 px-4 text-slate-400">#{idx + 1}</td>
                    <td className="py-2 px-4 text-slate-100">{p.frequency.toFixed(2)}</td>
                    <td className="py-2 px-4 text-cyan-400">{p.magnitude.toFixed(5)}</td>
                    <td className="py-2 px-4 text-slate-300">{p.magnitudeDb.toFixed(2)}</td>
                    <td className="py-2 px-4 text-slate-400">{p.binIndex}</td>
                    <td className="py-2 px-4">
                      {p.isHarmonic ? (
                        <span className="text-amber-400">Harmonic n = {p.harmonicNumber}</span>
                      ) : (
                        <span className="text-rose-400">Non-harmonic / Spurious</span>
                      )}
                    </td>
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
