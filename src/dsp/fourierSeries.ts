import type {FourierCoefficient, FourierSeriesResult, WaveformType} from './types';

export function getAnalyticalCoefficient(
  waveform: WaveformType,
  amplitude: number,
  n: number,
): {an: number; bn: number; amplitude: number} | null {
  if (n < 1) return null;
  switch (waveform) {
    case 'sine':
      return {
        an: 0,
        bn: n === 1 ? amplitude : 0,
        amplitude: n === 1 ? amplitude : 0,
      };
    case 'square': {
      if (n % 2 === 0) return {an: 0, bn: 0, amplitude: 0};
      const bn = (4 * amplitude) / (n * Math.PI);
      return {an: 0, bn, amplitude: Math.abs(bn)};
    }
    case 'triangle': {
      if (n % 2 === 0) return {an: 0, bn: 0, amplitude: 0};
      const k = (n - 1) / 2;
      const sign = k % 2 === 0 ? 1 : -1;
      const bn = (sign * 8 * amplitude) / (Math.PI * Math.PI * n * n);
      return {an: 0, bn, amplitude: Math.abs(bn)};
    }
    case 'sawtooth': {
      const sign = n % 2 === 1 ? 1 : -1;
      const bn = (sign * 2 * amplitude) / (n * Math.PI);
      return {an: 0, bn, amplitude: Math.abs(bn)};
    }
    case 'composite':
    default:
      return null;
  }
}

/**
 * Computes Full-Range Fourier Series coefficients:
 *   x(t) = a0/2 + sum_{n=1..N} [ an cos(n w0 t) + bn sin(n w0 t) ]
 *
 * Uses composite trapezoidal quadrature over an exact integer number of fundamental
 * periods K * T0 fitting inside the sampled signal, with linear boundary interpolation
 * at t = K * T0 so non-integer samples-per-period do not break orthogonality.
 */
