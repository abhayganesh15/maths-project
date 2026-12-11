"""Harmonic analysis, Total Harmonic Distortion (THD), and reliability checks."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import List, Optional
import numpy as np

from .fft_analyzer import FFTAnalysisResult
from .fourier_series import FourierSeriesResult


@dataclass
class HarmonicInfo:
    n: int
    frequency: float
    amplitude: float
    amplitude_db: float
    phase_deg: float
    energy_percent: float


@dataclass
class HarmonicAnalysisResult:
    fundamental_freq: float
    fundamental_amplitude: float
    detected_harmonic_count: int
    thd_percent: Optional[float]
    thd_db: Optional[float]
    thd_reliable: bool
    thd_note: str
    harmonics: List[HarmonicInfo] = field(default_factory=list)


def analyze_harmonics(
    fourier: FourierSeriesResult,
    fft: FFTAnalysisResult,
    signal_rms: float,
) -> HarmonicAnalysisResult:
    coeffs = fourier.coefficients
    if not coeffs or signal_rms < 1e-7:
        return HarmonicAnalysisResult(
            fundamental_freq=fourier.fundamental_freq,
            fundamental_amplitude=0.0,
            detected_harmonic_count=0,
            thd_percent=None,
            thd_db=None,
            thd_reliable=False,
            thd_note="Signal is silent or lacks harmonic structure.",
        )

    max_amp = max(c.amplitude for c in coeffs)
    thresh = max(max_amp * 0.005, 1e-5)
    harmonics = [
        HarmonicInfo(
            n=c.n,
            frequency=c.frequency,
            amplitude=c.amplitude,
            amplitude_db=float(20.0 * np.log10(max(c.amplitude, 1e-12))),
            phase_deg=c.phase_deg,
            energy_percent=c.energy_percent,
        )
        for c in coeffs
    ]

    c1 = harmonics[0].amplitude
    detected_count = sum(1 for h in harmonics if h.amplitude > thresh)
    higher_sq = sum(h.amplitude ** 2 for h in harmonics[1:])
    fund_power_ratio = (0.5 * c1 * c1) / max(signal_rms * signal_rms, 1e-15)
    reliable = c1 > 1e-5 and fund_power_ratio > 0.03 and fft.fundamental_confidence > 0.25

    thd_pct: Optional[float] = None
    thd_db: Optional[float] = None
    if c1 > 1e-6:
        thd_pct = float((np.sqrt(higher_sq) / c1) * 100.0)
        thd_db = float(20.0 * np.log10(max(thd_pct / 100.0, 1e-9)))
        note = (
            "Reliable THD measurement."
            if reliable
            else "Caution: weak fundamental or non-periodic signal; THD may reflect noise."
        )
    else:
        note = "THD unavailable: fundamental amplitude is near zero."

    return HarmonicAnalysisResult(
        fundamental_freq=fourier.fundamental_freq,
        fundamental_amplitude=c1,
        detected_harmonic_count=detected_count,
        thd_percent=thd_pct,
        thd_db=thd_db,
        thd_reliable=reliable,
        thd_note=note,
        harmonics=harmonics,
    )
