import type {FFTAnalysisResult, FrequencyPeak, WindowType} from './types';

export function buildWindow(length: number, windowType: WindowType): {
  weights: Float64Array;
  coherentGain: number;
  enbw: number;
} {
  const weights = new Float64Array(length);
  if (length === 0) {
    return {weights, coherentGain: 1, enbw: 1};
  }
  if (length === 1) {
    weights[0] = 1;
    return {weights, coherentGain: 1, enbw: 1};
  }

  let sumW = 0;
  let sumW2 = 0;
  const denom = length - 1;

  for (let i = 0; i < length; i++) {
    let w = 1;
    const r = (2 * Math.PI * i) / denom;
    switch (windowType) {
      case 'hann':
        w = 0.5 * (1 - Math.cos(r));
        break;
      case 'hamming':
        w = 0.54 - 0.46 * Math.cos(r);
        break;
      case 'blackman':
        w = 0.42 - 0.5 * Math.cos(r) + 0.08 * Math.cos(2 * r);
        break;
      case 'rectangular':
      default:
        w = 1;
        break;
    }
    weights[i] = w;
    sumW += w;
    sumW2 += w * w;
  }

  const coherentGain = sumW / length;
  const enbw = (length * sumW2) / Math.max(1e-18, sumW * sumW);
  return {weights, coherentGain, enbw};
}

/**
 * In-place iterative Cooley-Tukey Radix-2 FFT.
 * Requires length N to be a power of 2.
 */
