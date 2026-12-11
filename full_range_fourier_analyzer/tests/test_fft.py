"""Tests for windowed FFT spectrum analysis, fundamental detection, and noisy robustness."""

from core.fft_analyzer import analyze_fft
from core.noise_analysis import inject_noise
from core.signal_generator import generate_test_signal


def test_fft_peak_detection_pure_sine():
    sr = 16000
    f0 = 440.0
    _, x = generate_test_signal("sine", sample_rate=sr, duration=0.25, amplitude=1.0, frequency=f0)
    fft = analyze_fft(x, sr, window_type="hann")

    assert abs(fft.fundamental_freq - f0) < 1.5
    assert len(fft.peaks) >= 1
    assert abs(fft.peaks[0].frequency - f0) < 1.5


def test_fft_composite_peaks():
    sr = 16000
    comps = [(300.0, 1.0, 0.0), (600.0, 0.5, 0.0), (900.0, 0.25, 0.0)]
    _, x = generate_test_signal("composite", sample_rate=sr, duration=0.25, composite_components=comps)
    fft = analyze_fft(x, sr, window_type="blackman")

    assert abs(fft.fundamental_freq - 300.0) < 2.0
    detected_freqs = [round(p.frequency, -1) for p in fft.peaks[:3]]
    assert 300.0 in detected_freqs
    assert 600.0 in detected_freqs
    assert 900.0 in detected_freqs


def test_noisy_sine_fundamental_robustness():
    sr = 16000
    f0 = 350.0
    _, clean = generate_test_signal("sine", sample_rate=sr, duration=0.25, amplitude=1.0, frequency=f0)
    noisy = inject_noise(clean, sr, snr_db=15.0, seed=123)
    fft = analyze_fft(noisy, sr, window_type="hann")

    assert abs(fft.fundamental_freq - f0) < 3.0
