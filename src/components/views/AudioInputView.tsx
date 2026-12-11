import React, {useEffect, useRef, useState} from 'react';
import {FileAudio, Mic, Plus, Square, Trash2, Upload, Waves} from 'lucide-react';
import {decodeAudioFile, MicrophoneRecorder} from '../../audio/audioEngine';
import type {CompositeComponent, SignalConfig, WaveformType} from '../../dsp/types';

interface AudioInputViewProps {
  config: SignalConfig;
  onUpdateConfig: (updater: (prev: SignalConfig) => SignalConfig) => void;
  onLoadExternalSamples: (samples: Float64Array, sampleRate: number, label: string, source: 'file' | 'microphone') => void;
}

export const AudioInputView: React.FC<AudioInputViewProps> = ({
  config,
  onUpdateConfig,
  onLoadExternalSamples,
}) => {
  const [activeTab, setActiveTab] = useState<'generator' | 'file' | 'microphone'>(config.source);
  const [micDuration, setMicDuration] = useState(1.0);
  const [isRecording, setIsRecording] = useState(false);
  const [micLevel, setMicLevel] = useState({rms: 0, peak: 0, progress: 0});
  const [micError, setMicError] = useState<string | null>(null);
  const [liveScope, setLiveScope] = useState<Float32Array | null>(null);
  const recorderRef = useRef<MicrophoneRecorder | null>(null);

  // Uploaded file state so user can slice any segment cleanly
  const [decodedFile, setDecodedFile] = useState<{
    name: string;
    samples: Float64Array;
    sampleRate: number;
    duration: number;
    channels: number;
  } | null>(null);
  const [fileStartSec, setFileStartSec] = useState(0);
  const [fileSliceDuration, setFileSliceDuration] = useState(0.5);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDecoding, setIsDecoding] = useState(false);

  useEffect(() => {
    return () => {
      recorderRef.current?.stop(true);
    };
  }, []);

  const handleStartMic = async () => {
    setMicError(null);
    const rec = new MicrophoneRecorder();
    recorderRef.current = rec;
    setIsRecording(true);
    setMicLevel({rms: 0, peak: 0, progress: 0});

    await rec.start({
      durationSeconds: micDuration,
      onLevel: (rms, peak, latestChunk, ratio) => {
        setMicLevel({rms, peak, progress: ratio});
        setLiveScope(latestChunk);
      },
      onComplete: (samples, sr) => {
        setIsRecording(false);
        setMicLevel({rms: 0, peak: 0, progress: 1});
        onLoadExternalSamples(
          samples,
          sr,
          `Mic Capture (${(samples.length / sr).toFixed(2)}s @ ${sr} Hz)`,
          'microphone',
        );
      },
      onError: (msg) => {
        setIsRecording(false);
        setMicError(msg);
      },
    });
  };

  const handleStopMic = () => {
    if (!recorderRef.current) return;
    const result = recorderRef.current.stopAndFinalize();
    setIsRecording(false);
    if (result && result.samples.length > 64) {
      onLoadExternalSamples(
        result.samples,
        result.sampleRate,
        `Mic Capture (${(result.samples.length / result.sampleRate).toFixed(2)}s @ ${result.sampleRate} Hz)`,
        'microphone',
      );
    }
  };

  const applyFileSlice = (
    fileData: NonNullable<typeof decodedFile>,
    startSec: number,
    sliceSec: number,
  ) => {
    const startIdx = Math.max(0, Math.min(fileData.samples.length - 32, Math.floor(startSec * fileData.sampleRate)));
    const count = Math.max(64, Math.min(fileData.samples.length - startIdx, Math.floor(sliceSec * fileData.sampleRate)));
    const slice = fileData.samples.slice(startIdx, startIdx + count);
    onLoadExternalSamples(
      slice,
      fileData.sampleRate,
      `${fileData.name} [${startSec.toFixed(2)}s–${(startSec + count / fileData.sampleRate).toFixed(2)}s]`,
      'file',
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError(null);
    setIsDecoding(true);
    try {
      const decoded = await decodeAudioFile(file);
      const nextData = {name: file.name, ...decoded};
      setDecodedFile(nextData);
      const defaultDur = Math.min(1.0, Math.max(0.05, decoded.duration));
      setFileStartSec(0);
      setFileSliceDuration(defaultDur);
      applyFileSlice(nextData, 0, defaultDur);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to decode audio file.';
      setFileError(`Audio decode failed: ${msg}`);
    } finally {
      setIsDecoding(false);
    }
  };

  const addCompositeComponent = () => {
    const nextFreq =
      config.compositeComponents.length > 0
        ? config.compositeComponents[config.compositeComponents.length - 1].frequency + 250
        : 250;
    const comp: CompositeComponent = {
      id: `${Date.now()}-${Math.random()}`,
      frequency: nextFreq,
      amplitude: 0.35,
      phaseDeg: 0,
    };
    onUpdateConfig((prev) => ({
      ...prev,
      source: 'generator',
      waveform: 'composite',
      compositeComponents: [...prev.compositeComponents, comp],
      label: 'Composite Signal',
    }));
  };

  return (
    <div className="space-y-6">
      {/* Mode selector */}
      <div className="bg-[#0D121B] border border-slate-800 rounded-md p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">Module 1: Audio Input System</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Acquire real-time microphone audio, decode WAV/MP3/FLAC recordings, or synthesize analytical waveforms.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#07090E] border border-slate-800 rounded-md">
            <button
              type="button"
              onClick={() => setActiveTab('generator')}
              className={`px-3 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                activeTab === 'generator' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Waves className="w-3.5 h-3.5" />
              Signal Generator
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('file')}
              className={`px-3 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                activeTab === 'file' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <FileAudio className="w-3.5 h-3.5" />
              Upload Audio
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('microphone')}
              className={`px-3 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                activeTab === 'microphone' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              Live Microphone
            </button>
          </div>
        </div>
      </div>

      {/* Tab 1: Signal Generator */}
      {activeTab === 'generator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#0D121B] border border-slate-800 rounded-md p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-100">Waveform &amp; Sampling Parameters</h3>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Waveform Type</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(['sine', 'square', 'triangle', 'sawtooth', 'composite'] as WaveformType[]).map((wf) => (
                  <button
                    key={wf}
                    type="button"
                    onClick={() =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        source: 'generator',
                        waveform: wf,
                        label: `${wf.charAt(0).toUpperCase() + wf.slice(1)} (${prev.frequency} Hz)`,
                      }))
                    }
                    className={`px-3 py-2 text-xs font-medium rounded border capitalize transition-colors ${
                      config.source === 'generator' && config.waveform === wf
                        ? 'bg-cyan-500/15 border-cyan-500 text-cyan-300'
                        : 'bg-[#07090E] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {wf}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Sampling Frequency (Hz)
                </label>
                <input
                  type="number"
                  min={500}
                  max={48000}
                  step={500}
                  value={config.sampleRate}
                  onChange={(e) => {
                    const sr = Math.max(500, Math.min(48000, Number(e.target.value) || 8000));
                    onUpdateConfig((prev) => ({...prev, source: 'generator', sampleRate: sr}));
                  }}
                  className="w-full px-3 py-1.5 text-sm font-mono bg-[#07090E] border border-slate-700 rounded text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Signal Duration (s)
                </label>
                <input
                  type="number"
                  min={0.02}
                  max={2.0}
                  step={0.05}
                  value={config.duration}
                  onChange={(e) => {
                    const dur = Math.max(0.02, Math.min(2.0, Number(e.target.value) || 0.25));
                    onUpdateConfig((prev) => ({...prev, source: 'generator', duration: dur}));
                  }}
                  className="w-full px-3 py-1.5 text-sm font-mono bg-[#07090E] border border-slate-700 rounded text-slate-100"
                />
              </div>
            </div>

            {config.waveform !== 'composite' && (
              <>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Fundamental Frequency (f₀)</span>
                    <span className="font-mono text-cyan-400">{config.frequency} Hz</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={Math.min(4000, Math.floor(config.sampleRate * 0.4))}
                    step={5}
                    value={config.frequency}
                    onChange={(e) => {
                      const f = Number(e.target.value);
                      onUpdateConfig((prev) => ({
                        ...prev,
                        source: 'generator',
                        frequency: f,
                        label: `${prev.waveform.charAt(0).toUpperCase() + prev.waveform.slice(1)} (${f} Hz)`,
                      }));
                    }}
                    className="w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Peak Amplitude (A)</span>
                    <span className="font-mono text-cyan-400">{config.amplitude.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={2.0}
                    step={0.05}
                    value={config.amplitude}
                    onChange={(e) =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        source: 'generator',
                        amplitude: Number(e.target.value),
                      }))
                    }
                    className="w-full"
                  />
                </div>
              </>
            )}
          </div>

          <div className="lg:col-span-7 bg-[#0D121B] border border-slate-800 rounded-md p-5">
            {config.waveform === 'composite' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Composite Multi-Frequency Components
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      x(t) = Σ Aᵢ sin(2π fᵢ t + φᵢ). Mix harmonic or inharmonic sinusoids.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addCompositeComponent}
                    className="px-3 py-1.5 text-xs font-medium bg-cyan-500 text-slate-950 rounded hover:bg-cyan-400 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Tone
                  </button>
                </div>

                <div className="space-y-2.5">
                  {config.compositeComponents.map((comp, idx) => (
                    <div
                      key={comp.id}
                      className="grid grid-cols-12 gap-2.5 items-center bg-[#07090E] border border-slate-800 p-2.5 rounded"
                    >
                      <span className="col-span-2 text-xs font-mono text-slate-400">Tone {idx + 1}</span>
                      <div className="col-span-3">
                        <label className="block text-[10px] text-slate-500">Freq (Hz)</label>
                        <input
                          type="number"
                          min={10}
                          max={10000}
                          value={comp.frequency}
                          onChange={(e) => {
                            const val = Math.max(1, Number(e.target.value) || 100);
                            onUpdateConfig((prev) => ({
                              ...prev,
                              source: 'generator',
                              compositeComponents: prev.compositeComponents.map((c) =>
                                c.id === comp.id ? {...c, frequency: val} : c,
                              ),
                            }));
                          }}
                          className="w-full px-2 py-1 text-xs font-mono bg-[#0D121B] border border-slate-700 rounded text-slate-100"
                        />
                      </div>
                      <div className="col-span-3">
                        <label className="block text-[10px] text-slate-500">Amplitude</label>
                        <input
                          type="number"
                          min={0}
                          max={2}
                          step={0.05}
                          value={comp.amplitude}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            onUpdateConfig((prev) => ({
                              ...prev,
                              source: 'generator',
                              compositeComponents: prev.compositeComponents.map((c) =>
                                c.id === comp.id ? {...c, amplitude: val} : c,
                              ),
                            }));
                          }}
                          className="w-full px-2 py-1 text-xs font-mono bg-[#0D121B] border border-slate-700 rounded text-slate-100"
                        />
                      </div>
                      <div className="col-span-3">
                        <label className="block text-[10px] text-slate-500">Phase (deg)</label>
                        <input
                          type="number"
                          min={-180}
                          max={180}
                          step={15}
                          value={comp.phaseDeg}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            onUpdateConfig((prev) => ({
                              ...prev,
                              source: 'generator',
                              compositeComponents: prev.compositeComponents.map((c) =>
                                c.id === comp.id ? {...c, phaseDeg: val} : c,
                              ),
                            }));
                          }}
                          className="w-full px-2 py-1 text-xs font-mono bg-[#0D121B] border border-slate-700 rounded text-slate-100"
                        />
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <button
                          type="button"
                          disabled={config.compositeComponents.length <= 1}
                          onClick={() =>
                            onUpdateConfig((prev) => ({
                              ...prev,
                              source: 'generator',
                              compositeComponents: prev.compositeComponents.filter((c) => c.id !== comp.id),
                            }))
                          }
                          className="p-1.5 text-slate-400 hover:text-rose-400 disabled:opacity-30"
                          title="Remove component"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-100">
                  Analytical Fourier Series Reference
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  The active generator produces an exact mathematical{' '}
                  <span className="text-cyan-400 font-medium">{config.waveform}</span> waveform at{' '}
                  <span className="font-mono text-amber-400">{config.frequency} Hz</span> sampled at{' '}
                  <span className="font-mono">{config.sampleRate} Hz</span>. Notice that when{' '}
                  <span className="font-mono">
                    fₛ / f₀ = {(config.sampleRate / config.frequency).toFixed(3)}
                  </span>{' '}
                  is non-integer, discrete quadrature requires boundary interpolation to preserve exact
                  orthogonality.
                </p>
                <div className="bg-[#07090E] border border-slate-800 rounded p-4 font-mono text-xs text-slate-200 space-y-1.5">
                  {config.waveform === 'sine' && (
                    <p>x(t) = A·sin(ω₀t)  ⇒  a₀ = 0,  aₙ = 0,  b₁ = A = {config.amplitude.toFixed(3)},  bₙ = 0 (n ≥ 2)</p>
                  )}
                  {config.waveform === 'square' && (
                    <p>x(t) = (4A/π) Σ [sin((2k+1)ω₀t) / (2k+1)]  ⇒  odd harmonics only, 1/n roll-off</p>
                  )}
                  {config.waveform === 'triangle' && (
                    <p>x(t) = (8A/π²) Σ [(-1)ᵏ sin((2k+1)ω₀t) / (2k+1)²]  ⇒  odd harmonics, rapid 1/n² decay</p>
                  )}
                  {config.waveform === 'sawtooth' && (
                    <p>x(t) = (2A/π) Σ [(-1)ⁿ⁺¹ sin(nω₀t) / n]  ⇒  all integer harmonics, 1/n roll-off</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: File Upload */}
      {activeTab === 'file' && (
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Upload Audio File (WAV, MP3, FLAC, OGG)</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Audio is decoded natively via Web Audio API into floating-point mono PCM at its original sample rate.
              </p>
            </div>
            <label className="px-4 py-2 text-xs font-medium bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded cursor-pointer inline-flex items-center gap-2 whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              {isDecoding ? 'Decoding Audio...' : 'Select Audio File'}
              <input
                type="file"
                accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {fileError && (
            <div className="p-3 bg-rose-950/40 border border-rose-800 rounded text-xs text-rose-300">
              {fileError}
            </div>
          )}

          {decodedFile ? (
            <div className="bg-[#07090E] border border-slate-800 rounded p-4 space-y-4">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-mono text-slate-300">
                <span>File: <strong className="text-cyan-400">{decodedFile.name}</strong></span>
                <span>Sample Rate: {decodedFile.sampleRate} Hz</span>
                <span>Total Duration: {decodedFile.duration.toFixed(3)} s</span>
                <span>Original Channels: {decodedFile.channels}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Analysis Frame Start Offset</span>
                    <span className="font-mono text-cyan-400">{fileStartSec.toFixed(2)} s</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, decodedFile.duration - 0.05)}
                    step={0.02}
                    value={fileStartSec}
                    onChange={(e) => {
                      const nextStart = Number(e.target.value);
                      setFileStartSec(nextStart);
                      applyFileSlice(decodedFile, nextStart, fileSliceDuration);
                    }}
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Analysis Frame Duration</span>
                    <span className="font-mono text-cyan-400">{fileSliceDuration.toFixed(2)} s</span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={Math.min(3.0, decodedFile.duration)}
                    step={0.05}
                    value={fileSliceDuration}
                    onChange={(e) => {
                      const nextDur = Number(e.target.value);
                      setFileSliceDuration(nextDur);
                      applyFileSlice(decodedFile, fileStartSec, nextDur);
                    }}
                    className="w-full"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-dashed border-slate-700 rounded p-8 text-center text-xs text-slate-400">
              Select a WAV, MP3, or FLAC audio file to decode and analyze its waveform, harmonic spectrum, and Fourier Series expansion.
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Live Microphone */}
      {activeTab === 'microphone' && (
        <div className="bg-[#0D121B] border border-slate-800 rounded-md p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Real-Time Microphone Capture</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Captures uncompressed live PCM audio from your system microphone with real-time RMS &amp; peak monitoring.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={micDuration}
                disabled={isRecording}
                onChange={(e) => setMicDuration(Number(e.target.value))}
                className="px-3 py-1.5 text-xs font-mono bg-[#07090E] border border-slate-700 rounded text-slate-200"
              >
                <option value={0.25}>0.25 s window</option>
                <option value={0.5}>0.50 s window</option>
                <option value={1.0}>1.00 s window</option>
                <option value={2.0}>2.00 s window</option>
              </select>

              {!isRecording ? (
                <button
                  type="button"
                  onClick={handleStartMic}
                  className="px-4 py-2 text-xs font-medium bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Mic className="w-3.5 h-3.5" />
                  Start Recording
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopMic}
                  className="px-4 py-2 text-xs font-medium bg-rose-500 hover:bg-rose-400 text-white rounded flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5" />
                  Stop &amp; Analyze
                </button>
              )}
            </div>
          </div>

          {micError && (
            <div className="p-3 bg-rose-950/40 border border-rose-800 rounded text-xs text-rose-300">
              {micError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#07090E] border border-slate-800 rounded p-4">
            <div>
              <p className="text-xs text-slate-400 mb-1">Stream State</p>
              <p className="text-sm font-mono flex items-center gap-2">
                {isRecording ? (
                  <>
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse inline-block" />
                    <span className="text-rose-400">Capturing Live Audio</span>
                  </>
                ) : (
                  <span className="text-slate-300">Standby</span>
                )}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Live Input Level (RMS / Peak)</p>
              <div className="w-full h-2.5 bg-slate-900 rounded overflow-hidden border border-slate-800 mt-1.5">
                <div
                  className="h-full bg-cyan-400 transition-all duration-75"
                  style={{width: `${Math.min(100, micLevel.peak * 140)}%`}}
                />
              </div>
              <p className="text-xs font-mono text-slate-400 mt-1">
                RMS: {micLevel.rms.toFixed(4)} · Peak: {micLevel.peak.toFixed(4)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Buffer Fill</p>
              <div className="w-full h-2.5 bg-slate-900 rounded overflow-hidden border border-slate-800 mt-1.5">
                <div
                  className="h-full bg-amber-400 transition-all duration-75"
                  style={{width: `${Math.round(micLevel.progress * 100)}%`}}
                />
              </div>
              <p className="text-xs font-mono text-slate-400 mt-1">
                {Math.round(micLevel.progress * 100)}% of {micDuration.toFixed(2)}s
              </p>
            </div>
          </div>

          {liveScope && isRecording && (
            <div className="bg-[#07090E] border border-slate-800 rounded p-3">
              <p className="text-xs font-mono text-slate-400 mb-2">Live Input Frame Preview</p>
              <svg viewBox="0 0 600 90" className="w-full h-20">
                <line x1={0} y1={45} x2={600} y2={45} stroke="#1E293B" />
                <polyline
                  fill="none"
                  stroke="#06B6D4"
                  strokeWidth={1.5}
                  points={Array.from({length: 150}, (_, i) => {
                    const idx = Math.floor((i / 150) * liveScope.length);
                    const y = 45 - Math.max(-1, Math.min(1, liveScope[idx] * 2.5)) * 40;
                    return `${(i / 149) * 600},${y.toFixed(1)}`;
                  }).join(' ')}
                />
              </svg>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