export function fftRadix2(real: Float64Array, imag: Float64Array): void {
  const n = real.length;
  if (n <= 1) return;

  // Bit-reversal permutation
  let j = 0;
  for (let i = 0; i < n; i++) {
    if (i < j) {
      const tr = real[i];
      real[i] = real[j];
      real[j] = tr;
      const ti = imag[i];
      imag[i] = imag[j];
      imag[j] = ti;
    }
    let m = n >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  // Butterfly stages
  for (let size = 2; size <= n; size <<= 1) {
    const halfSize = size >> 1;
    const angleStep = (-2 * Math.PI) / size;
    const wMulRe = Math.cos(angleStep);
    const wMulIm = Math.sin(angleStep);

    for (let start = 0; start < n; start += size) {
      let wRe = 1;
      let wIm = 0;
      for (let k = 0; k < halfSize; k++) {
        const evenIdx = start + k;
        const oddIdx = evenIdx + halfSize;

        const oddRe = real[oddIdx] * wRe - imag[oddIdx] * wIm;
        const oddIm = real[oddIdx] * wIm + imag[oddIdx] * wRe;

        real[oddIdx] = real[evenIdx] - oddRe;
        imag[oddIdx] = imag[evenIdx] - oddIm;
        real[evenIdx] += oddRe;
        imag[evenIdx] += oddIm;

        const nextWRe = wRe * wMulRe - wIm * wMulIm;
        wIm = wRe * wMulIm + wIm * wMulRe;
        wRe = nextWRe;
      }
    }
  }
}

export function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/**
 * Robust fundamental frequency estimator using Normalized Square Difference Function (NSDF / McLeod Pitch Method)
 * refined by parabolic FFT peak interpolation.
 */
export function estimateFundamentalFrequency(
  samples: Float64Array,
  sampleRate: number,
  fftFreqs: Float64Array,
  fftMags: Float64Array,
): {frequency: number; confidence: number} {
  const n = samples.length;
  if (n < 16 || sampleRate <= 0) {
    return {frequency: 0, confidence: 0};
  }

  // Remove DC for pitch estimation
  let mean = 0;
  for (let i = 0; i < n; i++) mean += samples[i];
  mean /= n;

  const acLen = Math.min(n, 8192);
  const centered = new Float64Array(acLen);
  let energy = 0;
  for (let i = 0; i < acLen; i++) {
    const v = samples[i] - mean;
    centered[i] = v;
    energy += v * v;
  }

  if (energy / acLen < 1e-12) {
    return {frequency: 0, confidence: 0};
  }

  // Find strongest FFT bin > 0 Hz for guidance
  let maxMag = 0;
  let maxBin = 0;
  for (let k = 1; k < fftMags.length; k++) {
    if (fftMags[k] > maxMag) {
      maxMag = fftMags[k];
      maxBin = k;
    }
  }

  // Compute NSDF via autocorrelation for lags corresponding to [20 Hz, sampleRate/2.5]
  const minLag = Math.max(2, Math.floor(sampleRate / Math.min(sampleRate * 0.45, 5000)));
  const maxLag = Math.min(Math.floor(acLen * 0.65), Math.floor(sampleRate / 15));

  if (maxLag <= minLag + 2) {
    const f = maxBin > 0 ? fftFreqs[maxBin] : 0;
    return {frequency: f, confidence: f > 0 ? 0.5 : 0};
  }

  const nsdf = new Float64Array(maxLag + 1);
  // Precompute prefix squared sums for fast denominator
  const prefixSq = new Float64Array(acLen + 1);
  for (let i = 0; i < acLen; i++) {
    prefixSq[i + 1] = prefixSq[i] + centered[i] * centered[i];
  }

  for (let tau = minLag; tau <= maxLag; tau++) {
    let acf = 0;
    const limit = acLen - tau;
    for (let i = 0; i < limit; i++) {
      acf += centered[i] * centered[i + tau];
    }
    const denom = prefixSq[limit] + (prefixSq[acLen] - prefixSq[tau]);
    nsdf[tau] = denom > 1e-15 ? (2 * acf) / denom : 0;
  }

  // Extract positive key maxima after first negative zero-crossing
  let started = false;
  let bestPeakTau = -1;
  let bestPeakVal = -1;
  const keyPeaks: Array<{tau: number; val: number}> = [];

  for (let tau = minLag + 1; tau < maxLag; tau++) {
    if (nsdf[tau] < 0) started = true;
    if (!started) continue;

    if (nsdf[tau] > 0 && nsdf[tau] >= nsdf[tau - 1] && nsdf[tau] >= nsdf[tau + 1]) {
      // Find local maximum inside positive lobe
      if (nsdf[tau] > bestPeakVal) {
        bestPeakVal = nsdf[tau];
        bestPeakTau = tau;
      }
    } else if (nsdf[tau] <= 0 && bestPeakTau !== -1) {
      keyPeaks.push({tau: bestPeakTau, val: bestPeakVal});
      bestPeakTau = -1;
      bestPeakVal = -1;
    }
  }
  if (bestPeakTau !== -1) {
    keyPeaks.push({tau: bestPeakTau, val: bestPeakVal});
  }

  if (keyPeaks.length === 0) {
    // Fallback to FFT dominant peak
    const f = maxBin > 0 ? fftFreqs[maxBin] : 0;
    return {frequency: f, confidence: 0.25};
  }

  const globalMaxNsdf = Math.max(...keyPeaks.map((p) => p.val));
  // McLeod threshold: pick FIRST key peak >= 0.85 * globalMaxNsdf (avoids subharmonic doubling)
  const chosen = keyPeaks.find((p) => p.val >= 0.85 * globalMaxNsdf) ?? keyPeaks[0];

  // Parabolic interpolation around chosen.tau
  const t0 = chosen.tau;
  let refinedTau = t0;
  if (t0 > minLag && t0 < maxLag - 1) {
    const y1 = nsdf[t0 - 1];
    const y2 = nsdf[t0];
    const y3 = nsdf[t0 + 1];
    const denom = 2 * (y1 - 2 * y2 + y3);
    if (Math.abs(denom) > 1e-12) {
      const delta = (y1 - y3) / denom;
      if (Math.abs(delta) < 1) {
        refinedTau = t0 + delta;
      }
    }
  }

  let estFreq = sampleRate / refinedTau;

  // Refine with FFT peak if close to a strong narrowband FFT peak (within 4%)
  if (maxBin > 0 && maxBin < fftMags.length - 1) {
    const df = fftFreqs[1] - fftFreqs[0];
    // Search near estFreq in FFT spectrum
    const targetBin = Math.round(estFreq / df);
    const searchRadius = Math.max(2, Math.round((0.04 * estFreq) / df));
    let localPeakBin = -1;
    let localPeakMag = 0;
    for (
      let b = Math.max(1, targetBin - searchRadius);
      b <= Math.min(fftMags.length - 2, targetBin + searchRadius);
      b++
    ) {
      if (fftMags[b] > localPeakMag) {
        localPeakMag = fftMags[b];
        localPeakBin = b;
      }
    }
    if (localPeakBin > 0 && localPeakMag > 0.1 * maxMag) {
      const y1 = Math.log(Math.max(1e-12, fftMags[localPeakBin - 1]));
      const y2 = Math.log(Math.max(1e-12, fftMags[localPeakBin]));
      const y3 = Math.log(Math.max(1e-12, fftMags[localPeakBin + 1]));
      const denom = 2 * (y1 - 2 * y2 + y3);
      let binOffset = 0;
      if (Math.abs(denom) > 1e-12) {
        const d = (y1 - y3) / denom;
        if (Math.abs(d) < 1) binOffset = d;
      }
      const fftRefined = (localPeakBin + binOffset) * df;
      if (Math.abs(fftRefined - estFreq) / Math.max(1, estFreq) < 0.04) {
        estFreq = fftRefined;
      }
    }
  }

  return {
    frequency: Number.isFinite(estFreq) ? estFreq : 0,
    confidence: Math.max(0, Math.min(1, chosen.val)),
  };
}

export function analyzeFFT(
  samples: Float64Array,
  sampleRate: number,
  windowType: WindowType,
  requestedFftSize: number | 'auto' = 'auto',
): FFTAnalysisResult {
  const n = samples.length;
  if (n === 0 || sampleRate <= 0) {
    return {
      frequencies: new Float64Array(0),
      magnitudes: new Float64Array(0),
      magnitudesDb: new Float64Array(0),
      fftSize: 0,
      frequencyResolution: 0,
      windowType,
      fundamentalFreq: 0,
      fundamentalConfidence: 0,
      dominantFrequencies: [],
      allPeaks: [],
      nyquistFreq: 0,
    };
  }

  const minP2 = Math.max(1024, nextPowerOfTwo(n));
  const fftSize =
    requestedFftSize === 'auto'
      ? Math.min(32768, minP2)
      : Math.max(256, nextPowerOfTwo(requestedFftSize));

  const analyzeLen = Math.min(n, fftSize);
  const {weights, coherentGain} = buildWindow(analyzeLen, windowType);

  const real = new Float64Array(fftSize);
  const imag = new Float64Array(fftSize);

  for (let i = 0; i < analyzeLen; i++) {
    real[i] = samples[i] * weights[i];
  }

  fftRadix2(real, imag);

  const numBins = fftSize / 2 + 1;
  const frequencies = new Float64Array(numBins);
  const magnitudes = new Float64Array(numBins);
  const magnitudesDb = new Float64Array(numBins);
  const df = sampleRate / fftSize;
  const normBase = Math.max(1e-12, analyzeLen * coherentGain);

  let maxMag = 0;
  for (let k = 0; k < numBins; k++) {
    frequencies[k] = k * df;
    const raw = Math.hypot(real[k], imag[k]);
    const scale = k === 0 || k === fftSize / 2 ? 1 / normBase : 2 / normBase;
    const mag = raw * scale;
    magnitudes[k] = mag;
    if (k > 0 && mag > maxMag) maxMag = mag;
    magnitudesDb[k] = 20 * Math.log10(Math.max(mag, 1e-12));
  }

  const {frequency: fundamentalFreq, confidence: fundamentalConfidence} =
    estimateFundamentalFrequency(samples, sampleRate, frequencies, magnitudes);

  // Peak detection with prominence threshold relative to max magnitude
  const peakThreshold = Math.max(maxMag * 0.02, 1e-6);
  const rawPeaks: FrequencyPeak[] = [];
  const minBinSpacing = Math.max(2, Math.round((fundamentalFreq > 0 ? 0.25 * fundamentalFreq : 15) / df));

  for (let k = 1; k < numBins - 1; k++) {
    if (
      magnitudes[k] > peakThreshold &&
      magnitudes[k] >= magnitudes[k - 1] &&
      magnitudes[k] >= magnitudes[k + 1]
    ) {
      // Parabolic interpolation on linear/log magnitude
      const y1 = magnitudes[k - 1];
      const y2 = magnitudes[k];
      const y3 = magnitudes[k + 1];
      const denom = 2 * (y1 - 2 * y2 + y3);
      let delta = 0;
      if (Math.abs(denom) > 1e-15) {
        const d = (y1 - y3) / denom;
        if (Math.abs(d) < 1) delta = d;
      }
      const interpFreq = (k + delta) * df;

      // Check if peak matches integer multiple of fundamentalFreq
      let isHarmonic = false;
      let harmonicNumber: number | null = null;
      if (fundamentalFreq > 0 && fundamentalConfidence > 0.35) {
        const ratio = interpFreq / fundamentalFreq;
        const nearestN = Math.round(ratio);
        if (nearestN >= 1) {
          const tol = Math.max(1.8 * df, 0.03 * nearestN * fundamentalFreq);
          if (Math.abs(interpFreq - nearestN * fundamentalFreq) <= tol) {
            isHarmonic = true;
            harmonicNumber = nearestN;
          }
        }
      }

      rawPeaks.push({
        frequency: interpFreq,
        magnitude: magnitudes[k],
        magnitudeDb: magnitudesDb[k],
        binIndex: k,
        isHarmonic,
        harmonicNumber,
      });
    }
  }

  // Sort by magnitude descending and apply non-maximum suppression for clean peak list
  rawPeaks.sort((a, b) => b.magnitude - a.magnitude);
  const filteredPeaks: FrequencyPeak[] = [];
  for (const p of rawPeaks) {
    const tooClose = filteredPeaks.some(
      (kept) => Math.abs(kept.binIndex - p.binIndex) < Math.min(minBinSpacing, 4),
    );
    if (!tooClose) {
      filteredPeaks.push(p);
    }
    if (filteredPeaks.length >= 40) break;
  }

  return {
    frequencies,
    magnitudes,
    magnitudesDb,
    fftSize,
    frequencyResolution: df,
    windowType,
    fundamentalFreq,
    fundamentalConfidence,
    dominantFrequencies: filteredPeaks.slice(0, 12),
    allPeaks: filteredPeaks,
    nyquistFreq: sampleRate / 2,
  };
}
