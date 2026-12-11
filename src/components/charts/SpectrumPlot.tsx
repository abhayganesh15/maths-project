import React, {useEffect, useMemo, useRef, useState} from 'react';
import {RotateCcw, ZoomIn, ZoomOut} from 'lucide-react';
import type {FFTAnalysisResult} from '../../dsp/types';

interface SpectrumPlotProps {
  fft: FFTAnalysisResult;
  freqScale: 'linear' | 'log';
  magScale: 'linear' | 'db';
  showHarmonicMarkers?: boolean;
  height?: number;
}

export const SpectrumPlot: React.FC<SpectrumPlotProps> = ({
  fft,
  freqScale,
  magScale,
  showHarmonicMarkers = true,
  height = 340,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(800);
  const [freqRange, setFreqRange] = useState<[number, number]>([0, Math.max(100, fft.nyquistFreq)]);
  const [hoverData, setHoverData] = useState<{
    xPx: number;
    freq: number;
    mag: number;
    magDb: number;
  } | null>(null);

  useEffect(() => {
    const nyq = Math.max(100, fft.nyquistFreq);
    const smartCap =
      fft.fundamentalFreq > 20 ? Math.min(nyq, Math.max(2500, fft.fundamentalFreq * 16)) : nyq;
    setFreqRange([freqScale === 'log' ? Math.max(10, fft.frequencyResolution) : 0, smartCap]);
  }, [fft.nyquistFreq, fft.fundamentalFreq, fft.frequencyResolution, freqScale]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 100) {
          setWidth(Math.floor(entry.contentRect.width));
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const magBounds = useMemo(() => {
    if (magScale === 'db') {
      return {min: -110, max: 6};
    }
    let maxM = 0.05;
    for (let i = 1; i < fft.magnitudes.length; i++) {
      if (fft.magnitudes[i] > maxM) maxM = fft.magnitudes[i];
    }
    return {min: 0, max: maxM * 1.12};
  }, [fft.magnitudes, magScale]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const padLeft = 58;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 32;
    const pw = Math.max(40, width - padLeft - padRight);
    const ph = Math.max(40, height - padTop - padBottom);

    ctx.fillStyle = '#070A10';
    ctx.fillRect(padLeft, padTop, pw, ph);

    const [fMinRaw, fMaxRaw] = freqRange;
    const fMin = freqScale === 'log' ? Math.max(10, fMinRaw) : Math.max(0, fMinRaw);
    const fMax = Math.max(fMin + 10, fMaxRaw);

    const freqToX = (f: number) => {
      if (freqScale === 'log') {
        const l0 = Math.log10(fMin);
        const l1 = Math.log10(fMax);
        return padLeft + ((Math.log10(Math.max(fMin, f)) - l0) / Math.max(1e-6, l1 - l0)) * pw;
      }
      return padLeft + ((f - fMin) / Math.max(1e-6, fMax - fMin)) * pw;
    };

    const valToY = (v: number) => {
      const clamped = Math.max(magBounds.min, Math.min(magBounds.max, v));
      return padTop + ((magBounds.max - clamped) / Math.max(1e-9, magBounds.max - magBounds.min)) * ph;
    };

    // Y grid
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const ySteps = 5;
    for (let i = 0; i <= ySteps; i++) {
      const ratio = i / ySteps;
      const y = padTop + ratio * ph;
      const val = magBounds.max - ratio * (magBounds.max - magBounds.min);
      ctx.strokeStyle = '#131C2B';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + pw, y);
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      ctx.fillText(magScale === 'db' ? `${val.toFixed(0)} dB` : val.toFixed(3), padLeft - 8, y);
    }

    // X grid
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const xTicks =
      freqScale === 'log'
        ? [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].filter((f) => f >= fMin && f <= fMax)
        : Array.from({length: 7}, (_, i) => fMin + (i / 6) * (fMax - fMin));

    for (const f of xTicks) {
      const x = freqToX(f);
      ctx.strokeStyle = '#131C2B';
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + ph);
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      const label = f >= 1000 ? `${(f / 1000).toFixed(f % 1000 === 0 ? 0 : 1)} kHz` : `${f.toFixed(0)} Hz`;
      ctx.fillText(label, x, padTop + ph + 7);
    }

    // Harmonic markers
    if (showHarmonicMarkers && fft.fundamentalFreq > 1 && fft.fundamentalConfidence > 0.25) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(padLeft, padTop, pw, ph);
      ctx.clip();

      for (let h = 1; h <= 20; h++) {
        const hf = h * fft.fundamentalFreq;
        if (hf < fMin || hf > fMax) continue;
        const hx = freqToX(hf);
        ctx.strokeStyle = h === 1 ? 'rgba(245, 158, 11, 0.45)' : 'rgba(6, 182, 212, 0.22)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(hx, padTop);
        ctx.lineTo(hx, padTop + ph);
        ctx.stroke();

        ctx.fillStyle = h === 1 ? '#F59E0B' : '#38BDF8';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(h === 1 ? 'f0' : `${h}f0`, hx, padTop + 4);
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Draw spectrum curve
    ctx.save();
    ctx.beginPath();
    ctx.rect(padLeft, padTop, pw, ph);
    ctx.clip();

    const arr = magScale === 'db' ? fft.magnitudesDb : fft.magnitudes;
    const freqs = fft.frequencies;
    if (freqs.length > 1) {
      ctx.strokeStyle = '#06B6D4';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      let started = false;
      for (let k = 0; k < freqs.length; k++) {
        const f = freqs[k];
        if (f < fMin) continue;
        if (f > fMax) break;
        const x = freqToX(f);
        const y = valToY(arr[k]);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      // Peak dots for dominant frequencies
      for (const peak of fft.dominantFrequencies.slice(0, 8)) {
        if (peak.frequency < fMin || peak.frequency > fMax) continue;
        const px = freqToX(peak.frequency);
        const py = valToY(magScale === 'db' ? peak.magnitudeDb : peak.magnitude);
        ctx.fillStyle = peak.isHarmonic ? '#F59E0B' : '#F43F5E';
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1;
    ctx.strokeRect(padLeft + 0.5, padTop + 0.5, pw - 1, ph - 1);

    if (hoverData && hoverData.xPx >= padLeft && hoverData.xPx <= padLeft + pw) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hoverData.xPx, padTop);
      ctx.lineTo(hoverData.xPx, padTop + ph);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [width, height, fft, freqRange, freqScale, magScale, magBounds, showHarmonicMarkers, hoverData]);

  const zoomFreq = (factor: number) => {
    const nyq = Math.max(100, fft.nyquistFreq);
    const minFloor = freqScale === 'log' ? 10 : 0;
    const [f0, f1] = freqRange;
    const nextMax = Math.max(minFloor + 100, Math.min(nyq, f0 + (f1 - f0) * factor));
    setFreqRange([f0, nextMax]);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPx = e.clientX - rect.left;
    const padLeft = 58;
    const pw = Math.max(40, width - padLeft - 18);
    const ratio = (xPx - padLeft) / pw;
    if (ratio < 0 || ratio > 1 || fft.frequencies.length < 2) {
      setHoverData(null);
      return;
    }

    const [fMinRaw, fMaxRaw] = freqRange;
    const fMin = freqScale === 'log' ? Math.max(10, fMinRaw) : Math.max(0, fMinRaw);
    const fMax = Math.max(fMin + 10, fMaxRaw);
    const freq =
      freqScale === 'log'
        ? Math.pow(10, Math.log10(fMin) + ratio * (Math.log10(fMax) - Math.log10(fMin)))
        : fMin + ratio * (fMax - fMin);

    const bin = Math.min(
      fft.magnitudes.length - 1,
      Math.max(0, Math.round(freq / Math.max(1e-6, fft.frequencyResolution))),
    );
    setHoverData({
      xPx,
      freq: fft.frequencies[bin],
      mag: fft.magnitudes[bin],
      magDb: fft.magnitudesDb[bin],
    });
  };

  return (
    <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-4">
          <h3 className="text-sm font-semibold text-slate-100">FFT Frequency Spectrum</h3>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
              Harmonic Peak
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
              Non-Harmonic Peak
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => zoomFreq(0.5)}
            className="p-1.5 text-slate-300 bg-slate-900 border border-slate-700 rounded hover:border-cyan-500/60 hover:text-cyan-300 transition-colors"
            title="Zoom into lower frequencies"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => zoomFreq(2.0)}
            className="p-1.5 text-slate-300 bg-slate-900 border border-slate-700 rounded hover:border-cyan-500/60 hover:text-cyan-300 transition-colors"
            title="Zoom out frequency range"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setFreqRange([freqScale === 'log' ? 10 : 0, Math.max(100, fft.nyquistFreq)])}
            className="px-2 py-1 text-xs font-medium text-slate-300 bg-slate-900 border border-slate-700 rounded hover:border-cyan-500/60 hover:text-cyan-300 transition-colors flex items-center gap-1 whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            Nyquist
          </button>
        </div>
      </div>

      <div ref={containerRef} className="w-full select-none">
        <canvas
          ref={canvasRef}
          style={{width: '100%', height: `${height}px`}}
          className="cursor-crosshair block"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverData(null)}
        />
        {hoverData && (
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono text-slate-300 bg-[#07090E] border border-slate-800 px-3 py-1.5 rounded">
            <span>f = {hoverData.freq.toFixed(2)} Hz</span>
            <span className="text-cyan-400">|X(f)| = {hoverData.mag.toFixed(5)}</span>
            <span className="text-amber-400">Level = {hoverData.magDb.toFixed(2)} dB</span>
            <span className="text-slate-500">Δf = {fft.frequencyResolution.toFixed(3)} Hz</span>
          </div>
        )}
      </div>
    </div>
  );
};
