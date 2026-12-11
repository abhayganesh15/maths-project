import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Activity,
  BarChart3,
  FileSpreadsheet,
  GitCompare,
  Home,
  Menu,
  Mic,
  Radio,
  ShieldAlert,
  Sigma,
  X,
} from 'lucide-react';
import {AudioPlaybackController} from './audio/audioEngine';
import {PlaybackBar} from './components/PlaybackBar';
import {AudioInputView} from './components/views/AudioInputView';
import {FourierSeriesView} from './components/views/FourierSeriesView';
import {HarmonicsView} from './components/views/HarmonicsView';
import {NoiseAnalysisView} from './components/views/NoiseAnalysisView';
import {OverviewView} from './components/views/OverviewView';
import {ReconstructionView} from './components/views/ReconstructionView';
import {ReportsView} from './components/views/ReportsView';
import {SpectrumView} from './components/views/SpectrumView';
import {TimeDomainView} from './components/views/TimeDomainView';
import {analyzeFFT} from './dsp/fftAnalyzer';
import {computeFourierSeries} from './dsp/fourierSeries';
import {analyzeHarmonics} from './dsp/harmonicAnalyzer';
import {analyzeNoiseAndDistortion} from './dsp/noiseAnalysis';
import {reconstructSignalWithConvergence} from './dsp/reconstruction';
import {
  addCalibratedNoise,
  computeTimeDomainMetrics,
  generateWaveform,
} from './dsp/signalGenerator';
import type {SignalConfig, WindowType} from './dsp/types';

type NavId =
  | 'overview'
  | 'input'
  | 'time-domain'
  | 'fourier-series'
  | 'spectrum'
  | 'harmonics'
  | 'reconstruction'
  | 'noise'
  | 'reports';

const NAV_ITEMS: Array<{id: NavId; label: string; icon: React.ComponentType<{className?: string}>}> = [
  {id: 'overview', label: 'Home / Overview', icon: Home},
  {id: 'input', label: 'Audio Input', icon: Mic},
  {id: 'time-domain', label: 'Time-Domain Analysis', icon: Activity},
  {id: 'fourier-series', label: 'Fourier Series Analysis', icon: Sigma},
  {id: 'spectrum', label: 'FFT Spectrum Analyzer', icon: Radio},
  {id: 'harmonics', label: 'Harmonic Analysis', icon: BarChart3},
  {id: 'reconstruction', label: 'Signal Reconstruction', icon: GitCompare},
  {id: 'noise', label: 'Noise Analysis', icon: ShieldAlert},
  {id: 'reports', label: 'Reports and Export', icon: FileSpreadsheet},
];

const INITIAL_CONFIG: SignalConfig = {
  source: 'generator',
  label: 'Square (220 Hz)',
  sampleRate: 16000,
  duration: 0.4,
  waveform: 'square',
  amplitude: 0.8,
  frequency: 220,
  compositeComponents: [
    {id: 'c1', frequency: 300, amplitude: 0.7, phaseDeg: 0},
    {id: 'c2', frequency: 600, amplitude: 0.35, phaseDeg: 0},
    {id: 'c3', frequency: 900, amplitude: 0.18, phaseDeg: 0},
  ],
  noiseEnabled: false,
  noiseSnrDb: 20,
  interferenceEnabled: false,
  interferenceFreq: 60,
  interferenceAmp: 0.25,
};

