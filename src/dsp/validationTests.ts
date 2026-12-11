import {analyzeFFT} from './fftAnalyzer';
import {computeFourierSeries} from './fourierSeries';
import {analyzeHarmonics} from './harmonicAnalyzer';
import {reconstructSignalWithConvergence} from './reconstruction';
import {addCalibratedNoise, computeTimeDomainMetrics, generateWaveform} from './signalGenerator';
import type {ValidationTestResult} from './types';

export function runValidationTestSuite(): ValidationTestResult[] {
  const results: ValidationTestResult[] = [];
  const sampleRate = 16000;
  const duration = 0.25;

  // Test 1: Pure Sine Wave (non-integer samples per period: 16000 / 440 = 36.3636...)
  {
    const f0 = 440;
    const amp = 1.0;
    const {samples} = generateWaveform({waveform: 'sine', sampleRate, duration, amplitude: amp, frequency: f0});
    const fft = analyzeFFT(samples, sampleRate, 'hann');
    const fs = computeFourierSeries(samples, sampleRate, f0, 10, {
      waveform: 'sine',
      analyticalAmplitude: amp,
      analyticalBaseFreq: f0,
    });
    const rec = reconstructSignalWithConvergence(samples, sampleRate, fs, 5);
    const maxErr = Math.max(
      ...fs.coefficients.map((c) =>
        Math.max(
          Math.abs(c.an - (c.analyticalAn ?? 0)),
          Math.abs(c.bn - (c.analyticalBn ?? 0)),
        ),
      ),
    );
    const passed =
      Math.abs(fft.fundamentalFreq - f0) < 1.5 &&
      maxErr < 0.015 &&
      rec.metrics.errorPercent < 1.0;
    results.push({
      id: 'pure-sine',
      name: 'Pure Sine Wave (Non-Integer Period)',
      signalType: '440 Hz · A = 1.0',
      passed,
      expectedF0: f0,
      measuredF0: fft.fundamentalFreq,
      maxCoeffError: maxErr,
      reconstructionErrorPercent: rec.metrics.errorPercent,
      details: `b1 = ${fs.coefficients[0]?.bn.toFixed(4)} (analytical 1.0000), a0/2 = ${fs.dcComponent.toFixed(5)}`,
    });
  }

  // Test 2: Square Wave (odd harmonics 4A/(n*pi))
  {
    const f0 = 200;
    const amp = 1.0;
    const {samples} = generateWaveform({waveform: 'square', sampleRate, duration, amplitude: amp, frequency: f0});
    const fft = analyzeFFT(samples, sampleRate, 'hann');
    const fs = computeFourierSeries(samples, sampleRate, f0, 25, {
      waveform: 'square',
      analyticalAmplitude: amp,
      analyticalBaseFreq: f0,
    });
    const rec = reconstructSignalWithConvergence(samples, sampleRate, fs, 25);
    const maxErr = Math.max(
      ...fs.coefficients.slice(0, 9).map((c) => Math.abs(c.amplitude - (c.analyticalAmplitude ?? 0))),
    );
    const passed =
      Math.abs(fft.fundamentalFreq - f0) < 1.5 &&
      maxErr < 0.04 &&
      rec.metrics.errorPercent < 18.0;
    results.push({
      id: 'square-wave',
      name: 'Square Wave Harmonic Series',
      signalType: '200 Hz · Odd Harmonics 4A/(nπ)',
      passed,
      expectedF0: f0,
      measuredF0: fft.fundamentalFreq,
      maxCoeffError: maxErr,
      reconstructionErrorPercent: rec.metrics.errorPercent,
      details: `C1 = ${fs.coefficients[0]?.amplitude.toFixed(4)} (analytical ${(4 / Math.PI).toFixed(4)}), C3 = ${fs.coefficients[2]?.amplitude.toFixed(4)} (analytical ${(4 / (3 * Math.PI)).toFixed(4)})`,
    });
  }

  // Test 3: Triangle Wave (8A / (pi^2 n^2))
  {
    const f0 = 250;
    const amp = 1.0;
    const {samples} = generateWaveform({waveform: 'triangle', sampleRate, duration, amplitude: amp, frequency: f0});
    const fft = analyzeFFT(samples, sampleRate, 'hann');
    const fs = computeFourierSeries(samples, sampleRate, f0, 15, {
      waveform: 'triangle',
      analyticalAmplitude: amp,
      analyticalBaseFreq: f0,
    });
    const rec = reconstructSignalWithConvergence(samples, sampleRate, fs, 15);
    const maxErr = Math.max(
      ...fs.coefficients.slice(0, 9).map((c) => Math.abs(c.bn - (c.analyticalBn ?? 0))),
    );
    const passed =
      Math.abs(fft.fundamentalFreq - f0) < 1.5 &&
      maxErr < 0.015 &&
      rec.metrics.errorPercent < 1.0;
    results.push({
      id: 'triangle-wave',
      name: 'Triangle Wave Convergence',
      signalType: '250 Hz · 8A/(π²n²) Decay',
      passed,
      expectedF0: f0,
      measuredF0: fft.fundamentalFreq,
      maxCoeffError: maxErr,
      reconstructionErrorPercent: rec.metrics.errorPercent,
      details: `b1 = ${fs.coefficients[0]?.bn.toFixed(4)} (analytical ${(8 / (Math.PI * Math.PI)).toFixed(4)}), b3 = ${fs.coefficients[2]?.bn.toFixed(4)} (analytical ${(-8 / (9 * Math.PI * Math.PI)).toFixed(4)})`,
    });
  }

  // Test 4: Sawtooth Wave (2A / (n*pi))
  {
    const f0 = 200;
    const amp = 1.0;
    const {samples} = generateWaveform({waveform: 'sawtooth', sampleRate, duration, amplitude: amp, frequency: f0});
    const fft = analyzeFFT(samples, sampleRate, 'hann');
    const fs = computeFourierSeries(samples, sampleRate, f0, 25, {
      waveform: 'sawtooth',
      analyticalAmplitude: amp,
      analyticalBaseFreq: f0,
    });
    const rec = reconstructSignalWithConvergence(samples, sampleRate, fs, 25);
    const maxErr = Math.max(
      ...fs.coefficients.slice(0, 9).map((c) => Math.abs(c.amplitude - (c.analyticalAmplitude ?? 0))),
    );
    const passed =
      Math.abs(fft.fundamentalFreq - f0) < 1.5 &&
      maxErr < 0.04 &&
      rec.metrics.errorPercent < 20.0;
    results.push({
      id: 'sawtooth-wave',
      name: 'Sawtooth Wave Full-Range Spectrum',
      signalType: '200 Hz · All Harmonics 2A/(nπ)',
      passed,
      expectedF0: f0,
      measuredF0: fft.fundamentalFreq,
      maxCoeffError: maxErr,
      reconstructionErrorPercent: rec.metrics.errorPercent,
      details: `C1 = ${fs.coefficients[0]?.amplitude.toFixed(4)} (analytical ${(2 / Math.PI).toFixed(4)}), C2 = ${fs.coefficients[1]?.amplitude.toFixed(4)} (analytical ${(1 / Math.PI).toFixed(4)})`,
    });
  }

  // Test 5: Composite Multi-Frequency Signal (300 Hz + 600 Hz + 900 Hz)
  {
    const f0 = 300;
    const {samples} = generateWaveform({
      waveform: 'composite',
      sampleRate,
      duration,
      amplitude: 1,
      frequency: f0,
      compositeComponents: [
        {id: '1', frequency: 300, amplitude: 1.0, phaseDeg: 0},
        {id: '2', frequency: 600, amplitude: 0.5, phaseDeg: 0},
        {id: '3', frequency: 900, amplitude: 0.25, phaseDeg: 0},
      ],
    });
    const fft = analyzeFFT(samples, sampleRate, 'hann');
    const fs = computeFourierSeries(samples, sampleRate, f0, 10);
    const metrics = computeTimeDomainMetrics(samples, sampleRate);
    const harm = analyzeHarmonics(fs, fft, metrics.rms);
    const rec = reconstructSignalWithConvergence(samples, sampleRate, fs, 5);
    const e1 = Math.abs((fs.coefficients[0]?.amplitude ?? 0) - 1.0);
    const e2 = Math.abs((fs.coefficients[1]?.amplitude ?? 0) - 0.5);
    const e3 = Math.abs((fs.coefficients[2]?.amplitude ?? 0) - 0.25);
    const maxErr = Math.max(e1, e2, e3);
    const expectedThd = (Math.hypot(0.5, 0.25) / 1.0) * 100;
    const passed =
      Math.abs(fft.fundamentalFreq - f0) < 2.0 &&
      maxErr < 0.015 &&
      harm.thdPercent !== null &&
      Math.abs(harm.thdPercent - expectedThd) < 1.5 &&
      rec.metrics.errorPercent < 1.0;
    results.push({
      id: 'composite-signal',
      name: 'Composite Multi-Frequency & THD',
      signalType: '300 Hz (1.0) + 600 Hz (0.5) + 900 Hz (0.25)',
      passed,
      expectedF0: f0,
      measuredF0: fft.fundamentalFreq,
      maxCoeffError: maxErr,
      reconstructionErrorPercent: rec.metrics.errorPercent,
      details: `Measured THD = ${harm.thdPercent?.toFixed(2)}% (expected ${expectedThd.toFixed(2)}%)`,
    });
  }

  // Test 6: Noisy Sine Wave (SNR = 15 dB)
  {
    const f0 = 350;
    const {samples: clean} = generateWaveform({
      waveform: 'sine',
      sampleRate,
      duration,
      amplitude: 1.0,
      frequency: f0,
    });
    const noisy = addCalibratedNoise(clean, sampleRate, {
      noiseEnabled: true,
      noiseSnrDb: 15,
      interferenceEnabled: false,
      interferenceFreq: 60,
      interferenceAmp: 0,
      seed: 777,
    });
    const fft = analyzeFFT(noisy, sampleRate, 'hann');
    const fs = computeFourierSeries(noisy, sampleRate, fft.fundamentalFreq, 10);
    const rec = reconstructSignalWithConvergence(noisy, sampleRate, fs, 1);
    const coeffErr = Math.abs((fs.coefficients[0]?.amplitude ?? 0) - 1.0);
    const passed = Math.abs(fft.fundamentalFreq - f0) < 3.0 && coeffErr < 0.08;
    results.push({
      id: 'noisy-sine',
      name: 'Noisy Sine Wave Robustness (15 dB SNR)',
      signalType: '350 Hz + Additive Gaussian Noise',
      passed,
      expectedF0: f0,
      measuredF0: fft.fundamentalFreq,
      maxCoeffError: coeffErr,
      reconstructionErrorPercent: rec.metrics.errorPercent,
      details: `Extracted C1 = ${fs.coefficients[0]?.amplitude.toFixed(4)} despite 15 dB broadband noise`,
    });
  }

  return results;
}
