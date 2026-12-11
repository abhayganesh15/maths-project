import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {RotateCcw, ZoomIn, ZoomOut} from 'lucide-react';

interface WaveformPlotProps {
  samples: Float64Array;
  secondarySamples?: Float64Array;
  tertiarySamples?: Float64Array;
  sampleRate: number;
  primaryLabel?: string;
  secondaryLabel?: string;
  tertiaryLabel?: string;
  fundamentalFreq?: number;
  height?: number;
  title?: string;
}

export const WaveformPlot: React.FC<WaveformPlotProps> = ({
  samples,
  secondarySamples,
  tertiarySamples,
  sampleRate,
  primaryLabel = 'Original x(t)',
  secondaryLabel = 'Reconstructed',
  tertiaryLabel = 'Residual Error',
  fundamentalFreq = 0,
  height = 320,
  title = 'Time-Domain Waveform',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(800);

  const totalSamples = samples.length;
  const totalDuration = sampleRate > 0 ? totalSamples / sampleRate : 0;

  // View window in sample indices [startIdx, endIdx]
  const [viewRange, setViewRange] = useState<[number, number]>([0, Math.max(1, totalSamples - 1)]);
  const [hoverInfo, setHoverInfo] = useState<{
    xPx: number;
    yPx: number;
    sampleIdx: number;
    time: number;
    val1: number;
    val2?: number;
    val3?: number;
  } | null>(null);

  const dragRef = useRef<{active: boolean; startX: number; origRange: [number, number]}>({
    active: false,
    startX: 0,
    origRange: [0, 1],
  });

  // Reset default zoom nicely when signal changes: show up to 5 periods if high frequency, else full duration
  useEffect(() => {
    if (totalSamples <= 1) {
      setViewRange([0, 1]);
      return;
    }
    if (fundamentalFreq > 20 && totalDuration > 5 / fundamentalFreq) {
      const fivePeriodsSamples = Math.min(
        totalSamples - 1,
        Math.max(120, Math.round((5 / fundamentalFreq) * sampleRate)),
      );
      setViewRange([0, fivePeriodsSamples]);
    } else {
      setViewRange([0, totalSamples - 1]);
    }
  }, [samples, sampleRate, fundamentalFreq, totalSamples, totalDuration]);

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

  const yBounds = useMemo(() => {
    if (totalSamples === 0) return {min: -1, max: 1};
    let minV = Infinity;
    let maxV = -Infinity;
    const step = Math.max(1, Math.floor(totalSamples / 6000));
    for (let i = 0; i < totalSamples; i += step) {
      const v1 = samples[i];
      if (v1 < minV) minV = v1;
      if (v1 > maxV) maxV = v1;
      if (secondarySamples && i < secondarySamples.length) {
        const v2 = secondarySamples[i];
        if (v2 < minV) minV = v2;
        if (v2 > maxV) maxV = v2;
      }
    }
    if (!Number.isFinite(minV) || !Number.isFinite(maxV)) return {min: -1, max: 1};
    const absMax = Math.max(Math.abs(minV), Math.abs(maxV), 0.05);
    const pad = absMax * 1.15;
    return {min: -pad, max: pad};
  }, [samples, secondarySamples, totalSamples]);

  // Draw canvas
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

    const padLeft = 56;
    const padRight = 16;
    const padTop = 14;
    const padBottom = 30;
    const pw = Math.max(40, width - padLeft - padRight);
    const ph = Math.max(40, height - padTop - padBottom);

    // Background
    ctx.fillStyle = '#070A10';
    ctx.fillRect(padLeft, padTop, pw, ph);

    // Horizontal grid + Y labels
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    const yTicks = 4;
    for (let i = 0; i <= yTicks; i++) {
      const ratio = i / yTicks;
      const y = padTop + ratio * ph;
      const val = yBounds.max - ratio * (yBounds.max - yBounds.min);
      ctx.strokeStyle = Math.abs(val) < 1e-6 ? '#334155' : '#131C2B';
      ctx.lineWidth = Math.abs(val) < 1e-6 ? 1.2 : 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + pw, y);
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      ctx.fillText(val.toFixed(2), padLeft - 8, y);
    }

    // Vertical grid + X time labels
    const [sStart, sEnd] = viewRange;
    const spanSamples = Math.max(1, sEnd - sStart);
    const xTicks = 6;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i <= xTicks; i++) {
      const ratio = i / xTicks;
      const x = padLeft + ratio * pw;
      const tSec = ((sStart + ratio * spanSamples) / Math.max(1, sampleRate));
      ctx.strokeStyle = '#131C2B';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + ph);
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      const label = tSec < 0.1 ? `${(tSec * 1000).toFixed(2)} ms` : `${tSec.toFixed(3)} s`;
      ctx.fillText(label, x, padTop + ph + 7);
    }

    const toY = (v: number) =>
      padTop + ((yBounds.max - v) / Math.max(1e-12, yBounds.max - yBounds.min)) * ph;

    const drawSeries = (arr: Float64Array, color: string, lineWidth: number, dashed = false) => {
      if (arr.length === 0) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(padLeft, padTop, pw, ph);
      ctx.clip();

      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      if (dashed) ctx.setLineDash([5, 4]);

      const i0 = Math.max(0, Math.floor(sStart));
      const i1 = Math.min(arr.length - 1, Math.ceil(sEnd));
      const count = i1 - i0 + 1;

      if (count <= pw * 2) {
        ctx.beginPath();
        for (let i = i0; i <= i1; i++) {
          const x = padLeft + ((i - sStart) / spanSamples) * pw;
          const y = toY(arr[i]);
          if (i === i0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else {
        // Min/max envelope per pixel column prevents aliasing when zoomed out
        ctx.beginPath();
        for (let px = 0; px < pw; px++) {
          const b0 = Math.max(i0, Math.floor(sStart + (px / pw) * spanSamples));
          const b1 = Math.min(i1, Math.floor(sStart + ((px + 1) / pw) * spanSamples));
          let minV = arr[b0];
          let maxV = arr[b0];
          for (let k = b0 + 1; k <= b1; k++) {
            if (arr[k] < minV) minV = arr[k];
            if (arr[k] > maxV) maxV = arr[k];
          }
          const x = padLeft + px;
          ctx.moveTo(x, toY(maxV));
          ctx.lineTo(x, toY(minV));
        }
        ctx.stroke();
      }
      ctx.restore();
    };

    if (tertiarySamples && tertiarySamples.length > 0) {
      drawSeries(tertiarySamples, 'rgba(244, 63, 94, 0.72)', 1.25);
    }
    drawSeries(samples, '#06B6D4', 1.75);
    if (secondarySamples && secondarySamples.length > 0) {
      drawSeries(secondarySamples, '#F59E0B', 1.65, true);
    }

    // Plot border
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1;
    ctx.strokeRect(padLeft + 0.5, padTop + 0.5, pw - 1, ph - 1);

    // Hover crosshair
    if (hoverInfo && hoverInfo.xPx >= padLeft && hoverInfo.xPx <= padLeft + pw) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hoverInfo.xPx, padTop);
      ctx.lineTo(hoverInfo.xPx, padTop + ph);
      ctx.stroke();
      ctx.setLineDash([]);

      const markerY = toY(hoverInfo.val1);
      ctx.fillStyle = '#06B6D4';
      ctx.beginPath();
      ctx.arc(hoverInfo.xPx, markerY, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [width, height, samples, secondarySamples, tertiarySamples, viewRange, yBounds, sampleRate, hoverInfo]);

  const zoomBy = useCallback(
    (factor: number, centerRatio = 0.5) => {
      if (totalSamples <= 4) return;
      const [s0, s1] = viewRange;
      const span = s1 - s0;
      const newSpan = Math.max(24, Math.min(totalSamples - 1, span * factor));
      const center = s0 + span * centerRatio;
      let next0 = center - newSpan * centerRatio;
      let next1 = next0 + newSpan;
      if (next0 < 0) {
        next1 -= next0;
        next0 = 0;
      }
      if (next1 > totalSamples - 1) {
        next0 = Math.max(0, totalSamples - 1 - newSpan);
        next1 = totalSamples - 1;
      }
      setViewRange([next0, next1]);
    },
    [viewRange, totalSamples],
  );

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const padLeft = 56;
    const pw = Math.max(40, width - padLeft - 16);
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left - padLeft) / pw));
    zoomBy(e.deltaY > 0 ? 1.25 : 0.8, ratio);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPx = e.clientX - rect.left;
    const yPx = e.clientY - rect.top;
    const padLeft = 56;
    const pw = Math.max(40, width - padLeft - 16);

    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const [o0, o1] = dragRef.current.origRange;
      const span = o1 - o0;
      const shift = -(dx / pw) * span;
      let next0 = o0 + shift;
      let next1 = o1 + shift;
      if (next0 < 0) {
        next1 -= next0;
        next0 = 0;
      }
      if (next1 > totalSamples - 1) {
        next0 = Math.max(0, totalSamples - 1 - span);
        next1 = totalSamples - 1;
      }
      setViewRange([next0, next1]);
    }

    const ratio = (xPx - padLeft) / pw;
    if (ratio >= 0 && ratio <= 1 && totalSamples > 0) {
      const idx = Math.min(
        totalSamples - 1,
        Math.max(0, Math.round(viewRange[0] + ratio * (viewRange[1] - viewRange[0]))),
      );
      setHoverInfo({
        xPx,
        yPx,
        sampleIdx: idx,
        time: idx / Math.max(1, sampleRate),
        val1: samples[idx],
        val2: secondarySamples ? secondarySamples[idx] : undefined,
        val3: tertiarySamples ? tertiarySamples[idx] : undefined,
      });
    } else {
      setHoverInfo(null);
    }
  };

  const showCycles = () => {
    if (fundamentalFreq > 10 && totalSamples > 10) {
      const end = Math.min(totalSamples - 1, Math.max(60, Math.round((4 / fundamentalFreq) * sampleRate)));
      setViewRange([0, end]);
    }
  };

  return (
    <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-4">
          <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-cyan-400 inline-block" />
              {primaryLabel}
            </span>
            {secondarySamples && (
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-amber-400 inline-block" />
                {secondaryLabel}
              </span>
            )}
            {tertiarySamples && (
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-rose-500 inline-block" />
                {tertiaryLabel}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {fundamentalFreq > 10 && (
            <button
              type="button"
              onClick={showCycles}
              className="px-2.5 py-1 text-xs font-medium text-slate-300 bg-slate-900 border border-slate-700 rounded hover:border-cyan-500/60 hover:text-cyan-300 transition-colors whitespace-nowrap"
            >
              4 Cycles
            </button>
          )}
          <button
            type="button"
            onClick={() => zoomBy(0.6)}
            title="Zoom In"
            className="p-1.5 text-slate-300 bg-slate-900 border border-slate-700 rounded hover:border-cyan-500/60 hover:text-cyan-300 transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => zoomBy(1.6)}
            title="Zoom Out"
            className="p-1.5 text-slate-300 bg-slate-900 border border-slate-700 rounded hover:border-cyan-500/60 hover:text-cyan-300 transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewRange([0, Math.max(1, totalSamples - 1)])}
            title="Reset Full View"
            className="px-2 py-1 text-xs font-medium text-slate-300 bg-slate-900 border border-slate-700 rounded hover:border-cyan-500/60 hover:text-cyan-300 transition-colors flex items-center gap-1 whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            Full
          </button>
        </div>
      </div>

      <div ref={containerRef} className="relative w-full select-none">
        <canvas
          ref={canvasRef}
          style={{width: '100%', height: `${height}px`}}
          className="cursor-crosshair block"
          onWheel={handleWheel}
          onMouseDown={(e) => {
            dragRef.current = {active: true, startX: e.clientX, origRange: viewRange};
          }}
          onMouseUp={() => {
            dragRef.current.active = false;
          }}
          onMouseLeave={() => {
            dragRef.current.active = false;
            setHoverInfo(null);
          }}
          onMouseMove={handleMouseMove}
        />

        {hoverInfo && (
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono text-slate-300 bg-[#07090E] border border-slate-800 px-3 py-1.5 rounded">
            <span>t = {(hoverInfo.time * 1000).toFixed(3)} ms</span>
            <span className="text-cyan-400">
              {primaryLabel}: {hoverInfo.val1.toFixed(5)}
            </span>
            {hoverInfo.val2 !== undefined && (
              <span className="text-amber-400">
                {secondaryLabel}: {hoverInfo.val2.toFixed(5)}
              </span>
            )}
            {hoverInfo.val3 !== undefined && (
              <span className="text-rose-400">
                {tertiaryLabel}: {hoverInfo.val3.toFixed(5)}
              </span>
            )}
            <span className="text-slate-500">Sample #{hoverInfo.sampleIdx}</span>
          </div>
        )}
      </div>
    </div>
  );
};