export function computeFourierSeries(
  samples: Float64Array,
  sampleRate: number,
  fundamentalFreq: number,
  requestedMaxHarmonics: number,
  options?: {
    waveform?: WaveformType;
    analyticalAmplitude?: number;
    analyticalBaseFreq?: number;
    forceFramePeriod?: boolean;
  },
): FourierSeriesResult {
  const nSamples = samples.length;
  const notes: string[] = [];

  if (nSamples < 4 || sampleRate <= 0) {
    return {
      fundamentalFreq: 0,
      fundamentalPeriod: 0,
      periodsIntegrated: 0,
      integrationDuration: 0,
      isPeriodicExtension: true,
      dcComponent: 0,
      a0: 0,
      maxHarmonicsComputed: 0,
      coefficients: [],
      notes: ['Insufficient samples or invalid sample rate for Fourier integration.'],
    };
  }

  const totalDuration = (nSamples - 1) / sampleRate;
  const safeF0 =
    options?.forceFramePeriod || fundamentalFreq <= 0
      ? 1 / Math.max(totalDuration, 1 / sampleRate)
      : fundamentalFreq;

  const T0 = 1 / safeF0;
  let periodsIntegrated = Math.floor(totalDuration / T0);
  let integrationDuration = periodsIntegrated * T0;
  let isPeriodicExtension = false;

  if (periodsIntegrated < 1 || options?.forceFramePeriod) {
    // Frame is shorter than 1 period of f0, or frame-periodic extension was selected
    periodsIntegrated = 1;
    integrationDuration = totalDuration;
    isPeriodicExtension = true;
    notes.push(
      'Signal frame treated as a single periodic extension T = T_frame (arbitrary real-world audio is non-periodic; coefficients represent the periodic extension of this finite window).',
    );
  } else {
    notes.push(
      `Integrated over K = ${periodsIntegrated} complete fundamental period(s) (T_int = ${integrationDuration.toFixed(6)} s, T0 = ${(T0 * 1000).toFixed(3)} ms) with sub-sample boundary interpolation.`,
    );
  }

  // Determine Nyquist-safe harmonic limit
  const nyquistHarmonicCap = Math.max(1, Math.floor((sampleRate * 0.495) / safeF0));
  const maxHarmonics = Math.max(1, Math.min(requestedMaxHarmonics, nyquistHarmonicCap, 200));

  if (requestedMaxHarmonics > nyquistHarmonicCap) {
    notes.push(
      `Requested ${requestedMaxHarmonics} harmonics exceeds Nyquist limit (fs/2 = ${(sampleRate / 2).toFixed(1)} Hz); capped at ${nyquistHarmonicCap} harmonics.`,
    );
  }

  const dt = 1 / sampleRate;
  // Exact end sample index (float) for integrationDuration
  const endIdxFloat = Math.min(nSamples - 1, integrationDuration * sampleRate);
  const fullEndIdx = Math.floor(endIdxFloat);
  const fracEnd = endIdxFloat - fullEndIdx;

  // Interpolated value at exact t = integrationDuration
  const xEnd =
    fullEndIdx < nSamples - 1
      ? samples[fullEndIdx] + fracEnd * (samples[fullEndIdx + 1] - samples[fullEndIdx])
      : samples[nSamples - 1];
  const tEnd = integrationDuration;

  // Total AC + DC power on the integration window for energy percentage normalization
  let meanVal = 0;
  let intSignal = 0;
  for (let i = 0; i < fullEndIdx; i++) {
    intSignal += 0.5 * (samples[i] + samples[i + 1]) * dt;
  }
  if (fracEnd > 1e-9 && fullEndIdx < nSamples - 1) {
    intSignal += 0.5 * (samples[fullEndIdx] + xEnd) * (fracEnd * dt);
  }

  const a0 = (2 / integrationDuration) * intSignal;
  const dcComponent = a0 / 2;
  meanVal = dcComponent;

  let acEnergy = 0;
  for (let i = 0; i < fullEndIdx; i++) {
    const d0 = samples[i] - meanVal;
    const d1 = samples[i + 1] - meanVal;
    acEnergy += 0.5 * (d0 * d0 + d1 * d1) * dt;
  }
  if (fracEnd > 1e-9 && fullEndIdx < nSamples - 1) {
    const d0 = samples[fullEndIdx] - meanVal;
    const d1 = xEnd - meanVal;
    acEnergy += 0.5 * (d0 * d0 + d1 * d1) * (fracEnd * dt);
  }
  const acMeanPower = acEnergy / integrationDuration;

  const w0 = 2 * Math.PI * safeF0;
  const normFactor = 2 / integrationDuration;
  const coefficients: FourierCoefficient[] = [];

  const canCompareAnalytical =
    options?.waveform &&
    options.waveform !== 'composite' &&
    options.analyticalAmplitude !== undefined &&
    options.analyticalBaseFreq !== undefined &&
    Math.abs(safeF0 - options.analyticalBaseFreq) / Math.max(1, options.analyticalBaseFreq) < 0.02;

  for (let n = 1; n <= maxHarmonics; n++) {
    const nw0 = n * w0;
    let sumCos = 0;
    let sumSin = 0;

    // Composite trapezoidal rule over [0, fullEndIdx * dt]
    let prevCos = samples[0]; // cos(0) = 1
    let prevSin = 0; // sin(0) = 0

    for (let i = 1; i <= fullEndIdx; i++) {
      const t = i * dt;
      const angle = nw0 * t;
      const curCos = samples[i] * Math.cos(angle);
      const curSin = samples[i] * Math.sin(angle);
      sumCos += 0.5 * (prevCos + curCos) * dt;
      sumSin += 0.5 * (prevSin + curSin) * dt;
      prevCos = curCos;
      prevSin = curSin;
    }

    // Sub-sample boundary segment [fullEndIdx * dt, tEnd]
    if (fracEnd > 1e-9 && fullEndIdx < nSamples - 1) {
      const endAngle = nw0 * tEnd;
      const endCos = xEnd * Math.cos(endAngle);
      const endSin = xEnd * Math.sin(endAngle);
      const segDt = fracEnd * dt;
      sumCos += 0.5 * (prevCos + endCos) * segDt;
      sumSin += 0.5 * (prevSin + endSin) * segDt;
    }

    const an = normFactor * sumCos;
    const bn = normFactor * sumSin;
    const amplitude = Math.hypot(an, bn);
    // Convention: an cos(n w0 t) + bn sin(n w0 t) = Cn cos(n w0 t + phi_n), where phi_n = atan2(-bn, an)
    const phaseRad = amplitude > 1e-12 ? Math.atan2(-bn, an) : 0;
    const phaseDeg = (phaseRad * 180) / Math.PI;
    const harmonicPower = 0.5 * amplitude * amplitude;
    const energyPercent = acMeanPower > 1e-15 ? Math.min(100, (harmonicPower / acMeanPower) * 100) : 0;

    const analytical = canCompareAnalytical
      ? getAnalyticalCoefficient(options!.waveform!, options!.analyticalAmplitude!, n)
      : null;

    coefficients.push({
      n,
      frequency: n * safeF0,
      an,
      bn,
      amplitude,
      phaseRad,
      phaseDeg,
      energyPercent,
      analyticalAn: analytical?.an,
      analyticalBn: analytical?.bn,
      analyticalAmplitude: analytical?.amplitude,
    });
  }

  return {
    fundamentalFreq: safeF0,
    fundamentalPeriod: T0,
    periodsIntegrated,
    integrationDuration,
    isPeriodicExtension,
    dcComponent,
    a0,
    maxHarmonicsComputed: maxHarmonics,
    coefficients,
    notes,
  };
}
