import type {
  FFTAnalysisResult,
  FourierSeriesResult,
  FrequencyPeak,
  NoiseAnalysisResult,
} from './types';

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : 0.5 * (sorted[mid - 1] + sorted[mid]);
}

export function analyzeNoiseAndDistortion(
  samples: Float64Array,
  fft: FFTAnalysisResult,
  fourier: FourierSeriesResult,
): NoiseAnalysisResult {
  const n = samples.length;
  if (n === 0 || fft.magnitudes.length < 4) {
    return {
      estimatedSnrDb: null,
      sinadDb: null,
      noiseFloorDb: -120,
      noiseRmsEstimate: 0,
      signalPower: 0,
      noisePower: 0,
      nonHarmonicPeaks: [],
      summary: 'No signal loaded for noise analysis.',
    };
  }

  // Total AC power in time domain
  let mean = 0;
  for (let i = 0; i < n; i++) mean += samples[i];
  mean /= n;

  let totalAcPower = 0;
  for (let i = 0; i < n; i++) {
    const d = samples[i] - mean;
    totalAcPower += d * d;
  }
  totalAcPower /= n;

  if (totalAcPower < 1e-14) {
    return {
      estimatedSnrDb: null,
      sinadDb: null,
      noiseFloorDb: -120,
      noiseRmsEstimate: 0,
      signalPower: 0,
      noisePower: 0,
      nonHarmonicPeaks: [],
      summary: 'Signal is silent (zero AC power).',
    };
  }

  // Harmonic power captured by the Fourier Series (up to available harmonics)
  let harmonicPower = 0;
  for (const c of fourier.coefficients) {
    harmonicPower += 0.5 * c.amplitude * c.amplitude;
  }

  // Residual power = non-harmonic + noise power
  const residualPower = Math.max(0, totalAcPower - Math.min(totalAcPower, harmonicPower));

  // Estimate broadband noise floor from median FFT magnitude excluding DC and strong peaks
  const binDbValues: number[] = [];
  for (let k = 2; k < fft.magnitudesDb.length; k++) {
    binDbValues.push(fft.magnitudesDb[k]);
  }
  const noiseFloorDb = median(binDbValues);

  // Non-harmonic spectral peaks (potential tonal noise / mains hum / inharmonic interference)
  const nonHarmonicPeaks: FrequencyPeak[] = fft.allPeaks.filter((p) => !p.isHarmonic).slice(0, 10);

  // Fundamental power vs (noise + distortion) for SINAD
  const f1Amp = fourier.coefficients[0]?.amplitude ?? 0;
  const fundamentalPower = 0.5 * f1Amp * f1Amp;

  let estimatedSnrDb: number | null = null;
  if (residualPower > 1e-14 && harmonicPower > 1e-14) {
    estimatedSnrDb = 10 * Math.log10(harmonicPower / residualPower);
  } else if (harmonicPower > 1e-14 && residualPower <= 1e-14) {
    estimatedSnrDb = 96; // essentially noiseless numerical precision limit
  }

  let sinadDb: number | null = null;
  const nadPower = Math.max(0, totalAcPower - fundamentalPower);
  if (fundamentalPower > 1e-14 && nadPower > 1e-14) {
    sinadDb = 10 * Math.log10(fundamentalPower / nadPower);
  }

  const noiseRmsEstimate = Math.sqrt(residualPower);

  let summary = '';
  if (estimatedSnrDb !== null) {
    if (estimatedSnrDb > 40) {
      summary = `Clean periodic structure (SNR ≈ ${estimatedSnrDb.toFixed(1)} dB). Almost all AC energy resides on harmonic multiples of f0.`;
    } else if (estimatedSnrDb > 15) {
      summary = `Moderate noise/inharmonic content detected (SNR ≈ ${estimatedSnrDb.toFixed(1)} dB).`;
    } else {
      summary = `High noise floor or strong non-harmonic components (SNR ≈ ${estimatedSnrDb.toFixed(1)} dB).`;
    }
  } else {
    summary = 'Noise estimation unavailable for current signal.';
  }

  return {
    estimatedSnrDb,
    sinadDb,
    noiseFloorDb,
    noiseRmsEstimate,
    signalPower: harmonicPower,
    noisePower: residualPower,
    nonHarmonicPeaks,
    summary,
  };
}
