"""Windowed FFT Spectrum Analyzer and fundamental pitch estimator."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import List, Optional
import numpy as np
from scipy.signal import find_peaks, windows as sp_windows


@dataclass
class FrequencyPeak:
    frequency: float
    magnitude: float
    magnitude_db: float
    bin_index: int
    is_harmonic: bool
    harmonic_number: Optional[int]


@dataclass
class FFTAnalysisResult:
    frequencies: np.ndarray
    magnitudes: np.ndarray
    magnitudes_db: np.ndarray
    fft_size: int
    frequency_resolution: float
    window_type: str
    fundamental_freq: float
    fundamental_confidence: float
    peaks: List[FrequencyPeak] = field(default_factory=list)


def get_window(length: int, window_type: str) -> np.ndarray:
    wt = window_type.lower().strip()
    if wt == "hann":
        return sp_windows.hann(length, sym=True)
    if wt == "hamming":
        return sp_windows.hamming(length, sym=True)
    if wt == "blackman":
        return sp_windows.blackman(length, sym=True)
    if wt == "rectangular":
        return np.ones(length, dtype=np.float64)
    raise ValueError(f"Unknown window type: {window_type}")


def estimate_fundamental_nsdf(samples: np.ndarray, sample_rate: int) -> tuple[float, float]:
    """Estimate fundamental frequency using Normalized Square Difference Function (NSDF)."""
    x = np.asarray(samples, dtype=np.float64)
    if x.size < 16 or sample_rate <= 0:
        return 0.0, 0.0

    centered = x[: min(x.size, 8192)] - np.mean(x[: min(x.size, 8192)])
    n = centered.size
    if np.mean(centered ** 2) < 1e-12:
        return 0.0, 0.0

    min_lag = max(2, int(sample_rate / min(sample_rate * 0.45, 5000.0)))
    max_lag = min(int(n * 0.65), int(sample_rate / 15.0))
    if max_lag <= min_lag + 2:
        return 0.0, 0.0

    prefix_sq = np.concatenate(([0.0], np.cumsum(centered ** 2)))
    nsdf = np.zeros(max_lag + 1, dtype=np.float64)
    for tau in range(min_lag, max_lag + 1):
        limit = n - tau
        acf = float(np.dot(centered[:limit], centered[tau:]))
        denom = prefix_sq[limit] + (prefix_sq[n] - prefix_sq[tau])
        nsdf[tau] = (2.0 * acf / denom) if denom > 1e-15 else 0.0

    # Locate positive peaks after first negative crossing
    neg_crossings = np.where(nsdf[min_lag:] < 0)[0]
    start_tau = min_lag + int(neg_crossings[0]) if neg_crossings.size > 0 else min_lag
    peak_indices, _ = find_peaks(nsdf[start_tau:], height=0.0)
    if peak_indices.size == 0:
        return 0.0, 0.0

    peaks_tau = peak_indices + start_tau
    peaks_val = nsdf[peaks_tau]
    max_val = float(np.max(peaks_val))
    chosen_idx = int(peaks_tau[np.argmax(peaks_val >= 0.85 * max_val)])

    refined_tau = float(chosen_idx)
    if min_lag < chosen_idx < max_lag:
        y1, y2, y3 = nsdf[chosen_idx - 1], nsdf[chosen_idx], nsdf[chosen_idx + 1]
        denom = 2.0 * (y1 - 2.0 * y2 + y3)
        if abs(denom) > 1e-12:
            delta = (y1 - y3) / denom
            if abs(delta) < 1.0:
                refined_tau += delta

    return float(sample_rate / refined_tau), float(np.clip(nsdf[chosen_idx], 0.0, 1.0))


def analyze_fft(
    samples: np.ndarray,
    sample_rate: int,
    window_type: str = "hann",
    fft_size: Optional[int] = None,
) -> FFTAnalysisResult:
    """Compute single-sided coherent-gain-compensated FFT magnitude spectrum."""
    x = np.asarray(samples, dtype=np.float64)
    n = x.size
    if n == 0 or sample_rate <= 0:
        raise ValueError("Empty signal or invalid sample rate.")

    n_fft = fft_size or max(1024, 1 << (n - 1).bit_length())
    analyze_len = min(n, n_fft)
    win = get_window(analyze_len, window_type)
    cg = float(np.mean(win))

    windowed = x[:analyze_len] * win
    spectrum = np.fft.rfft(windowed, n=n_fft)
    freqs = np.fft.rfftfreq(n_fft, d=1.0 / sample_rate)
    df = float(freqs[1] - freqs[0]) if freqs.size > 1 else 0.0

    norm_base = max(1e-12, analyze_len * cg)
    mags = np.abs(spectrum) * (2.0 / norm_base)
    mags[0] *= 0.5
    if n_fft % 2 == 0:
        mags[-1] *= 0.5
    mags_db = 20.0 * np.log10(np.maximum(mags, 1e-12))

    f0, confidence = estimate_fundamental_nsdf(x, sample_rate)

    max_mag = float(np.max(mags[1:])) if mags.size > 1 else 0.0
    threshold = max(max_mag * 0.02, 1e-6)
    peak_bins, _ = find_peaks(mags, height=threshold, distance=max(2, int(0.25 * max(f0, 20.0) / max(df, 1e-6))))

    peaks: List[FrequencyPeak] = []
    for b in peak_bins:
        if b == 0:
            continue
        interp_freq = float(freqs[b])
        if 0 < b < mags.size - 1:
            y1, y2, y3 = mags[b - 1], mags[b], mags[b + 1]
            denom = 2.0 * (y1 - 2.0 * y2 + y3)
            if abs(denom) > 1e-15:
                delta = (y1 - y3) / denom
                if abs(delta) < 1.0:
                    interp_freq = float((b + delta) * df)

        is_harm = False
        harm_n = None
        if f0 > 0 and confidence > 0.35:
            nearest = int(round(interp_freq / f0))
            if nearest >= 1:
                tol = max(1.8 * df, 0.03 * nearest * f0)
                if abs(interp_freq - nearest * f0) <= tol:
                    is_harm = True
                    harm_n = nearest

        peaks.append(
            FrequencyPeak(
                frequency=interp_freq,
                magnitude=float(mags[b]),
                magnitude_db=float(mags_db[b]),
                bin_index=int(b),
                is_harmonic=is_harm,
                harmonic_number=harm_n,
            )
        )

    peaks.sort(key=lambda p: p.magnitude, reverse=True)
    return FFTAnalysisResult(
        frequencies=freqs,
        magnitudes=mags,
        magnitudes_db=mags_db,
        fft_size=n_fft,
        frequency_resolution=df,
        window_type=window_type,
        fundamental_freq=f0,
        fundamental_confidence=confidence,
        peaks=peaks[:25],
    )
