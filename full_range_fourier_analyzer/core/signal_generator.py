"""Analytical test signal generator (sine, square, triangle, sawtooth, composite)."""

from __future__ import annotations

from typing import List, Optional, Tuple
import numpy as np
from scipy import signal as sp_signal


def generate_test_signal(
    waveform: str,
    sample_rate: int = 16000,
    duration: float = 0.25,
    amplitude: float = 1.0,
    frequency: float = 440.0,
    composite_components: Optional[List[Tuple[float, float, float]]] = None,
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Generate discrete time vector t and waveform samples x(t).

    composite_components: list of (frequency_hz, amplitude, phase_rad).
    """
    if sample_rate <= 0 or duration <= 0:
        raise ValueError("sample_rate and duration must be positive.")

    num_samples = max(16, int(round(sample_rate * duration)))
    t = np.arange(num_samples, dtype=np.float64) / float(sample_rate)
    wf = waveform.lower().strip()

    if wf == "sine":
        x = amplitude * np.sin(2.0 * np.pi * frequency * t)
    elif wf == "square":
        x = np.where(np.sin(2.0 * np.pi * frequency * t) >= 0.0, amplitude, -amplitude)
    elif wf == "triangle":
        # Exact odd-symmetric triangle wave: 2A/pi * arcsin(sin(2*pi*f0*t))
        x = (2.0 * amplitude / np.pi) * np.arcsin(np.sin(2.0 * np.pi * frequency * t))
    elif wf == "sawtooth":
        # Centered rising sawtooth: period 1, zero mean, odd symmetric
        x = amplitude * sp_signal.sawtooth(2.0 * np.pi * frequency * t + np.pi)
    elif wf == "composite":
        comps = composite_components or [(300.0, 1.0, 0.0), (600.0, 0.5, 0.0), (900.0, 0.25, 0.0)]
        x = np.zeros_like(t)
        for freq_i, amp_i, phase_i in comps:
            x += amp_i * np.sin(2.0 * np.pi * freq_i * t + phase_i)
    else:
        raise ValueError(f"Unsupported waveform type: {waveform}")

    return t, x
