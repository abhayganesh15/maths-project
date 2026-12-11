"""
Full-Range Fourier Series Real-Time Audio Signal Analyzer
Streamlit Engineering Dashboard
"""

from __future__ import annotations

import io
import numpy as np
import pandas as pd
import streamlit as st
from scipy.io import wavfile

from core.audio_input import load_audio_file, normalize_for_playback, record_microphone
from core.fft_analyzer import analyze_fft
from core.fourier_series import compute_fourier_series
from core.harmonic_analyzer import analyze_harmonics
from core.metrics import compute_reconstruction_metrics, compute_time_metrics
from core.noise_analysis import analyze_noise, inject_noise
from core.reconstruction import evaluate_convergence, reconstruct_signal
from core.signal_generator import generate_test_signal
from reports.report_generator import coefficients_to_dataframe, export_csv_report, export_pdf_report
from visualization.harmonics import plot_harmonics_plotly
from visualization.reconstruction_plot import plot_convergence_curve, plot_reconstruction_overlay
from visualization.spectrum import plot_spectrum_plotly
from visualization.waveform import plot_waveform_plotly


st.set_page_config(
    page_title="Full-Range Fourier Series Audio Analyzer",
    layout="wide",
    initial_sidebar_state="expanded",
)


def to_wav_bytes(samples: np.ndarray, sample_rate: int) -> bytes:
    norm, _ = normalize_for_playback(samples)
    pcm16 = np.int16(norm * 32767)
    buf = io.BytesIO()
    wavfile.write(buf, sample_rate, pcm16)
    return buf.getvalue()


if "samples" not in st.session_state:
    _, init_x = generate_test_signal("square", sample_rate=16000, duration=0.4, amplitude=0.8, frequency=220.0)
    st.session_state.samples = init_x
    st.session_state.clean_samples = init_x.copy()
    st.session_state.sample_rate = 16000
    st.session_state.signal_label = "Square Wave (220 Hz)"
    st.session_state.input_status = "Internal Signal Generator"

# Sidebar Navigation
st.sidebar.title("Fourier Signal Lab")
page = st.sidebar.radio(
    "Navigation",
    [
        "1. Home / Overview",
        "2. Audio Input",
        "3. Time-Domain Analysis",
        "4. Fourier Series Analysis",
        "5. FFT Spectrum Analyzer",
        "6. Harmonic Analysis",
        "7. Signal Reconstruction",
        "8. Noise Analysis",
        "9. Reports and Export",
    ],
)

window_type = st.sidebar.selectbox("FFT Window Function", ["hann", "hamming", "blackman", "rectangular"])
max_harmonics = st.sidebar.slider("Fourier Harmonics (N)", min_value=1, max_value=60, value=25)

samples = st.session_state.samples
sample_rate = st.session_state.sample_rate
time_metrics = compute_time_metrics(samples, sample_rate)
fft_res = analyze_fft(samples, sample_rate, window_type=window_type)
fourier_res = compute_fourier_series(samples, sample_rate, fft_res.fundamental_freq, max_harmonics=max_harmonics)
harm_res = analyze_harmonics(fourier_res, fft_res, time_metrics.rms)
noise_res = analyze_noise(samples, fft_res, fourier_res)

if page == "1. Home / Overview":
    st.title("Full-Range Fourier Series Real-Time Audio Signal Analyzer")
    st.markdown(
        "Interactive Digital Signal Processing instrument computing Full-Range Fourier Series "
        "coefficients ($a_0, a_n, b_n$), windowed FFT spectra, harmonic distortion (THD), and signal reconstruction."
    )
    c1, c2, c3, c4, c5 = st.columns(5)
    c1.metric("Input Status", st.session_state.input_status)
    c2.metric("Sampling Freq", f"{sample_rate} Hz")
    c3.metric("Fundamental f0", f"{fourier_res.fundamental_freq:.2f} Hz")
    c4.metric("Detected Harmonics", f"{harm_res.detected_harmonic_count}")
    c5.metric("Signal RMS", f"{time_metrics.rms:.4f}")
    st.plotly_chart(plot_waveform_plotly(samples, sample_rate, max_display_seconds=0.05), use_container_width=True)

