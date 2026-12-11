"""Signal reconstruction overlay and harmonic convergence plots via Plotly."""

from __future__ import annotations

from typing import List, Tuple
import numpy as np
import plotly.graph_objects as go

from core.metrics import ReconstructionMetrics


def plot_reconstruction_overlay(
    original: np.ndarray,
    reconstructed: np.ndarray,
    sample_rate: int,
    harmonics_used: int,
    max_display_seconds: float | None = None,
) -> go.Figure:
    n = min(original.size, reconstructed.size)
    if max_display_seconds is not None:
        n = min(n, max(32, int(round(max_display_seconds * sample_rate))))
    t = np.arange(n, dtype=np.float64) / float(sample_rate)

    fig = go.Figure()
    fig.add_trace(
        go.Scatter(x=t, y=original[:n], mode="lines", name="Original x(t)", line=dict(color="#06B6D4", width=2.0))
    )
    fig.add_trace(
        go.Scatter(
            x=t,
            y=reconstructed[:n],
            mode="lines",
            name=f"Reconstructed ({harmonics_used}H)",
            line=dict(color="#F59E0B", width=1.8, dash="dash"),
        )
    )
    fig.update_layout(
        title=f"Original vs. Fourier Reconstructed Signal ({harmonics_used} Harmonics)",
        xaxis_title="Time (s)",
        yaxis_title="Amplitude",
        template="plotly_dark",
        paper_bgcolor="#0D121B",
        plot_bgcolor="#070A10",
        height=390,
        margin=dict(l=50, r=20, t=45, b=45),
    )
    return fig


def plot_convergence_curve(convergence: List[Tuple[int, ReconstructionMetrics]]) -> go.Figure:
    xs = [f"{k}H" for k, _ in convergence]
    ys = [m.error_percent for _, m in convergence]

    fig = go.Figure(
        data=[
            go.Scatter(
                x=xs,
                y=ys,
                mode="lines+markers",
                line=dict(color="#06B6D4", width=2),
                marker=dict(color="#F59E0B", size=8),
            )
        ]
    )
    fig.update_layout(
        title="Reconstruction Error Convergence vs. Number of Harmonics",
        xaxis_title="Harmonics Included",
        yaxis_title="Reconstruction Error (%)",
        template="plotly_dark",
        paper_bgcolor="#0D121B",
        plot_bgcolor="#070A10",
        height=320,
        margin=dict(l=50, r=20, t=45, b=45),
    )
    return fig
