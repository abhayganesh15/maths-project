"""Harmonic bar chart visualization via Plotly."""

from __future__ import annotations

import plotly.graph_objects as go
from core.harmonic_analyzer import HarmonicAnalysisResult


def plot_harmonics_plotly(harmonics: HarmonicAnalysisResult) -> go.Figure:
    subset = harmonics.harmonics[:20]
    labels = [f"H{h.n} ({h.frequency:.1f} Hz)" for h in subset]
    amps = [h.amplitude for h in subset]

    fig = go.Figure(
        data=[
            go.Bar(
                x=labels,
                y=amps,
                marker_color="#06B6D4",
                text=[f"{a:.3f}" for a in amps],
                textposition="outside",
            )
        ]
    )
    fig.update_layout(
        title="Harmonic Amplitudes |Cₙ|",
        xaxis_title="Harmonic Order",
        yaxis_title="Magnitude",
        template="plotly_dark",
        paper_bgcolor="#0D121B",
        plot_bgcolor="#070A10",
        height=360,
        margin=dict(l=50, r=20, t=45, b=65),
    )
    return fig