elif page == "2. Audio Input":
    st.header("Audio Input System")
    mode = st.radio("Input Method", ["Internal Signal Generator", "Upload Audio File", "Live Microphone"], horizontal=True)

    if mode == "Internal Signal Generator":
        wf = st.selectbox("Waveform", ["sine", "square", "triangle", "sawtooth", "composite"])
        col1, col2, col3, col4 = st.columns(4)
        sr_in = col1.number_input("Sampling Freq (Hz)", 1000, 48000, 16000, 1000)
        dur_in = col2.number_input("Duration (s)", 0.05, 2.0, 0.4, 0.05)
        amp_in = col3.number_input("Amplitude", 0.05, 2.0, 0.8, 0.05)
        f0_in = col4.number_input("Fundamental Freq (Hz)", 20.0, 4000.0, 220.0, 10.0)
        if st.button("Generate Signal", type="primary"):
            _, sig = generate_test_signal(wf, int(sr_in), float(dur_in), float(amp_in), float(f0_in))
            st.session_state.samples = sig
            st.session_state.clean_samples = sig.copy()
            st.session_state.sample_rate = int(sr_in)
            st.session_state.signal_label = f"{wf.capitalize()} ({f0_in:.1f} Hz)"
            st.session_state.input_status = "Internal Signal Generator"
            st.rerun()

    elif mode == "Upload Audio File":
        up = st.file_uploader("Upload WAV, MP3, or FLAC", type=["wav", "mp3", "flac", "ogg"])
        if up is not None:
            audio_data = load_audio_file(up.read(), up.name)
            st.session_state.samples = audio_data.samples[: min(audio_data.samples.size, audio_data.sample_rate * 2)]
            st.session_state.clean_samples = st.session_state.samples.copy()
            st.session_state.sample_rate = audio_data.sample_rate
            st.session_state.signal_label = audio_data.source_name
            st.session_state.input_status = "Uploaded Audio File"
            st.success(f"Loaded {up.name} @ {audio_data.sample_rate} Hz")

    else:
        mic_dur = st.slider("Capture Duration (s)", 0.25, 2.0, 1.0, 0.25)
        mic_sr = st.selectbox("Sample Rate (Hz)", [16000, 44100, 48000], index=1)
        if st.button("Record from Microphone", type="primary"):
            try:
                audio_data = record_microphone(duration=mic_dur, sample_rate=mic_sr)
                st.session_state.samples = audio_data.samples
                st.session_state.clean_samples = audio_data.samples.copy()
                st.session_state.sample_rate = audio_data.sample_rate
                st.session_state.signal_label = audio_data.source_name
                st.session_state.input_status = "Live Microphone"
                st.success("Microphone capture complete.")
            except Exception as exc:
                st.error(f"Microphone capture failed: {exc}")

    st.subheader("Original Signal Audio Playback")
    st.audio(to_wav_bytes(samples, sample_rate), format="audio/wav")

elif page == "3. Time-Domain Analysis":
    st.header("Time-Domain Analysis")
    st.plotly_chart(plot_waveform_plotly(samples, sample_rate), use_container_width=True)
    m1, m2, m3, m4 = st.columns(4)
    m1.metric("Duration", f"{time_metrics.duration:.4f} s")
    m2.metric("Sample Rate", f"{time_metrics.sample_rate} Hz")
    m3.metric("Samples", f"{time_metrics.sample_count}")
    m4.metric("RMS Value", f"{time_metrics.rms:.5f}")
    m5, m6, m7 = st.columns(3)
    m5.metric("Max Amplitude", f"{time_metrics.max_amplitude:.5f}")
    m6.metric("Min Amplitude", f"{time_metrics.min_amplitude:.5f}")
    m7.metric("Mean (DC)", f"{time_metrics.mean:.5f}")

elif page == "4. Fourier Series Analysis":
    st.header("Full-Range Fourier Series Analysis")
    st.latex(r"x(t) = \frac{a_0}{2} + \sum_{n=1}^{N} \left[ a_n \cos(n\omega_0 t) + b_n \sin(n\omega_0 t) \right]")
    for note in fourier_res.notes:
        st.info(note)
    st.metric("DC Component (a0/2)", f"{fourier_res.dc_component:.6f}")
    st.dataframe(coefficients_to_dataframe(fourier_res), use_container_width=True)

