"""Time-domain waveform plotting via Plotly and Matplotlib."""

from __future__ import annotations

import numpy as np
import plotly.graph_objects as go


def plot_waveform_plotly(
    samples: np.ndarray,
    sample_rate: int,
    title: str = "Time-Domain Waveform",
    max_display_seconds: float | None = None,
) -> go.Figure:
    n = samples.size
    if max_display_seconds is not None:
        n = min(n, max(32, int(round(max_display_seconds * sample_rate))))
    t = np.arange(n, dtype=np.float64) / float(sample_rate)

    fig = go.Figure()
    fig.add_trace(
        go.Scatter(
            x=t,
            y=samples[:n],
            mode="lines",
            name="x(t)",
            line=dict(color="#06B6D4", width=1.8),
        )
    )
    fig.update_layout(
        title=title,
        xaxis_title="Time (s)",
        yaxis_title="Amplitude",
        template="plotly_dark",
        paper_bgcolor="#0D121B",
        plot_bgcolor="#070A10",
        height=380,
        margin=dict(l=50, r=20, t=45, b=45),
    )
    return fig
