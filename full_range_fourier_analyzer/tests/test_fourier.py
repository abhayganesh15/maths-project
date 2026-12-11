"""Tests for Full-Range Fourier Series numerical integration against analytical solutions."""

import numpy as np

from core.fourier_series import analytical_fourier_coefficient, compute_fourier_series
from core.signal_generator import generate_test_signal


def test_pure_sine_non_integer_period():
    sr = 16000
    f0 = 440.0  # 16000 / 440 = 36.3636... samples per period
    _, x = generate_test_signal("sine", sample_rate=sr, duration=0.25, amplitude=1.2, frequency=f0)
    res = compute_fourier_series(x, sr, f0, max_harmonics=10)

    assert abs(res.dc_component) < 1e-3
    assert abs(res.coefficients[0].an) < 5e-3
    assert abs(res.coefficients[0].bn - 1.2) < 1e-2
    for c in res.coefficients[1:]:
        assert c.amplitude < 1e-2


def test_square_wave_analytical_match():
    sr = 16000
    f0 = 200.0
    amp = 1.0
    _, x = generate_test_signal("square", sample_rate=sr, duration=0.25, amplitude=amp, frequency=f0)
    res = compute_fourier_series(x, sr, f0, max_harmonics=15)

    for c in res.coefficients[:9]:
        _, _, expected_amp = analytical_fourier_coefficient("square", amp, c.n)
        assert abs(c.amplitude - expected_amp) < 0.03


def test_triangle_wave_analytical_match():
    sr = 16000
    f0 = 250.0
    amp = 1.0
    _, x = generate_test_signal("triangle", sample_rate=sr, duration=0.25, amplitude=amp, frequency=f0)
    res = compute_fourier_series(x, sr, f0, max_harmonics=15)

    for c in res.coefficients[:9]:
        _, expected_bn, _ = analytical_fourier_coefficient("triangle", amp, c.n)
        assert abs(c.bn - expected_bn) < 0.015


def test_sawtooth_wave_analytical_match():
    sr = 16000
    f0 = 200.0
    amp = 1.0
    _, x = generate_test_signal("sawtooth", sample_rate=sr, duration=0.25, amplitude=amp, frequency=f0)
    res = compute_fourier_series(x, sr, f0, max_harmonics=15)

    for c in res.coefficients[:9]:
        _, _, expected_amp = analytical_fourier_coefficient("sawtooth", amp, c.n)
        assert abs(c.amplitude - expected_amp) < 0.035


def test_composite_signal_coefficients():
    sr = 16000
    comps = [(300.0, 1.0, 0.0), (600.0, 0.5, 0.0), (900.0, 0.25, 0.0)]
    _, x = generate_test_signal("composite", sample_rate=sr, duration=0.25, composite_components=comps)
    res = compute_fourier_series(x, sr, 300.0, max_harmonics=6)

    assert abs(res.coefficients[0].amplitude - 1.0) < 0.01
    assert abs(res.coefficients[1].amplitude - 0.5) < 0.01
    assert abs(res.coefficients[2].amplitude - 0.25) < 0.01
    assert res.coefficients[3].amplitude < 0.01
