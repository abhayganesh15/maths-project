"""Noise injection, SNR estimation, and non-harmonic peak identification."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import List, Optional
import numpy as np

from .fft_analyzer import FFTAnalysisResult, FrequencyPeak
from .fourier_series import FourierSeriesResult


@dataclass
class NoiseAnalysisResult:
    estimated_snr_db: Optional[float]
    noise_floor_db: float
    noise_rms: float
    non_harmonic_peaks: List[FrequencyPeak] = field(default_factory=list)


def inject_noise(
    clean: np.ndarray,
    sample_rate: int,
    snr_db: Optional[float] = None,
    interference_freq: Optional[float] = None,
    interference_amp: float = 0.0,
    seed: int = 42,
) -> np.ndarray:
    rng = np.random.default_rng(seed)
    out = np.array(clean, dtype=np.float64, copy=True)
    sig_power = float(np.mean(out ** 2))

    if snr_db is not None:
        snr_lin = 10.0 ** (snr_db / 10.0)
        noise_power = sig_power / snr_lin if sig_power > 1e-12 else 0.01
        out += rng.normal(0.0, np.sqrt(noise_power), size=out.size)

    if interference_freq and interference_amp > 0:
        t = np.arange(out.size, dtype=np.float64) / float(sample_rate)
        out += interference_amp * np.sin(2.0 * np.pi * interference_freq * t)
    return out


def analyze_noise(
    samples: np.ndarray,
    fft: FFTAnalysisResult,
    fourier: FourierSeriesResult,
) -> NoiseAnalysisResult:
    x = np.asarray(samples, dtype=np.float64)
    ac_power = float(np.var(x))
    harm_power = sum(0.5 * c.amplitude ** 2 for c in fourier.coefficients)
    res_power = max(0.0, ac_power - min(ac_power, harm_power))

    if harm_power > 1e-14 and res_power > 1e-14:
        snr = float(10.0 * np.log10(harm_power / res_power))
    elif harm_power > 1e-14:
        snr = 96.0
    else:
        snr = None

    floor_db = float(np.median(fft.magnitudes_db[2:])) if fft.magnitudes_db.size > 4 else -120.0
    non_harm = [p for p in fft.peaks if not p.is_harmonic]
    return NoiseAnalysisResult(
        estimated_snr_db=snr,
        noise_floor_db=floor_db,
        noise_rms=float(np.sqrt(res_power)),
        non_harmonic_peaks=non_harm,
    )
