export type WaveformType = 'sine' | 'square' | 'triangle' | 'sawtooth' | 'composite';
export type WindowType = 'hann' | 'hamming' | 'blackman' | 'rectangular';
export type InputSourceType = 'generator' | 'file' | 'microphone';

export interface CompositeComponent {
  id: string;
  frequency: number;
  amplitude: number;
  phaseDeg: number;
}

export interface SignalConfig {
  source: InputSourceType;
  label: string;
  sampleRate: number;
  duration: number;
  waveform: WaveformType;
  amplitude: number;
  frequency: number;
  compositeComponents: CompositeComponent[];
  noiseEnabled: boolean;
  noiseSnrDb: number;
  interferenceEnabled: boolean;
  interferenceFreq: number;
  interferenceAmp: number;
}

export interface TimeDomainMetrics {
  sampleCount: number;
  sampleRate: number;
  duration: number;
  maxAmplitude: number;
  minAmplitude: number;
  peakToPeak: number;
  rms: number;
  mean: number;
  crestFactor: number;
  totalEnergy: number;
  isSilent: boolean;
}

export interface FourierCoefficient {
  n: number;
  frequency: number;
  an: number;
  bn: number;
  amplitude: number;
  phaseRad: number;
  phaseDeg: number;
  energyPercent: number;
  analyticalAn?: number;
  analyticalBn?: number;
  analyticalAmplitude?: number;
}

export interface FourierSeriesResult {
  fundamentalFreq: number;
  fundamentalPeriod: number;
  periodsIntegrated: number;
  integrationDuration: number;
  isPeriodicExtension: boolean;
  dcComponent: number; // a0 / 2
  a0: number;
  maxHarmonicsComputed: number;
  coefficients: FourierCoefficient[];
  notes: string[];
}

export interface FrequencyPeak {
  frequency: number;
  magnitude: number;
  magnitudeDb: number;
  binIndex: number;
  isHarmonic: boolean;
  harmonicNumber: number | null;
}

export interface FFTAnalysisResult {
  frequencies: Float64Array;
  magnitudes: Float64Array;
  magnitudesDb: Float64Array;
  fftSize: number;
  frequencyResolution: number;
  windowType: WindowType;
  fundamentalFreq: number;
  fundamentalConfidence: number;
  dominantFrequencies: FrequencyPeak[];
  allPeaks: FrequencyPeak[];
  nyquistFreq: number;
}

export interface HarmonicInfo {
  n: number;
  frequency: number;
  amplitude: number;
  amplitudeDb: number;
  phaseRad: number;
  phaseDeg: number;
  energyPercent: number;
  fftMatchedMagnitude: number | null;
}

export interface HarmonicAnalysisResult {
  fundamentalFreq: number;
  fundamentalAmplitude: number;
  harmonics: HarmonicInfo[];
  detectedHarmonicCount: number;
  thdPercent: number | null;
  thdDb: number | null;
  thdReliable: boolean;
  thdNote: string;
  totalHarmonicEnergyPercent: number;
}

export interface ReconstructionMetrics {
  harmonicsUsed: number;
  mse: number;
  rmse: number;
  errorPercent: number;
  maxAbsError: number;
  rSquared: number;
}

export interface ConvergencePoint {
  harmonics: number;
  label: string;
  mse: number;
  rmse: number;
  errorPercent: number;
}

export interface ReconstructionResult {
  reconstructed: Float64Array;
  residual: Float64Array;
  metrics: ReconstructionMetrics;
  convergence: ConvergencePoint[];
}

export interface NoiseAnalysisResult {
  estimatedSnrDb: number | null;
  sinadDb: number | null;
  noiseFloorDb: number;
  noiseRmsEstimate: number;
  signalPower: number;
  noisePower: number;
  nonHarmonicPeaks: FrequencyPeak[];
  summary: string;
}

export interface ValidationTestResult {
  id: string;
  name: string;
  signalType: string;
  passed: boolean;
  expectedF0: number;
  measuredF0: number;
  maxCoeffError: number;
  reconstructionErrorPercent: number;
  details: string;
}
