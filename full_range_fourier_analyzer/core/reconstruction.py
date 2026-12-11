"""Fourier Series signal reconstruction and convergence profile."""

from __future__ import annotations

from typing import List, Tuple
import numpy as np

from .fourier_series import FourierSeriesResult
from .metrics import ReconstructionMetrics, compute_reconstruction_metrics


def reconstruct_signal(
    fourier: FourierSeriesResult,
    num_samples: int,
    sample_rate: int,
    harmonics_used: int,
) -> np.ndarray:
    t = np.arange(num_samples, dtype=np.float64) / float(sample_rate)
    y = np.full(num_samples, fourier.dc_component, dtype=np.float64)
    w0 = 2.0 * np.pi * fourier.fundamental_freq
    limit = max(0, min(harmonics_used, len(fourier.coefficients)))

    for c in fourier.coefficients[:limit]:
        angle = c.n * w0 * t
        y += c.an * np.cos(angle) + c.bn * np.sin(angle)
    return y


def evaluate_convergence(
    original: np.ndarray,
    sample_rate: int,
    fourier: FourierSeriesResult,
) -> List[Tuple[int, ReconstructionMetrics]]:
    max_n = len(fourier.coefficients)
    steps = sorted({s for s in [1, 3, 5, 10, 20, max_n] if 1 <= s <= max_n})
    results: List[Tuple[int, ReconstructionMetrics]] = []
    for k in steps:
        rec = reconstruct_signal(fourier, original.size, sample_rate, k)
        results.append((k, compute_reconstruction_metrics(original, rec, k)))
    return results
