export async function decodeAudioFile(file: File): Promise<{
  samples: Float64Array;
  sampleRate: number;
  duration: number;
  channels: number;
}> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const numChannels = audioBuffer.numberOfChannels;
    const length = audioBuffer.length;
    const mono = new Float64Array(length);

    for (let ch = 0; ch < numChannels; ch++) {
      const chData = audioBuffer.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        mono[i] += chData[i] / numChannels;
      }
    }

    return {
      samples: mono,
      sampleRate: audioBuffer.sampleRate,
      duration: audioBuffer.duration,
      channels: numChannels,
    };
  } finally {
    await ctx.close();
  }
}

export class AudioPlaybackController {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private startTime = 0;
  private pausedOffset = 0;
  private currentSamples: Float64Array | null = null;
  private currentSampleRate = 44100;
  private playing = false;
  private onEndedCallback: (() => void) | null = null;

  public play(
    samples: Float64Array,
    sampleRate: number,
    onEnded?: () => void,
    resumeOffset = 0,
  ): void {
    this.stopInternal(false);
    if (samples.length === 0 || sampleRate <= 0) return;

    const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    // Safe peak normalization so playback never clips DAC even if signal amplitude > 1
    let maxAbs = 0;
    for (let i = 0; i < samples.length; i++) {
      const a = Math.abs(samples[i]);
      if (a > maxAbs) maxAbs = a;
    }
    const normFactor = maxAbs > 0.95 ? 0.92 / maxAbs : maxAbs > 1e-6 && maxAbs < 0.05 ? 0.5 / maxAbs : 1.0;

    const buffer = this.ctx.createBuffer(1, samples.length, sampleRate);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      channelData[i] = Math.max(-1, Math.min(1, samples[i] * normFactor));
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.ctx.destination);

    this.currentSamples = samples;
    this.currentSampleRate = sampleRate;
    this.onEndedCallback = onEnded ?? null;

    const offset = Math.max(0, Math.min(resumeOffset, buffer.duration - 0.001));
    this.pausedOffset = offset;
    this.startTime = this.ctx.currentTime - offset;
    this.playing = true;

    src.onended = () => {
      if (this.source === src) {
        this.playing = false;
        this.pausedOffset = 0;
        this.source = null;
        this.onEndedCallback?.();
      }
    };

    this.source = src;
    src.start(0, offset);
  }

  public pause(): number {
    if (!this.playing || !this.ctx || !this.source) return this.pausedOffset;
    const elapsed = this.ctx.currentTime - this.startTime;
    this.pausedOffset = elapsed;
    this.stopInternal(false);
    return elapsed;
  }

  public resume(onEnded?: () => void): void {
    if (this.playing || !this.currentSamples) return;
    this.play(this.currentSamples, this.currentSampleRate, onEnded ?? this.onEndedCallback ?? undefined, this.pausedOffset);
  }

  public stop(): void {
    this.stopInternal(true);
  }

  public getProgress(): {isPlaying: boolean; currentTime: number; totalDuration: number} {
    const total = this.currentSamples ? this.currentSamples.length / this.currentSampleRate : 0;
    if (!this.playing || !this.ctx) {
      return {isPlaying: false, currentTime: this.pausedOffset, totalDuration: total};
    }
    const elapsed = Math.min(total, Math.max(0, this.ctx.currentTime - this.startTime));
    return {isPlaying: true, currentTime: elapsed, totalDuration: total};
  }

  private stopInternal(resetOffset: boolean): void {
    if (this.source) {
      const s = this.source;
      this.source = null;
      s.onended = null;
      try {
        s.stop();
        s.disconnect();
      } catch {
        // already stopped
      }
    }
    this.playing = false;
    if (resetOffset) {
      this.pausedOffset = 0;
    }
  }
}

export class MicrophoneRecorder {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private chunks: Float32Array[] = [];
  private totalSamples = 0;
  private targetSamples = 0;
  private actualSampleRate = 44100;
  private isRecording = false;

  public async start(options: {
    durationSeconds: number;
    onLevel: (rms: number, peak: number, latestChunk: Float32Array, capturedRatio: number) => void;
    onComplete: (samples: Float64Array, sampleRate: number) => void;
    onError: (message: string) => void;
  }): Promise<void> {
    this.stop(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      options.onError('Web Audio microphone capture (getUserMedia) is unavailable in this browser context.');
      return;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone permission denied or device unavailable.';
      options.onError(`Microphone access failed: ${msg}`);
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
    this.ctx = new AudioCtx();
    this.actualSampleRate = this.ctx.sampleRate;
    this.chunks = [];
    this.totalSamples = 0;
    this.targetSamples = Math.max(256, Math.round(options.durationSeconds * this.actualSampleRate));
    this.isRecording = true;

    this.sourceNode = this.ctx.createMediaStreamSource(this.stream);
    this.processor = this.ctx.createScriptProcessor(2048, 1, 1);

    this.processor.onaudioprocess = (event) => {
      if (!this.isRecording) return;
      const input = event.inputBuffer.getChannelData(0);
      const copy = new Float32Array(input.length);
      copy.set(input);
      this.chunks.push(copy);
      this.totalSamples += copy.length;

      let sqSum = 0;
      let peak = 0;
      for (let i = 0; i < copy.length; i++) {
        const v = copy[i];
        sqSum += v * v;
        const a = Math.abs(v);
        if (a > peak) peak = a;
      }
      const rms = Math.sqrt(sqSum / copy.length);
      const ratio = Math.min(1, this.totalSamples / this.targetSamples);
      options.onLevel(rms, peak, copy, ratio);

      if (this.totalSamples >= this.targetSamples) {
        const finalBuf = this.collectSamples(this.targetSamples);
        const sr = this.actualSampleRate;
        this.stop(false);
        options.onComplete(finalBuf, sr);
      }
    };

    // Route through a zero-gain node so ScriptProcessor fires without audible feedback
    const silentGain = this.ctx.createGain();
    silentGain.gain.value = 0;
    this.sourceNode.connect(this.processor);
    this.processor.connect(silentGain);
    silentGain.connect(this.ctx.destination);
  }

  public stopAndFinalize(): {samples: Float64Array; sampleRate: number} | null {
    if (!this.isRecording || this.totalSamples === 0) {
      this.stop(false);
      return null;
    }
    const result = {
      samples: this.collectSamples(this.totalSamples),
      sampleRate: this.actualSampleRate,
    };
    this.stop(false);
    return result;
  }

  public stop(discard = true): void {
    this.isRecording = false;
    if (this.processor) {
      this.processor.onaudioprocess = null;
      this.processor.disconnect();
      this.processor = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    if (discard) {
      this.chunks = [];
      this.totalSamples = 0;
    }
  }

  private collectSamples(limit: number): Float64Array {
    const len = Math.min(limit, this.totalSamples);
    const out = new Float64Array(len);
    let offset = 0;
    for (const chunk of this.chunks) {
      const take = Math.min(chunk.length, len - offset);
      for (let i = 0; i < take; i++) {
        out[offset + i] = chunk[i];
      }
      offset += take;
      if (offset >= len) break;
    }
    return out;
  }
}
