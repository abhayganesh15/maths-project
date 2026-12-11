import {jsPDF} from 'jspdf';
import type {
  FFTAnalysisResult,
  FourierSeriesResult,
  HarmonicAnalysisResult,
  NoiseAnalysisResult,
  ReconstructionResult,
  SignalConfig,
  TimeDomainMetrics,
} from '../dsp/types';

export interface ReportDataBundle {
  config: SignalConfig;
  samples: Float64Array;
  timeMetrics: TimeDomainMetrics;
  fourier: FourierSeriesResult;
  fft: FFTAnalysisResult;
  harmonics: HarmonicAnalysisResult;
  reconstruction: ReconstructionResult;
  noise: NoiseAnalysisResult;
}

export function exportAnalysisCsv(bundle: ReportDataBundle): void {
  const lines: string[] = [];
  lines.push('SECTION,KEY,VALUE,UNIT');
  lines.push(`SIGNAL,Label,"${bundle.config.label.replace(/"/g, '""')}",`);
  lines.push(`SIGNAL,Source,${bundle.config.source},`);
  lines.push(`SIGNAL,Sample Rate,${bundle.timeMetrics.sampleRate},Hz`);
  lines.push(`SIGNAL,Duration,${bundle.timeMetrics.duration.toFixed(6)},s`);
  lines.push(`SIGNAL,Sample Count,${bundle.timeMetrics.sampleCount},samples`);
  lines.push(`SIGNAL,Max Amplitude,${bundle.timeMetrics.maxAmplitude.toFixed(6)},`);
  lines.push(`SIGNAL,Min Amplitude,${bundle.timeMetrics.minAmplitude.toFixed(6)},`);
  lines.push(`SIGNAL,RMS Value,${bundle.timeMetrics.rms.toFixed(6)},`);
  lines.push(`SIGNAL,Mean (DC) Value,${bundle.timeMetrics.mean.toFixed(6)},`);
  lines.push(`FOURIER,Fundamental Frequency,${bundle.fourier.fundamentalFreq.toFixed(4)},Hz`);
  lines.push(`FOURIER,DC Component (a0/2),${bundle.fourier.dcComponent.toFixed(6)},`);
  lines.push(`FOURIER,Periods Integrated,${bundle.fourier.periodsIntegrated},cycles`);
  lines.push(`HARMONICS,THD,${bundle.harmonics.thdPercent !== null ? bundle.harmonics.thdPercent.toFixed(4) : 'N/A'},%`);
  lines.push(`RECONSTRUCTION,Harmonics Used,${bundle.reconstruction.metrics.harmonicsUsed},`);
  lines.push(`RECONSTRUCTION,MSE,${bundle.reconstruction.metrics.mse.toExponential(6)},`);
  lines.push(`RECONSTRUCTION,RMSE,${bundle.reconstruction.metrics.rmse.toFixed(6)},`);
  lines.push(`RECONSTRUCTION,Error Percentage,${bundle.reconstruction.metrics.errorPercent.toFixed(4)},%`);
  lines.push(`NOISE,Estimated SNR,${bundle.noise.estimatedSnrDb !== null ? bundle.noise.estimatedSnrDb.toFixed(2) : 'N/A'},dB`);
  lines.push('');
  lines.push('HARMONIC_N,FREQUENCY_HZ,AN,BN,AMPLITUDE_CN,PHASE_DEG,ENERGY_PERCENT,FFT_MAGNITUDE');

  for (let i = 0; i < bundle.fourier.coefficients.length; i++) {
    const c = bundle.fourier.coefficients[i];
    const h = bundle.harmonics.harmonics[i];
    lines.push(
      [
        c.n,
        c.frequency.toFixed(4),
        c.an.toFixed(6),
        c.bn.toFixed(6),
        c.amplitude.toFixed(6),
        c.phaseDeg.toFixed(3),
        c.energyPercent.toFixed(4),
        h?.fftMatchedMagnitude !== null && h?.fftMatchedMagnitude !== undefined
          ? h.fftMatchedMagnitude.toFixed(6)
          : '',
      ].join(','),
    );
  }

  const blob = new Blob([lines.join('\n')], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `fourier_analysis_${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function renderPlotDataUrl(
  width: number,
  height: number,
  title: string,
  drawFn: (ctx: CanvasRenderingContext2D, plotX: number, plotY: number, plotW: number, plotH: number) => void,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(title, 16, 22);

  const px = 48;
  const py = 34;
  const pw = width - 64;
  const ph = height - 56;

  // Grid
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const gy = py + (ph * i) / 4;
    ctx.beginPath();
    ctx.moveTo(px, gy);
    ctx.lineTo(px + pw, gy);
    ctx.stroke();
  }
  for (let i = 0; i <= 6; i++) {
    const gx = px + (pw * i) / 6;
    ctx.beginPath();
    ctx.moveTo(gx, py);
    ctx.lineTo(gx, py + ph);
    ctx.stroke();
  }

  ctx.strokeStyle = '#94A3B8';
  ctx.strokeRect(px, py, pw, ph);

  drawFn(ctx, px, py, pw, ph);
  return canvas.toDataURL('image/png');
}

export function exportAnalysisPdf(bundle: ReportDataBundle): void {
  const doc = new jsPDF({orientation: 'portrait', unit: 'mm', format: 'a4'});
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 16;

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text('FULL-RANGE FOURIER SERIES AUDIO SIGNAL ANALYSIS REPORT', 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Signal: ${bundle.config.label}  |  Source: ${bundle.config.source.toUpperCase()}  |  Generated: ${new Date().toISOString()}`,
    14,
    y,
  );
  y += 4;
  doc.setDrawColor(203, 213, 225);
  doc.line(14, y, pageWidth - 14, y);
  y += 7;

  // Summary metrics
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Sampling & Time-Domain Metrics', 14, y);
  y += 5;

  doc.setFont('courier', 'normal');
  doc.setFontSize(8.5);
  const metricsRows = [
    [`Sample Rate: ${bundle.timeMetrics.sampleRate} Hz`, `Duration: ${bundle.timeMetrics.duration.toFixed(4)} s`, `Samples: ${bundle.timeMetrics.sampleCount}`],
    [`Max Amp: ${bundle.timeMetrics.maxAmplitude.toFixed(4)}`, `Min Amp: ${bundle.timeMetrics.minAmplitude.toFixed(4)}`, `RMS: ${bundle.timeMetrics.rms.toFixed(5)}`],
    [`Mean (DC): ${bundle.timeMetrics.mean.toFixed(5)}`, `Fundamental f0: ${bundle.fourier.fundamentalFreq.toFixed(2)} Hz`, `THD: ${bundle.harmonics.thdPercent !== null ? bundle.harmonics.thdPercent.toFixed(2) + '%' : 'N/A'}`],
    [`Recon Harmonics: ${bundle.reconstruction.metrics.harmonicsUsed}`, `RMSE: ${bundle.reconstruction.metrics.rmse.toFixed(5)}`, `Recon Error: ${bundle.reconstruction.metrics.errorPercent.toFixed(2)}%`],
  ];
  for (const row of metricsRows) {
    doc.text(row[0], 14, y);
    doc.text(row[1], 76, y);
    doc.text(row[2], 140, y);
    y += 4.5;
  }
  y += 3;

  // Plot 1: Original vs Reconstructed Waveform (first few cycles or up to 1500 pts)
  const displaySamples = Math.min(
    bundle.samples.length,
    Math.max(120, Math.round((4 / Math.max(20, bundle.fourier.fundamentalFreq)) * bundle.timeMetrics.sampleRate)),
  );
  const waveImg = renderPlotDataUrl(760, 210, '2. Time-Domain Waveform: Original (Blue) vs Fourier Reconstructed (Amber)', (ctx, px, py, pw, ph) => {
    let maxAbs = 0.01;
    for (let i = 0; i < displaySamples; i++) {
      maxAbs = Math.max(maxAbs, Math.abs(bundle.samples[i]), Math.abs(bundle.reconstruction.reconstructed[i] ?? 0));
    }
    const yScale = (ph * 0.42) / maxAbs;
    const midY = py + ph / 2;

    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < displaySamples; i++) {
      const xPos = px + (i / Math.max(1, displaySamples - 1)) * pw;
      const yPos = midY - bundle.samples[i] * yScale;
      if (i === 0) ctx.moveTo(xPos, yPos);
      else ctx.lineTo(xPos, yPos);
    }
    ctx.stroke();

    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (let i = 0; i < displaySamples; i++) {
      const xPos = px + (i / Math.max(1, displaySamples - 1)) * pw;
      const yPos = midY - (bundle.reconstruction.reconstructed[i] ?? 0) * yScale;
      if (i === 0) ctx.moveTo(xPos, yPos);
      else ctx.lineTo(xPos, yPos);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  });
  if (waveImg) {
    doc.addImage(waveImg, 'PNG', 14, y, pageWidth - 28, 48);
    y += 52;
  }

  // Plot 2: FFT Spectrum
  const specImg = renderPlotDataUrl(760, 200, '3. FFT Frequency Spectrum (Linear Magnitude up to min(Nyquist, 10*f0))', (ctx, px, py, pw, ph) => {
    const maxFreq = Math.min(
      bundle.fft.nyquistFreq,
      Math.max(bundle.fourier.fundamentalFreq * 10, 2000),
    );
    const maxBin = Math.min(
      bundle.fft.magnitudes.length - 1,
      Math.ceil(maxFreq / Math.max(1e-6, bundle.fft.frequencyResolution)),
    );
    let maxMag = 1e-6;
    for (let k = 0; k <= maxBin; k++) {
      if (bundle.fft.magnitudes[k] > maxMag) maxMag = bundle.fft.magnitudes[k];
    }

    ctx.strokeStyle = '#0F766E';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let k = 0; k <= maxBin; k++) {
      const xPos = px + (k / Math.max(1, maxBin)) * pw;
      const yPos = py + ph - (bundle.fft.magnitudes[k] / maxMag) * (ph * 0.9);
      if (k === 0) ctx.moveTo(xPos, yPos);
      else ctx.lineTo(xPos, yPos);
    }
    ctx.stroke();
  });
  if (specImg) {
    doc.addImage(specImg, 'PNG', 14, y, pageWidth - 28, 46);
    y += 50;
  }

  // Fourier Coefficients Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('4. Full-Range Fourier Series Coefficients (Top 14 Harmonics)', 14, y);
  y += 5;

  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.text('n   Freq(Hz)      a_n        b_n        |C_n|      Phase(deg)   Energy(%)', 14, y);
  y += 3.5;
  doc.line(14, y, pageWidth - 14, y);
  y += 4;

  doc.setFont('courier', 'normal');
  const rows = bundle.fourier.coefficients.slice(0, 14);
  for (const c of rows) {
    if (y > 265) {
      doc.addPage();
      y = 18;
    }
    const line =
      `${String(c.n).padEnd(4)}` +
      `${c.frequency.toFixed(1).padStart(8)}  ` +
      `${c.an.toFixed(4).padStart(9)}  ` +
      `${c.bn.toFixed(4).padStart(9)}  ` +
      `${c.amplitude.toFixed(4).padStart(9)}  ` +
      `${c.phaseDeg.toFixed(1).padStart(10)}  ` +
      `${c.energyPercent.toFixed(2).padStart(9)}%`;
    doc.text(line, 14, y);
    y += 4.2;
  }

  y += 4;
  if (y > 250) {
    doc.addPage();
    y = 18;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('5. Engineering Observations & Conclusion', 14, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const obsLines = [
    `• DC Offset (a0/2): ${bundle.fourier.dcComponent.toFixed(5)} across ${bundle.fourier.periodsIntegrated} integrated fundamental period(s).`,
    `• Spectral Analysis: ${bundle.harmonics.detectedHarmonicCount} significant harmonic(s) identified above threshold relative to f0 = ${bundle.fourier.fundamentalFreq.toFixed(2)} Hz.`,
    `• Reconstruction Accuracy: With ${bundle.reconstruction.metrics.harmonicsUsed} harmonic(s), RMSE = ${bundle.reconstruction.metrics.rmse.toFixed(5)} (${bundle.reconstruction.metrics.errorPercent.toFixed(2)}% relative L2 error, R² = ${bundle.reconstruction.metrics.rSquared.toFixed(4)}).`,
    `• Noise Assessment: ${bundle.noise.summary}`,
  ];
  for (const line of obsLines) {
    const wrapped = doc.splitTextToSize(line, pageWidth - 28);
    doc.text(wrapped, 14, y);
    y += wrapped.length * 4.5 + 1;
  }

  doc.save(`fourier_report_${Date.now()}.pdf`);
}
