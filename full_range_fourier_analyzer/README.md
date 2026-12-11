# Full-Range Fourier Series Real-Time Audio Signal Analyzer

An engineering signal processing instrument implementing Full-Range Fourier Series analysis, windowed FFT spectral decomposition, harmonic distortion analysis (THD), signal reconstruction, and noise analysis.

## Folder Structure

```
full_range_fourier_analyzer/
├── app.py
├── requirements.txt
├── README.md
├── core/
│   ├── __init__.py
│   ├── audio_input.py
│   ├── signal_generator.py
│   ├── fourier_series.py
│   ├── fft_analyzer.py
│   ├── harmonic_analyzer.py
│   ├── reconstruction.py
│   ├── noise_analysis.py
│   └── metrics.py
├── visualization/
│   ├── __init__.py
│   ├── waveform.py
│   ├── spectrum.py
│   ├── harmonics.py
│   └── reconstruction_plot.py
├── reports/
│   ├── __init__.py
│   └── report_generator.py
├── tests/
│   ├── test_fourier.py
│   ├── test_fft.py
│   └── test_reconstruction.py
└── assets/
```

## Installation & Execution

```bash
cd full_range_fourier_analyzer
python3 -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### Run Automated Tests

```bash
pytest -v
```

### Launch Interactive Streamlit Dashboard

```bash
streamlit run app.py
```
