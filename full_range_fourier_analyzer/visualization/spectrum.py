"""FFT frequency spectrum plotting via Plotly."""

from __future__ import annotations

import numpy as np
import plotly.graph_objects as go

from core.fft_analyzer import FFTAnalysisResult


def plot_spectrum_plotly(
    fft: FFTAnalysisResult,
    freq_scale: str = "linear",
    mag_scale: str = "linear",
    show_harmonic_markers: bool = True,
) -> go.Figure:
    y_vals = fft.magnitudes_db if mag_scale == "db" else fft.magnitudes
    y_title = "Magnitude (dB)" if mag_scale == "db" else "Magnitude |X(f)|"

    fig = go.Figure()
    fig.add_trace(
        go.Scatter(
            x=fft.frequencies,
            y=y_vals,
            mode="lines",
            name="FFT Spectrum",
            line=dict(color="#06B6D4", width=1.6),
        )
    )

    if fft.peaks:
        harm_peaks = [p for p in fft.peaks if p.is_harmonic]
        non_harm = [p for p in fft.peaks if not p.is_harmonic]
        if harm_peaks:
            fig.add_trace(
                go.Scatter(
                    x=[p.frequency for p in harm_peaks],
                    y=[p.magnitude_db if mag_scale == "db" else p.magnitude for p in harm_peaks],
                    mode="markers",
                    name="Harmonic Peaks",
                    marker=dict(color="#F59E0B", size=8),
                )
            )
        if non_harm:
            fig.add_trace(
                go.Scatter(
                    x=[p.frequency for p in non_harm],
                    y=[p.magnitude_db if mag_scale == "db" else p.magnitude for p in non_harm],
                    mode="markers",
                    name="Non-Harmonic Peaks",
                    marker=dict(color="#F43F5E", size=8),
                )
            )

    if show_harmonic_markers and fft.fundamental_freq > 1.0:
        nyquist = float(fft.frequencies[-1]) if fft.frequencies.size else 8000.0
        for h in range(1, 16):
            hf = h * fft.fundamental_freq
            if hf > nyquist:
                break
            fig.add_vline(
                x=hf,
                line_dash="dot",
                line_color="rgba(245,158,11,0.35)" if h == 1 else "rgba(56,189,248,0.2)",
            )

    fig.update_layout(
        title=f"FFT Spectrum ({fft.window_type.capitalize()} Window, Δf = {fft.frequency_resolution:.3f} Hz)",
        xaxis_title="Frequency (Hz)",
        yaxis_title=y_title,
        xaxis_type="log" if freq_scale == "log" else "linear",
        template="plotly_dark",
        paper_bgcolor="#0D121B",
        plot_bgcolor="#070A10",
        height=400,
        margin=dict(l=50, r=20, t=50, b=45),
    )
    return fig
