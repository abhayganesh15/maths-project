import type {CompositeComponent, TimeDomainMetrics, WaveformType} from './types';

export function computeTimeDomainMetrics(
  samples: Float64Array,
  sampleRate: number,
): TimeDomainMetrics {
  const n = samples.length;
  if (n === 0 || sampleRate <= 0) {
    return {
      sampleCount: 0,
      sampleRate,
      duration: 0,
      maxAmplitude: 0,
      minAmplitude: 0,
      peakToPeak: 0,
      rms: 0,
      mean: 0,
      crestFactor: 0,
      totalEnergy: 0,
      isSilent: true,
    };
  }

  let minVal = Infinity;
  let maxVal = -Infinity;
  let sum = 0;
  let sumSq = 0;

  for (let i = 0; i < n; i++) {
    const v = Number.isFinite(samples[i]) ? samples[i] : 0;
    if (v < minVal) minVal = v;
    if (v > maxVal) maxVal = v;
    sum += v;
    sumSq += v * v;
  }

  const mean = sum / n;
  const rms = Math.sqrt(sumSq / n);
  const peakAbs = Math.max(Math.abs(maxVal), Math.abs(minVal));
  const crestFactor = rms > 1e-12 ? peakAbs / rms : 0;
  const duration = n / sampleRate;
  const isSilent = rms < 1e-7;

  return {
    sampleCount: n,
    sampleRate,
    duration,
    maxAmplitude: maxVal,
    minAmplitude: minVal,
    peakToPeak: maxVal - minVal,
    rms,
    mean,
    crestFactor,
    totalEnergy: sumSq / sampleRate,
    isSilent,
  };
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function generateWaveform(options: {
  waveform: WaveformType;
  sampleRate: number;
  duration: number;
  amplitude: number;
  frequency: number;
  compositeComponents?: CompositeComponent[];
}): {samples: Float64Array; time: Float64Array} {
  const sr = Math.max(100, Math.round(options.sampleRate));
  const dur = Math.max(0.01, options.duration);
  const numSamples = Math.max(16, Math.round(sr * dur));
  const samples = new Float64Array(numSamples);
  const time = new Float64Array(numSamples);
  const amp = options.amplitude;
  const f0 = Math.max(0.1, options.frequency);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sr;
    time[i] = t;
    const phase = f0 * t;
    const frac = phase - Math.floor(phase); // [0, 1)

    let val = 0;
    switch (options.waveform) {
      case 'sine':
        val = amp * Math.sin(2 * Math.PI * f0 * t);
        break;
      case 'square': {
        const s = Math.sin(2 * Math.PI * f0 * t);
        val = s >= 0 ? amp : -amp;
        break;
      }
      case 'triangle':
        // Exact odd-symmetric triangle wave: 2/pi * arcsin(sin(2*pi*f0*t))
        val = ((2 * amp) / Math.PI) * Math.asin(Math.sin(2 * Math.PI * f0 * t));
        break;
      case 'sawtooth':
        // Centered rising sawtooth: 2 * ((f0*t + 0.5) mod 1) - 1
        {
          const shifted = phase + 0.5;
          const sawFrac = shifted - Math.floor(shifted);
          val = amp * (2 * sawFrac - 1);
        }
        break;
      case 'composite': {
        const comps = options.compositeComponents ?? [];
        for (const c of comps) {
          val += c.amplitude * Math.sin(2 * Math.PI * c.frequency * t + (c.phaseDeg * Math.PI) / 180);
        }
        break;
      }
      default:
        val = amp * Math.sin(2 * Math.PI * f0 * t);
    }

    // Avoid unused variable warning on frac
    if (frac < 0) val = 0;
    samples[i] = val;
  }

  return {samples, time};
}

export function addCalibratedNoise(
  cleanSamples: Float64Array,
  sampleRate: number,
  options: {
    noiseEnabled: boolean;
    noiseSnrDb: number;
    interferenceEnabled: boolean;
    interferenceFreq: number;
    interferenceAmp: number;
    seed?: number;
  },
): Float64Array {
  const n = cleanSamples.length;
  const out = new Float64Array(cleanSamples);

  if (!options.noiseEnabled && !options.interferenceEnabled) {
    return out;
  }

  let signalPower = 0;
  for (let i = 0; i < n; i++) {
    signalPower += cleanSamples[i] * cleanSamples[i];
  }
  signalPower /= Math.max(1, n);

  const rand = seededRandom(options.seed ?? 4219);

  if (options.noiseEnabled) {
    const snrLinear = Math.pow(10, options.noiseSnrDb / 10);
    const targetNoisePower = signalPower > 1e-12 ? signalPower / snrLinear : 0.01;
    const noiseStd = Math.sqrt(targetNoisePower);

    for (let i = 0; i < n; i += 2) {
      const u1 = Math.max(1e-12, rand());
      const u2 = rand();
      const mag = noiseStd * Math.sqrt(-2.0 * Math.log(u1));
      const z0 = mag * Math.cos(2.0 * Math.PI * u2);
      const z1 = mag * Math.sin(2.0 * Math.PI * u2);
      out[i] += z0;
      if (i + 1 < n) {
        out[i + 1] += z1;
      }
    }
  }

  if (options.interferenceEnabled && options.interferenceAmp > 0 && options.interferenceFreq > 0) {
    for (let i = 0; i < n; i++) {
      const t = i / sampleRate;
      out[i] += options.interferenceAmp * Math.sin(2 * Math.PI * options.interferenceFreq * t);
    }
  }

  return out;
}
