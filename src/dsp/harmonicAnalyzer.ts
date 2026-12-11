import type {
  FFTAnalysisResult,
  FourierSeriesResult,
  HarmonicAnalysisResult,
  HarmonicInfo,
} from './types';

export function analyzeHarmonics(
  fourier: FourierSeriesResult,
  fft: FFTAnalysisResult,
  signalRms: number,
): HarmonicAnalysisResult {
  const f0 = fourier.fundamentalFreq;
  if (f0 <= 0 || fourier.coefficients.length === 0 || signalRms < 1e-7) {
    return {
      fundamentalFreq: f0,
      fundamentalAmplitude: 0,
      harmonics: [],
      detectedHarmonicCount: 0,
      thdPercent: null,
      thdDb: null,
      thdReliable: false,
      thdNote: 'Signal is silent or lacks a valid fundamental frequency for harmonic analysis.',
      totalHarmonicEnergyPercent: 0,
    };
  }

  const maxAmp = Math.max(...fourier.coefficients.map((c) => c.amplitude), 1e-12);
  const sigThreshold = Math.max(maxAmp * 0.005, 1e-5);
  const harmonics: HarmonicInfo[] = [];

  for (const c of fourier.coefficients) {
    // Match against FFT bins around c.frequency
    let fftMatchedMagnitude: number | null = null;
    if (fft.frequencies.length > 2 && fft.frequencyResolution > 0) {
      const targetBin = Math.round(c.frequency / fft.frequencyResolution);
      const radius = Math.max(1, Math.round((0.025 * c.frequency) / fft.frequencyResolution));
      let bestMag = 0;
      for (
        let b = Math.max(1, targetBin - radius);
        b <= Math.min(fft.magnitudes.length - 1, targetBin + radius);
        b++
      ) {
        if (fft.magnitudes[b] > bestMag) bestMag = fft.magnitudes[b];
      }
      fftMatchedMagnitude = bestMag;
    }

    harmonics.push({
      n: c.n,
      frequency: c.frequency,
      amplitude: c.amplitude,
      amplitudeDb: 20 * Math.log10(Math.max(c.amplitude, 1e-12)),
      phaseRad: c.phaseRad,
      phaseDeg: c.phaseDeg,
      energyPercent: c.energyPercent,
      fftMatchedMagnitude,
    });
  }

  const fundamental = harmonics[0];
  const f1Amp = fundamental ? fundamental.amplitude : 0;
  const detectedHarmonicCount = harmonics.filter((h) => h.amplitude > sigThreshold).length;
  const totalHarmonicEnergyPercent = Math.min(
    100,
    harmonics.reduce((acc, h) => acc + h.energyPercent, 0),
  );

  // Compute THD = sqrt(sum_{n>=2} C_n^2) / C_1 * 100%
  let higherSqSum = 0;
  for (let i = 1; i < harmonics.length; i++) {
    higherSqSum += harmonics[i].amplitude * harmonics[i].amplitude;
  }

  const fundamentalPowerRatio =
    signalRms > 1e-12 ? (0.5 * f1Amp * f1Amp) / (signalRms * signalRms) : 0;

  // Guard against unreliable THD when fundamental is tiny or signal is non-harmonic noise
  const thdReliable = f1Amp > 1e-5 && fundamentalPowerRatio > 0.03 && fft.fundamentalConfidence > 0.25;

  let thdPercent: number | null = null;
  let thdDb: number | null = null;
  let thdNote = '';

  if (f1Amp > 1e-6) {
    thdPercent = (Math.sqrt(higherSqSum) / f1Amp) * 100;
    thdDb = 20 * Math.log10(Math.max(thdPercent / 100, 1e-9));
    if (thdReliable) {
      thdNote =
        'Reliable THD measurement: strong fundamental component identified relative to total signal RMS.';
    } else {
      thdNote =
        'Caution: Fundamental component is weak or signal has low periodicity; THD value may reflect noise or inharmonic content.';
    }
  } else {
    thdNote = 'THD unavailable: fundamental amplitude C1 is near zero.';
  }

  return {
    fundamentalFreq: f0,
    fundamentalAmplitude: f1Amp,
    harmonics,
    detectedHarmonicCount,
    thdPercent,
    thdDb,
    thdReliable,
    thdNote,
    totalHarmonicEnergyPercent,
  };
}
