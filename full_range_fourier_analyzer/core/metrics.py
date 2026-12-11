"""Time-domain and reconstruction error metrics."""

from __future__ import annotations

from dataclasses import dataclass
import numpy as np


@dataclass
class TimeDomainMetrics:
    sample_count: int
    sample_rate: int
    duration: float
    max_amplitude: float
    min_amplitude: float
    rms: float
    mean: float


@dataclass
class ReconstructionMetrics:
    harmonics_used: int
    mse: float
    rmse: float
    error_percent: float
    r_squared: float


def compute_time_metrics(samples: np.ndarray, sample_rate: int) -> TimeDomainMetrics:
    x = np.asarray(samples, dtype=np.float64)
    if x.size == 0 or sample_rate <= 0:
        return TimeDomainMetrics(0, sample_rate, 0.0, 0.0, 0.0, 0.0, 0.0)
    return TimeDomainMetrics(
        sample_count=int(x.size),
        sample_rate=int(sample_rate),
        duration=float(x.size / sample_rate),
        max_amplitude=float(np.max(x)),
        min_amplitude=float(np.min(x)),
        rms=float(np.sqrt(np.mean(x ** 2))),
        mean=float(np.mean(x)),
    )


def compute_reconstruction_metrics(
    original: np.ndarray,
    reconstructed: np.ndarray,
    harmonics_used: int,
) -> ReconstructionMetrics:
    orig = np.asarray(original, dtype=np.float64)
    rec = np.asarray(reconstructed, dtype=np.float64)
    err = orig - rec
    mse = float(np.mean(err ** 2))
    rmse = float(np.sqrt(mse))
    orig_norm = float(np.linalg.norm(orig))
    err_pct = float((np.linalg.norm(err) / orig_norm) * 100.0) if orig_norm > 1e-15 else 0.0
    ss_tot = float(np.sum((orig - np.mean(orig)) ** 2))
    r2 = float(1.0 - np.sum(err ** 2) / ss_tot) if ss_tot > 1e-15 else 1.0
    return ReconstructionMetrics(
        harmonics_used=harmonics_used,
        mse=mse,
        rmse=rmse,
        error_percent=err_pct,
        r_squared=r2,
    )
