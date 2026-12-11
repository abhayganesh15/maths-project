"""Audio input handlers: live microphone capture via SoundDevice and audio file loading."""

from __future__ import annotations

import io
from dataclasses import dataclass
from typing import Tuple

import numpy as np
import sounddevice as sd
import soundfile as sf
from scipy.io import wavfile


@dataclass
class AudioData:
    samples: np.ndarray
    sample_rate: int
    source_name: str
    duration: float


def record_microphone(duration: float = 1.0, sample_rate: int = 44100) -> AudioData:
    """Capture real-time mono PCM audio from the system microphone using SoundDevice."""
    if duration <= 0 or sample_rate <= 0:
        raise ValueError("Duration and sample_rate must be positive.")

    num_frames = int(round(duration * sample_rate))
    recording = sd.rec(
        num_frames,
        samplerate=sample_rate,
        channels=1,
        dtype="float64",
    )
    sd.wait()
    mono = np.asarray(recording[:, 0], dtype=np.float64)
    return AudioData(
        samples=mono,
        sample_rate=sample_rate,
        source_name=f"Microphone ({duration:.2f}s @ {sample_rate} Hz)",
        duration=len(mono) / sample_rate,
    )


def load_audio_file(file_bytes: bytes, filename: str) -> AudioData:
    """Decode WAV, FLAC, OGG, or MP3 (via soundfile/libsndfile) into normalized mono float64 PCM."""
    buf = io.BytesIO(file_bytes)
    try:
        data, sr = sf.read(buf, dtype="float64", always_2d=True)
        mono = np.mean(data, axis=1)
    except Exception:
        buf.seek(0)
        sr, raw = wavfile.read(buf)
        arr = np.asarray(raw, dtype=np.float64)
        if arr.ndim == 2:
            arr = np.mean(arr, axis=1)
        if np.issubdtype(raw.dtype, np.integer):
            info = np.iinfo(raw.dtype)
            arr = arr / max(abs(info.min), abs(info.max))
        mono = arr

    return AudioData(
        samples=np.asarray(mono, dtype=np.float64),
        sample_rate=int(sr),
        source_name=filename,
        duration=len(mono) / sr,
    )


def normalize_for_playback(samples: np.ndarray, peak_limit: float = 0.92) -> Tuple[np.ndarray, float]:
    """Safely normalize audio array for DAC playback without clipping."""
    arr = np.asarray(samples, dtype=np.float64)
    if arr.size == 0:
        return arr, 1.0
    max_abs = float(np.max(np.abs(arr)))
    if max_abs > peak_limit:
        scale = peak_limit / max_abs
        return np.clip(arr * scale, -1.0, 1.0), scale
    return np.clip(arr, -1.0, 1.0), 1.0
