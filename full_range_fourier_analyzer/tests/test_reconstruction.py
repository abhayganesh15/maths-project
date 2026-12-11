"""Tests for Fourier signal reconstruction accuracy and convergence."""

from core.fourier_series import compute_fourier_series
from core.metrics import compute_reconstruction_metrics
from core.reconstruction import evaluate_convergence, reconstruct_signal
from core.signal_generator import generate_test_signal


def test_sine_single_harmonic_reconstruction():
    sr = 16000
    f0 = 440.0
    _, x = generate_test_signal("sine", sample_rate=sr, duration=0.25, amplitude=1.0, frequency=f0)
    fs = compute_fourier_series(x, sr, f0, max_harmonics=5)
    rec = reconstruct_signal(fs, x.size, sr, harmonics_used=1)
    m = compute_reconstruction_metrics(x, rec, 1)

    assert m.error_percent < 1.0
    assert m.r_squared > 0.999


def test_square_wave_monotonic_convergence():
    sr = 16000
    f0 = 200.0
    _, x = generate_test_signal("square", sample_rate=sr, duration=0.25, amplitude=1.0, frequency=f0)
    fs = compute_fourier_series(x, sr, f0, max_harmonics=25)
    conv = evaluate_convergence(x, sr, fs)

    errors = [m.error_percent for _, m in conv]
    # Error must decrease monotonically as harmonics increase
    assert all(errors[i] >= errors[i + 1] for i in range(len(errors) - 1))
    assert errors[-1] < 18.0
