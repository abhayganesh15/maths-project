"""Full-Range Fourier Series numerical integration engine."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import List, Optional
import numpy as np


@dataclass
class FourierCoefficient:
    n: int
    frequency: float
    an: float
    bn: float
    amplitude: float
    phase_rad: float
    phase_deg: float
    energy_percent: float


@dataclass
class FourierSeriesResult:
    fundamental_freq: float
    fundamental_period: float
    periods_integrated: int
    integration_duration: float
    is_periodic_extension: bool
    a0: float
    dc_component: float
    coefficients: List[FourierCoefficient] = field(default_factory=list)
    notes: List[str] = field(default_factory=list)


def analytical_fourier_coefficient(waveform: str, amplitude: float, n: int) -> Optional[tuple[float, float, float]]:
    """Return exact analytical (an, bn, Cn) for standard odd-symmetric waveforms."""
    wf = waveform.lower().strip()
    if n < 1:
        return None
    if wf == "sine":
        bn = amplitude if n == 1 else 0.0
        return (0.0, bn, abs(bn))
    if wf == "square":
        if n % 2 == 0:
            return (0.0, 0.0, 0.0)
        bn = 4.0 * amplitude / (n * np.pi)
        return (0.0, bn, abs(bn))
    if wf == "triangle":
        if n % 2 == 0:
            return (0.0, 0.0, 0.0)
        k = (n - 1) // 2
        sign = 1.0 if k % 2 == 0 else -1.0
        bn = sign * 8.0 * amplitude / ((np.pi ** 2) * (n ** 2))
        return (0.0, bn, abs(bn))
    if wf == "sawtooth":
        sign = 1.0 if n % 2 == 1 else -1.0
        bn = sign * 2.0 * amplitude / (n * np.pi)
        return (0.0, bn, abs(bn))
    return None


def compute_fourier_series(
    samples: np.ndarray,
    sample_rate: int,
    fundamental_freq: float,
    max_harmonics: int = 25,
    force_frame_period: bool = False,
) -> FourierSeriesResult:
    """
    Compute Full-Range Fourier Series coefficients:
        x(t) = a0/2 + sum_{n=1..N} [ an cos(n w0 t) + bn sin(n w0 t) ]

    Integrates over K complete periods T_int = K * T0 fitting within the frame,
    using linear sub-sample interpolation at the upper boundary T_int so non-integer
    samples-per-period preserve trigonometric orthogonality.
    """
    x = np.asarray(samples, dtype=np.float64)
    n_samples = x.size
    if n_samples < 4 or sample_rate <= 0:
        raise ValueError("Insufficient samples or invalid sample rate.")

    total_duration = (n_samples - 1) / float(sample_rate)
    notes: List[str] = []

    if force_frame_period or fundamental_freq <= 0:
        f0 = 1.0 / max(total_duration, 1.0 / sample_rate)
        t0 = 1.0 / f0
        periods = 1
        t_int = total_duration
        is_periodic_ext = True
        notes.append(
            "Treating finite frame as a periodic extension T = T_frame; arbitrary real audio is non-periodic."
        )
    else:
        f0 = float(fundamental_freq)
        t0 = 1.0 / f0
        periods = int(np.floor(total_duration / t0))
        if periods < 1:
            periods = 1
            t_int = total_duration
            f0 = 1.0 / t_int
            t0 = t_int
            is_periodic_ext = True
            notes.append("Frame shorter than one T0 cycle; fell back to frame-periodic extension.")
        else:
            t_int = periods * t0
            is_periodic_ext = False
            notes.append(
                f"Integrated over K={periods} full cycle(s) (T_int={t_int:.6f} s) with sub-sample interpolation."
            )

    nyquist_cap = max(1, int(np.floor((0.495 * sample_rate) / f0)))
    num_harmonics = max(1, min(int(max_harmonics), nyquist_cap, 200))

    dt = 1.0 / float(sample_rate)
    end_float = min(float(n_samples - 1), t_int * sample_rate)
    end_idx = int(np.floor(end_float))
    frac_end = end_float - end_idx

    t_grid = np.arange(end_idx + 1, dtype=np.float64) * dt
    x_seg = x[: end_idx + 1]

    if frac_end > 1e-9 and end_idx < n_samples - 1:
        x_end = x[end_idx] + frac_end * (x[end_idx + 1] - x[end_idx])
        t_seg = np.append(t_grid, t_int)
        x_seg = np.append(x_seg, x_end)
    else:
        t_seg = t_grid

    int_x = float(np.trapezoid(x_seg, t_seg))
    a0 = (2.0 / t_int) * int_x
    dc = a0 / 2.0

    ac_seg = x_seg - dc
    ac_power = float(np.trapezoid(ac_seg ** 2, t_seg)) / t_int

    w0 = 2.0 * np.pi * f0
    coeffs: List[FourierCoefficient] = []
    for n in range(1, num_harmonics + 1):
        angle = n * w0 * t_seg
        an = (2.0 / t_int) * float(np.trapezoid(x_seg * np.cos(angle), t_seg))
        bn = (2.0 / t_int) * float(np.trapezoid(x_seg * np.sin(angle), t_seg))
        amp = float(np.hypot(an, bn))
        phase_rad = float(np.arctan2(-bn, an)) if amp > 1e-12 else 0.0
        phase_deg = float(np.degrees(phase_rad))
        energy_pct = min(100.0, (0.5 * amp * amp / ac_power) * 100.0) if ac_power > 1e-15 else 0.0
        coeffs.append(
            FourierCoefficient(
                n=n,
                frequency=n * f0,
                an=an,
                bn=bn,
                amplitude=amp,
                phase_rad=phase_rad,
                phase_deg=phase_deg,
                energy_percent=energy_pct,
            )
        )

    return FourierSeriesResult(
        fundamental_freq=f0,
        fundamental_period=t0,
        periods_integrated=periods,
        integration_duration=t_int,
        is_periodic_extension=is_periodic_ext,
        a0=a0,
        dc_component=dc,
        coefficients=coeffs,
        notes=notes,
    )
