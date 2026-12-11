import React, {useMemo, useState} from 'react';
import {CheckCircle2, Download, FileSpreadsheet, FileText, PlayCircle, XCircle} from 'lucide-react';
import {runValidationTestSuite} from '../../dsp/validationTests';
import type {ValidationTestResult} from '../../dsp/types';
import {exportAnalysisCsv, exportAnalysisPdf, type ReportDataBundle} from '../../reports/exportReport';

interface ReportsViewProps {
  bundle: ReportDataBundle;
}

export const ReportsView: React.FC<ReportsViewProps> = ({bundle}) => {
  const [testResults, setTestResults] = useState<ValidationTestResult[]>(() => runValidationTestSuite());
  const [exportNote, setExportNote] = useState<string | null>(null);

  const passedCount = useMemo(
    () => testResults.filter((t) => t.passed).length,
    [testResults],
  );

  const handleExportPdf = () => {
    exportAnalysisPdf(bundle);
    setExportNote('PDF analysis report generated and downloaded.');
  };

  const handleExportCsv = () => {
    exportAnalysisCsv(bundle);
    setExportNote('CSV Fourier coefficients & metrics table downloaded.');
  };

  const handleRerunTests = () => {
    setTestResults(runValidationTestSuite());
  };

  return (
    <div className="space-y-6">
      {/* Export Actions */}
      <div className="bg-[#0D121B] border border-slate-800 rounded-md p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Module 9: Engineering Reports &amp; Automated Validation
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Export complete PDF engineering reports (with embedded waveform/spectrum graphics) or raw CSV tables, and verify numerical accuracy against analytical Fourier equations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportPdf}
              className="px-4 py-2 text-xs font-medium bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              Export PDF Report
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-4 py-2 text-xs font-medium bg-slate-900 border border-slate-700 hover:border-cyan-500/60 text-slate-100 rounded flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export CSV Table
            </button>
          </div>
        </div>
        {exportNote && (
          <div className="mt-4 p-2.5 bg-emerald-950/30 border border-emerald-800/60 rounded text-xs text-emerald-300 flex items-center gap-2">
            <Download className="w-3.5 h-3.5" />
            {exportNote}
          </div>
        )}
      </div>

      {/* Automated Mathematical Validation Suite */}
      <div className="bg-[#0D121B] border border-slate-800 rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Analytical Fourier Series &amp; DSP Validation Suite
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Verifies numerical integration (aₙ, bₙ), fundamental tracking, THD, and reconstruction accuracy across 6 benchmark signals.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs font-mono text-emerald-400">
              {passedCount} / {testResults.length} Passed
            </span>
            <button
              type="button"
              onClick={handleRerunTests}
              className="px-3 py-1.5 text-xs font-medium bg-slate-900 border border-slate-700 hover:border-cyan-500/60 text-slate-200 rounded flex items-center gap-1.5"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              Re-Run Tests
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-800/70">
          {testResults.map((t) => (
            <div key={t.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {t.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span className="text-xs font-semibold text-slate-100">{t.name}</span>
                  <span className="text-xs text-slate-500">·</span>
                  <span className="text-xs font-mono text-slate-400">{t.signalType}</span>
                </div>
                <p className="text-xs font-mono text-slate-300 pl-6">{t.details}</p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums pl-6 md:pl-0 shrink-0">
                <span className="text-slate-400">
                  f₀: <strong className="text-slate-200">{t.measuredF0.toFixed(2)}</strong> / {t.expectedF0} Hz
                </span>
                <span className="text-slate-400">
                  Max Coeff Err: <strong className="text-cyan-400">{t.maxCoeffError.toFixed(4)}</strong>
                </span>
                <span className="text-slate-400">
                  Recon Err: <strong className="text-amber-400">{t.reconstructionErrorPercent.toFixed(2)}%</strong>
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Python Standalone Project Reference */}
      <div className="bg-[#0D121B] border border-slate-800 rounded-md p-5 space-y-3">
        <h3 className="text-sm font-semibold text-slate-100">
          Modular Python + Streamlit Package Included
        </h3>
        <p className="text-xs text-slate-400 leading-relaxed">
          In addition to this live browser DSP instrument, the complete modular Python 3 engineering
          codebase (<span className="font-mono text-cyan-400">full_range_fourier_analyzer/</span>) with
          NumPy, SciPy, Matplotlib, Plotly, SoundDevice, Pandas, Streamlit, and pytest unit tests is
          available in the project root.
        </p>
        <div className="bg-[#07090E] border border-slate-800 rounded p-3.5 font-mono text-xs text-slate-300 space-y-1">
          <p className="text-slate-400"># Local Python execution commands:</p>
          <p>cd full_range_fourier_analyzer</p>
          <p>pip install -r requirements.txt</p>
          <p>pytest -v</p>
          <p>streamlit run app.py</p>
        </div>
      </div>
    </div>
  );
};