export default function App() {
  const [activeNav, setActiveNav] = useState<NavId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [config, setConfig] = useState<SignalConfig>(INITIAL_CONFIG);
  const [externalSignal, setExternalSignal] = useState<{
    samples: Float64Array;
    sampleRate: number;
  } | null>(null);

  // Analysis settings
  const [windowType, setWindowType] = useState<WindowType>('hann');
  const [fftSizeSetting, setFftSizeSetting] = useState<number | 'auto'>('auto');
  const [maxHarmonicsRequested, setMaxHarmonicsRequested] = useState<number>(25);
  const [periodMode, setPeriodMode] = useState<'auto' | 'manual' | 'frame'>('auto');
  const [manualF0, setManualF0] = useState<number>(220);
  const [selectedReconstructionHarmonics, setSelectedReconstructionHarmonics] = useState<number>(10);

  // Playback state
  const playbackRef = useRef<AudioPlaybackController | null>(null);
  const [playbackState, setPlaybackState] = useState<{
    activeTrack: 'original' | 'reconstructed' | null;
    isPlaying: boolean;
    currentTime: number;
    totalDuration: number;
  }>({
    activeTrack: null,
    isPlaying: false,
    currentTime: 0,
    totalDuration: 0,
  });

  useEffect(() => {
    playbackRef.current = new AudioPlaybackController();
    return () => {
      playbackRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (!playbackState.isPlaying) return;
    const timer = window.setInterval(() => {
      if (!playbackRef.current) return;
      const p = playbackRef.current.getProgress();
      setPlaybackState((prev) => ({
        ...prev,
        isPlaying: p.isPlaying,
        currentTime: p.currentTime,
        totalDuration: p.totalDuration,
      }));
    }, 60);
    return () => window.clearInterval(timer);
  }, [playbackState.isPlaying]);

  // 1. Clean Signal Generation or External PCM
  const {cleanSamples, activeSampleRate} = useMemo(() => {
    if (config.source !== 'generator' && externalSignal) {
      return {
        cleanSamples: externalSignal.samples,
        activeSampleRate: externalSignal.sampleRate,
      };
    }
    const {samples} = generateWaveform({
      waveform: config.waveform,
      sampleRate: config.sampleRate,
      duration: config.duration,
      amplitude: config.amplitude,
      frequency: config.frequency,
      compositeComponents: config.compositeComponents,
    });
    return {cleanSamples: samples, activeSampleRate: config.sampleRate};
  }, [config, externalSignal]);

  // 2. Apply optional simulated noise & tonal interference
  const activeSamples = useMemo(() => {
    return addCalibratedNoise(cleanSamples, activeSampleRate, {
      noiseEnabled: config.noiseEnabled,
      noiseSnrDb: config.noiseSnrDb,
      interferenceEnabled: config.interferenceEnabled,
      interferenceFreq: config.interferenceFreq,
      interferenceAmp: config.interferenceAmp,
    });
  }, [
    cleanSamples,
    activeSampleRate,
    config.noiseEnabled,
    config.noiseSnrDb,
    config.interferenceEnabled,
    config.interferenceFreq,
    config.interferenceAmp,
  ]);

  // 3. Time-Domain Metrics
  const timeMetrics = useMemo(
    () => computeTimeDomainMetrics(activeSamples, activeSampleRate),
    [activeSamples, activeSampleRate],
  );

  // 4. FFT Spectrum Analysis
  const fftResult = useMemo(
    () => analyzeFFT(activeSamples, activeSampleRate, windowType, fftSizeSetting),
    [activeSamples, activeSampleRate, windowType, fftSizeSetting],
  );

  // 5. Full-Range Fourier Series Analysis
  const targetFourierF0 = useMemo(() => {
    if (periodMode === 'manual') return manualF0;
    if (periodMode === 'frame') return 0;
    if (
      config.source === 'generator' &&
      config.waveform !== 'composite' &&
      !config.noiseEnabled &&
      !config.interferenceEnabled
    ) {
      // Auto mode still verifies via FFT, falling back cleanly if close
      return fftResult.fundamentalFreq > 1 ? fftResult.fundamentalFreq : config.frequency;
    }
    return fftResult.fundamentalFreq;
  }, [
    periodMode,
    manualF0,
    config.source,
    config.waveform,
    config.frequency,
    config.noiseEnabled,
    config.interferenceEnabled,
    fftResult.fundamentalFreq,
  ]);

  const fourierResult = useMemo(
    () =>
      computeFourierSeries(
        activeSamples,
        activeSampleRate,
        targetFourierF0,
        maxHarmonicsRequested,
        {
          waveform:
            config.source === 'generator' && !config.noiseEnabled && !config.interferenceEnabled
              ? config.waveform
              : undefined,
          analyticalAmplitude: config.amplitude,
          analyticalBaseFreq: config.frequency,
          forceFramePeriod: periodMode === 'frame',
        },
      ),
    [
      activeSamples,
      activeSampleRate,
      targetFourierF0,
      maxHarmonicsRequested,
      config.source,
      config.noiseEnabled,
      config.interferenceEnabled,
      config.waveform,
      config.amplitude,
      config.frequency,
      periodMode,
    ],
  );

  // 6. Harmonic Analysis
  const harmonicResult = useMemo(
    () => analyzeHarmonics(fourierResult, fftResult, timeMetrics.rms),
    [fourierResult, fftResult, timeMetrics.rms],
  );

  // 7. Signal Reconstruction
  const reconstructionResult = useMemo(
    () =>
      reconstructSignalWithConvergence(
        activeSamples,
        activeSampleRate,
        fourierResult,
        selectedReconstructionHarmonics,
      ),
    [activeSamples, activeSampleRate, fourierResult, selectedReconstructionHarmonics],
  );

  // 8. Noise & Distortion Analysis
  const noiseResult = useMemo(
    () => analyzeNoiseAndDistortion(activeSamples, fftResult, fourierResult),
    [activeSamples, fftResult, fourierResult],
  );

  // Playback Handlers
  const handlePlay = (track: 'original' | 'reconstructed') => {
    if (!playbackRef.current) return;
    const buf = track === 'original' ? activeSamples : reconstructionResult.reconstructed;
    const totalDur = buf.length / activeSampleRate;
    setPlaybackState({
      activeTrack: track,
      isPlaying: true,
      currentTime: 0,
      totalDuration: totalDur,
    });
    playbackRef.current.play(buf, activeSampleRate, () => {
      setPlaybackState((prev) => ({
        ...prev,
        isPlaying: false,
        currentTime: 0,
      }));
    });
  };

  const handlePauseOrResume = () => {
    if (!playbackRef.current) return;
    if (playbackState.isPlaying) {
      const t = playbackRef.current.pause();
      setPlaybackState((prev) => ({...prev, isPlaying: false, currentTime: t}));
    } else if (playbackState.activeTrack) {
      playbackRef.current.resume(() => {
        setPlaybackState((prev) => ({...prev, isPlaying: false, currentTime: 0}));
      });
      setPlaybackState((prev) => ({...prev, isPlaying: true}));
    }
  };

  const handleStop = () => {
    playbackRef.current?.stop();
    setPlaybackState({
      activeTrack: null,
      isPlaying: false,
      currentTime: 0,
      totalDuration: 0,
    });
  };

  const handleApplyPreset = (presetId: string) => {
    handleStop();
    setExternalSignal(null);
    setPeriodMode('auto');

    switch (presetId) {
      case 'sine-440':
        setConfig((prev) => ({
          ...prev,
          source: 'generator',
          waveform: 'sine',
          frequency: 440,
          amplitude: 0.85,
          sampleRate: 16000,
          duration: 0.35,
          noiseEnabled: false,
          interferenceEnabled: false,
          label: 'Sine (440 Hz)',
        }));
        setSelectedReconstructionHarmonics(1);
        break;
      case 'square-220':
        setConfig((prev) => ({
          ...prev,
          source: 'generator',
          waveform: 'square',
          frequency: 220,
          amplitude: 0.8,
          sampleRate: 16000,
          duration: 0.4,
          noiseEnabled: false,
          interferenceEnabled: false,
          label: 'Square (220 Hz)',
        }));
        setSelectedReconstructionHarmonics(10);
        break;
      case 'triangle-250':
        setConfig((prev) => ({
          ...prev,
          source: 'generator',
          waveform: 'triangle',
          frequency: 250,
          amplitude: 0.9,
          sampleRate: 16000,
          duration: 0.4,
          noiseEnabled: false,
          interferenceEnabled: false,
          label: 'Triangle (250 Hz)',
        }));
        setSelectedReconstructionHarmonics(5);
        break;
      case 'sawtooth-200':
        setConfig((prev) => ({
          ...prev,
          source: 'generator',
          waveform: 'sawtooth',
          frequency: 200,
          amplitude: 0.8,
          sampleRate: 16000,
          duration: 0.4,
          noiseEnabled: false,
          interferenceEnabled: false,
          label: 'Sawtooth (200 Hz)',
        }));
        setSelectedReconstructionHarmonics(10);
        break;
      case 'composite-chord':
        setConfig((prev) => ({
          ...prev,
          source: 'generator',
          waveform: 'composite',
          frequency: 300,
          sampleRate: 16000,
          duration: 0.4,
          compositeComponents: [
            {id: 'c1', frequency: 300, amplitude: 0.75, phaseDeg: 0},
            {id: 'c2', frequency: 600, amplitude: 0.4, phaseDeg: 0},
            {id: 'c3', frequency: 900, amplitude: 0.2, phaseDeg: 0},
          ],
          noiseEnabled: false,
          interferenceEnabled: false,
          label: 'Composite (300+600+900 Hz)',
        }));
        setSelectedReconstructionHarmonics(5);
        break;
      case 'noisy-hum':
        setConfig((prev) => ({
          ...prev,
          source: 'generator',
          waveform: 'sine',
          frequency: 440,
          amplitude: 0.8,
          sampleRate: 16000,
          duration: 0.4,
          noiseEnabled: true,
          noiseSnrDb: 18,
          interferenceEnabled: true,
          interferenceFreq: 60,
          interferenceAmp: 0.25,
          label: 'Noisy Sine (440 Hz + 60 Hz Hum)',
        }));
        setSelectedReconstructionHarmonics(3);
        break;
    }
  };

  const handleLoadExternalSamples = (
    samples: Float64Array,
    sampleRate: number,
    label: string,
    source: 'file' | 'microphone',
  ) => {
    handleStop();
    setExternalSignal({samples, sampleRate});
    setConfig((prev) => ({
      ...prev,
      source,
      label,
      sampleRate,
      duration: samples.length / sampleRate,
      noiseEnabled: false,
      interferenceEnabled: false,
    }));
    setPeriodMode('auto');
  };

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 flex flex-col lg:flex-row">
      {/* Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0B0F17] border-r border-slate-800 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold tracking-tight text-slate-100 whitespace-nowrap">
              Fourier Signal Lab
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Full-Range DSP Analyzer</p>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveNav(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded transition-colors text-left ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Instrument Telemetry Summary */}
        <div className="p-4 border-t border-slate-800 bg-[#07090E] text-xs font-mono space-y-1.5">
          <div className="flex justify-between">
            <span className="text-slate-500">f₀</span>
            <span className="text-amber-400">{fourierResult.fundamentalFreq.toFixed(2)} Hz</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">fₛ</span>
            <span className="text-slate-200">{activeSampleRate.toLocaleString()} Hz</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">RMS</span>
            <span className="text-cyan-400">{timeMetrics.rms.toFixed(4)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">THD</span>
            <span className="text-slate-200">
              {harmonicResult.thdPercent !== null ? `${harmonicResult.thdPercent.toFixed(2)}%` : 'N/A'}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Top Telemetry Ribbon */}
        <header className="h-12 bg-[#0B0F17] border-b border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-300 hover:text-white border border-slate-800 rounded"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-xs font-medium text-slate-200 truncate">
              {NAV_ITEMS.find((n) => n.id === activeNav)?.label}
            </span>
            <span className="text-slate-600 hidden sm:inline">·</span>
            <span className="text-xs font-mono text-cyan-400 truncate hidden sm:inline">
              {config.label}
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono text-slate-400 shrink-0">
            <span className="hidden md:inline">
              {timeMetrics.sampleRate} Hz · {timeMetrics.sampleCount} samples
            </span>
            <button
              type="button"
              onClick={() => setActiveNav('reports')}
              className="px-3 py-1.5 text-xs font-sans font-medium text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded transition-colors whitespace-nowrap"
            >
              Export Report
            </button>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 p-4 lg:p-6 overflow-y-auto">
          <div className="max-w-7xl mx-auto">
            {activeNav === 'overview' && (
              <OverviewView
                config={config}
                samples={activeSamples}
                timeMetrics={timeMetrics}
                fourier={fourierResult}
                fft={fftResult}
                harmonics={harmonicResult}
                reconstruction={reconstructionResult}
                onApplyPreset={handleApplyPreset}
                onNavigate={(tab) => setActiveNav(tab as NavId)}
                onPlayOriginal={() => handlePlay('original')}
              />
            )}

            {activeNav === 'input' && (
              <AudioInputView
                config={config}
                onUpdateConfig={(updater) => {
                  setExternalSignal(null);
                  setConfig(updater);
                }}
                onLoadExternalSamples={handleLoadExternalSamples}
              />
            )}

            {activeNav === 'time-domain' && (
              <TimeDomainView
                config={config}
                samples={activeSamples}
                metrics={timeMetrics}
                fundamentalFreq={fourierResult.fundamentalFreq}
              />
            )}

            {activeNav === 'fourier-series' && (
              <FourierSeriesView
                fourier={fourierResult}
                detectedF0={fftResult.fundamentalFreq}
                maxHarmonicsRequested={maxHarmonicsRequested}
                onChangeMaxHarmonics={setMaxHarmonicsRequested}
                periodMode={periodMode}
                manualF0={manualF0}
                onChangePeriodMode={setPeriodMode}
                onChangeManualF0={setManualF0}
              />
            )}

            {activeNav === 'spectrum' && (
              <SpectrumView
                fft={fftResult}
                windowType={windowType}
                fftSizeSetting={fftSizeSetting}
                onChangeWindow={setWindowType}
                onChangeFftSize={setFftSizeSetting}
              />
            )}

            {activeNav === 'harmonics' && (
              <HarmonicsView harmonics={harmonicResult} fourier={fourierResult} />
            )}

            {activeNav === 'reconstruction' && (
              <ReconstructionView
                original={activeSamples}
                sampleRate={activeSampleRate}
                fourier={fourierResult}
                reconstruction={reconstructionResult}
                selectedHarmonics={selectedReconstructionHarmonics}
                onChangeSelectedHarmonics={setSelectedReconstructionHarmonics}
                onPlayOriginal={() => handlePlay('original')}
                onPlayReconstructed={() => handlePlay('reconstructed')}
              />
            )}

            {activeNav === 'noise' && (
              <NoiseAnalysisView
                config={config}
                cleanSamples={cleanSamples}
                activeSamples={activeSamples}
                sampleRate={activeSampleRate}
                fft={fftResult}
                harmonics={harmonicResult}
                noise={noiseResult}
                onUpdateConfig={setConfig}
              />
            )}

            {activeNav === 'reports' && (
              <ReportsView
                bundle={{
                  config,
                  samples: activeSamples,
                  timeMetrics,
                  fourier: fourierResult,
                  fft: fftResult,
                  harmonics: harmonicResult,
                  reconstruction: reconstructionResult,
                  noise: noiseResult,
                }}
              />
            )}
          </div>
        </main>

        {/* Persistent Audio Playback Comparison Bar */}
        <PlaybackBar
          activeTrack={playbackState.activeTrack}
          isPlaying={playbackState.isPlaying}
          currentTime={playbackState.currentTime}
          totalDuration={playbackState.totalDuration || timeMetrics.duration}
          harmonicsUsed={reconstructionResult.metrics.harmonicsUsed}
          onPlayOriginal={() => handlePlay('original')}
          onPlayReconstructed={() => handlePlay('reconstructed')}
          onPauseOrResume={handlePauseOrResume}
          onStop={handleStop}
        />
      </div>
    </div>
  );
}