elif page == "5. FFT Spectrum Analyzer":
    st.header("FFT Frequency Spectrum Analyzer")
    c1, c2 = st.columns(2)
    f_scale = c1.radio("Frequency Axis", ["linear", "log"], horizontal=True)
    m_scale = c2.radio("Magnitude Axis", ["linear", "db"], horizontal=True)
    st.plotly_chart(plot_spectrum_plotly(fft_res, freq_scale=f_scale, mag_scale=m_scale), use_container_width=True)
    st.dataframe(pd.DataFrame([p.__dict__ for p in fft_res.peaks]), use_container_width=True)

elif page == "6. Harmonic Analysis":
    st.header("Harmonic Analysis & THD")
    c1, c2, c3 = st.columns(3)
    c1.metric("Fundamental f0", f"{harm_res.fundamental_freq:.2f} Hz")
    c2.metric("THD (%)", f"{harm_res.thd_percent:.2f}%" if harm_res.thd_percent is not None else "N/A")
    c3.metric("Detected Harmonics", f"{harm_res.detected_harmonic_count}")
    st.caption(harm_res.thd_note)
    st.plotly_chart(plot_harmonics_plotly(harm_res), use_container_width=True)
    st.dataframe(pd.DataFrame([h.__dict__ for h in harm_res.harmonics]), use_container_width=True)

elif page == "7. Signal Reconstruction":
    st.header("Fourier Signal Reconstruction")
    choice = st.selectbox("Harmonics for Reconstruction", [1, 3, 5, 10, 20, max_harmonics], index=3)
    rec = reconstruct_signal(fourier_res, samples.size, sample_rate, int(choice))
    rec_metrics = compute_reconstruction_metrics(samples, rec, int(choice))
    conv = evaluate_convergence(samples, sample_rate, fourier_res)

    c1, c2, c3 = st.columns(3)
    c1.metric("MSE", f"{rec_metrics.mse:.6e}")
    c2.metric("RMSE", f"{rec_metrics.rmse:.5f}")
    c3.metric("Error (%)", f"{rec_metrics.error_percent:.2f}%")

    st.plotly_chart(
        plot_reconstruction_overlay(samples, rec, sample_rate, int(choice), max_display_seconds=0.05),
        use_container_width=True,
    )
    st.plotly_chart(plot_convergence_curve(conv), use_container_width=True)
    col_a, col_b = st.columns(2)
    col_a.write("Original Audio")
    col_a.audio(to_wav_bytes(samples, sample_rate), format="audio/wav")
    col_b.write("Reconstructed Audio")
    col_b.audio(to_wav_bytes(rec, sample_rate), format="audio/wav")

elif page == "8. Noise Analysis":
    st.header("Noise & Distortion Analysis")
    snr_in = st.slider("Inject AWGN SNR (dB)", 0, 45, 20)
    hum_amp = st.slider("Inject 60 Hz Interference Amplitude", 0.0, 0.8, 0.0, 0.05)
    if st.button("Apply Noise to Clean Signal"):
        noisy = inject_noise(st.session_state.clean_samples, sample_rate, snr_db=float(snr_in), interference_freq=60.0, interference_amp=float(hum_amp))
        st.session_state.samples = noisy
        st.rerun()
    c1, c2, c3 = st.columns(3)
    c1.metric("Estimated SNR", f"{noise_res.estimated_snr_db:.2f} dB" if noise_res.estimated_snr_db else "N/A")
    c2.metric("Noise Floor", f"{noise_res.noise_floor_db:.1f} dB")
    c3.metric("Noise RMS", f"{noise_res.noise_rms:.5f}")
    st.plotly_chart(plot_spectrum_plotly(fft_res, mag_scale="db"), use_container_width=True)

elif page == "9. Reports and Export":
    st.header("Reports & Export")
    rec_all = reconstruct_signal(fourier_res, samples.size, sample_rate, max_harmonics)
    rec_m = compute_reconstruction_metrics(samples, rec_all, max_harmonics)
    csv_bytes = export_csv_report(fourier_res)
    pdf_bytes = export_pdf_report(
        st.session_state.signal_label,
        samples,
        rec_all,
        time_metrics,
        fourier_res,
        fft_res,
        harm_res,
        rec_m,
    )
    st.download_button("Download CSV Report", data=csv_bytes, file_name="fourier_coefficients.csv", mime="text/csv")
    st.download_button("Download PDF Report", data=pdf_bytes, file_name="fourier_analysis_report.pdf", mime="application/pdf")
