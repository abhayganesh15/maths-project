"""Generate CSV and PDF engineering reports with embedded Matplotlib plots."""

from __future__ import annotations

import os
import tempfile
from typing import Dict
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from fpdf import FPDF

from core.fft_analyzer import FFTAnalysisResult
from core.fourier_series import FourierSeriesResult
from core.harmonic_analyzer import HarmonicAnalysisResult
from core.metrics import ReconstructionMetrics, TimeDomainMetrics


def coefficients_to_dataframe(fourier: FourierSeriesResult) -> pd.DataFrame:
    rows = [
        {
            "Harmonic (n)": c.n,
            "Frequency (Hz)": round(c.frequency, 4),
            "an": round(c.an, 6),
            "bn": round(c.bn, 6),
            "Amplitude |Cn|": round(c.amplitude, 6),
            "Phase (deg)": round(c.phase_deg, 2),
            "Energy (%)": round(c.energy_percent, 4),
        }
        for c in fourier.coefficients
    ]
    return pd.DataFrame(rows)


def export_csv_report(fourier: FourierSeriesResult) -> bytes:
    df = coefficients_to_dataframe(fourier)
    return df.to_csv(index=False).encode("utf-8")


def export_pdf_report(
    signal_label: str,
    samples: np.ndarray,
    reconstructed: np.ndarray,
    time_metrics: TimeDomainMetrics,
    fourier: FourierSeriesResult,
    fft: FFTAnalysisResult,
    harmonics: HarmonicAnalysisResult,
    recon_metrics: ReconstructionMetrics,
) -> bytes:
    with tempfile.TemporaryDirectory() as tmpdir:
        wave_path = os.path.join(tmpdir, "waveform.png")
        spec_path = os.path.join(tmpdir, "spectrum.png")

        # Render waveform comparison plot
        n_disp = min(samples.size, max(120, int(round(4.0 / max(20.0, fourier.fundamental_freq) * time_metrics.sample_rate))))
        t = np.arange(n_disp) / float(time_metrics.sample_rate)
        fig, ax = plt.subplots(figsize=(7.5, 2.5), dpi=150)
        ax.plot(t, samples[:n_disp], label="Original", color="#0284C7", linewidth=1.4)
        ax.plot(t, reconstructed[:n_disp], label=f"Reconstructed ({recon_metrics.harmonics_used}H)", color="#D97706", linestyle="--", linewidth=1.2)
        ax.set_title("Original vs. Reconstructed Waveform", fontsize=10)
        ax.set_xlabel("Time (s)", fontsize=8)
        ax.set_ylabel("Amplitude", fontsize=8)
        ax.grid(True, alpha=0.3)
        ax.legend(fontsize=8)
        fig.tight_layout()
        fig.savefig(wave_path)
        plt.close(fig)

        # Render FFT spectrum plot
        max_f = min(float(fft.frequencies[-1]), max(2000.0, fourier.fundamental_freq * 10.0))
        mask = fft.frequencies <= max_f
        fig2, ax2 = plt.subplots(figsize=(7.5, 2.4), dpi=150)
        ax2.plot(fft.frequencies[mask], fft.magnitudes[mask], color="#0F766E", linewidth=1.3)
        ax2.set_title("FFT Magnitude Spectrum", fontsize=10)
        ax2.set_xlabel("Frequency (Hz)", fontsize=8)
        ax2.set_ylabel("|X(f)|", fontsize=8)
        ax2.grid(True, alpha=0.3)
        fig2.tight_layout()
        fig2.savefig(spec_path)
        plt.close(fig2)

        pdf = FPDF()
        pdf.set_auto_page_break(auto=True, margin=15)
        pdf.add_page()
        pdf.set_font("Helvetica", "B", 13)
        pdf.cell(0, 8, "FULL-RANGE FOURIER SERIES AUDIO ANALYSIS REPORT", ln=True)
        pdf.set_font("Helvetica", "", 9)
        pdf.cell(0, 6, f"Signal: {signal_label}  |  Fs: {time_metrics.sample_rate} Hz  |  Samples: {time_metrics.sample_count}", ln=True)
        pdf.ln(3)

        pdf.set_font("Helvetica", "B", 10)
        pdf.cell(0, 6, "1. Summary Metrics", ln=True)
        pdf.set_font("Courier", "", 9)
        pdf.cell(0, 5, f"Duration: {time_metrics.duration:.4f} s   RMS: {time_metrics.rms:.5f}   DC (a0/2): {fourier.dc_component:.5f}", ln=True)
        thd_str = f"{harmonics.thd_percent:.2f}%" if harmonics.thd_percent is not None else "N/A"
        pdf.cell(0, 5, f"Fundamental f0: {fourier.fundamental_freq:.2f} Hz   THD: {thd_str}   Harmonics: {harmonics.detected_harmonic_count}", ln=True)
        pdf.cell(0, 5, f"Recon ({recon_metrics.harmonics_used}H) RMSE: {recon_metrics.rmse:.5f}   Error: {recon_metrics.error_percent:.2f}%   R^2: {recon_metrics.r_squared:.4f}", ln=True)
        pdf.ln(3)

        pdf.image(wave_path, w=185)
        pdf.ln(2)
        pdf.image(spec_path, w=185)
        pdf.ln(3)

        pdf.set_font("Helvetica", "B", 10)
        pdf.cell(0, 6, "2. Fourier Series Coefficients (Top 12)", ln=True)
        pdf.set_font("Courier", "B", 8)
        pdf.cell(0, 5, " n    Freq(Hz)       an          bn         |Cn|       Phase(deg)   Energy(%)", ln=True)
        pdf.set_font("Courier", "", 8)
        for c in fourier.coefficients[:12]:
            pdf.cell(
                0,
                4.5,
                f"{c.n:2d}   {c.frequency:8.2f}   {c.an:9.5f}   {c.bn:9.5f}   {c.amplitude:9.5f}   {c.phase_deg:9.1f}   {c.energy_percent:8.2f}%",
                ln=True,
            )

        out = pdf.output()
        return bytes(out) if isinstance(out, (bytes, bytearray)) else out.encode("latin-1")
