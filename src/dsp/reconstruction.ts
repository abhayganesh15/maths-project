import type {
  ConvergencePoint,
  FourierSeriesResult,
  ReconstructionMetrics,
  ReconstructionResult,
} from './types';

export function synthesizeFourierSignal(
  fourier: FourierSeriesResult,
  sampleCount: number,
  sampleRate: number,
  harmonicsUsed: number,
): Float64Array {
  const out = new Float64Array(sampleCount);
  if (sampleCount === 0 || sampleRate <= 0) return out;

  const limit = Math.max(0, Math.min(harmonicsUsed, fourier.coefficients.length));
  const w0 = 2 * Math.PI * fourier.fundamentalFreq;
  const dc = fourier.dcComponent;

  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleRate;
    let sum = dc;
    for (let k = 0; k < limit; k++) {
      const c = fourier.coefficients[k];
      const angle = c.n * w0 * t;
      sum += c.an * Math.cos(angle) + c.bn * Math.sin(angle);
    }
    out[i] = sum;
  }

  return out;
}

export function computeReconstructionMetrics(
  original: Float64Array,
  reconstructed: Float64Array,
  harmonicsUsed: number,
): ReconstructionMetrics {
  const n = Math.min(original.length, reconstructed.length);
  if (n === 0) {
    return {
      harmonicsUsed,
      mse: 0,
      rmse: 0,
      errorPercent: 0,
      maxAbsError: 0,
      rSquared: 1,
    };
  }

  let sqErrSum = 0;
  let origSqSum = 0;
  let maxAbsError = 0;
  let meanOrig = 0;
  for (let i = 0; i < n; i++) meanOrig += original[i];
  meanOrig /= n;

  let ssTot = 0;
  for (let i = 0; i < n; i++) {
    const err = original[i] - reconstructed[i];
    const absErr = Math.abs(err);
    if (absErr > maxAbsError) maxAbsError = absErr;
    sqErrSum += err * err;
    origSqSum += original[i] * original[i];
    const dev = original[i] - meanOrig;
    ssTot += dev * dev;
  }

  const mse = sqErrSum / n;
  const rmse = Math.sqrt(mse);
  const errorPercent =
    origSqSum > 1e-15 ? Math.min(999, (Math.sqrt(sqErrSum) / Math.sqrt(origSqSum)) * 100) : 0;
  const rSquared = ssTot > 1e-15 ? Math.max(-1, 1 - sqErrSum / ssTot) : 1;

  return {
    harmonicsUsed,
    mse,
    rmse,
    errorPercent,
    maxAbsError,
    rSquared,
  };
}

export function reconstructSignalWithConvergence(
  original: Float64Array,
  sampleRate: number,
  fourier: FourierSeriesResult,
  selectedHarmonics: number,
): ReconstructionResult {
  const n = original.length;
  const maxAvail = fourier.coefficients.length;
  const targetN = Math.max(1, Math.min(selectedHarmonics, maxAvail));

  const reconstructed = synthesizeFourierSignal(fourier, n, sampleRate, targetN);
  const residual = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    residual[i] = original[i] - reconstructed[i];
  }

  const metrics = computeReconstructionMetrics(original, reconstructed, targetN);

  const presetSteps = [1, 3, 5, 10, 20, maxAvail];
  const uniqueSteps = Array.from(
    new Set(presetSteps.filter((s) => s >= 1 && s <= maxAvail)),
  ).sort((a, b) => a - b);

  const convergence: ConvergencePoint[] = uniqueSteps.map((k) => {
    const recK = synthesizeFourierSignal(fourier, n, sampleRate, k);
    const mK = computeReconstructionMetrics(original, recK, k);
    return {
      harmonics: k,
      label: k === maxAvail ? `All (${k})` : `${k}H`,
      mse: mK.mse,
      rmse: mK.rmse,
      errorPercent: mK.errorPercent,
    };
  });

  return {
    reconstructed,
    residual,
    metrics,
    convergence,
  };
}
