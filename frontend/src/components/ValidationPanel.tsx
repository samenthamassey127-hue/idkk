import { useState, useEffect } from 'react'
import { CheckCircle2, XCircle, FlaskConical, RefreshCw } from 'lucide-react'
import { getValidationReport } from '../api/client'
import type { ValidationReport } from '../types/satellite'

export function ValidationPanel() {
  const [report, setReport] = useState<ValidationReport | null>(null)
  const [loading, setLoading] = useState(false)

  const runChecks = async () => {
    setLoading(true)
    try {
      const res = await getValidationReport()
      setReport(res)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    runChecks()
  }, [])

  return (
    <div className="bg-slate-900/75 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-mono font-bold uppercase tracking-widest mb-1.5">
            <FlaskConical className="w-4 h-4" />
            Live Physics &amp; Telemetry Verification
          </div>
          <h2 className="text-2xl font-bold text-white">Engineering Validation Suite</h2>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            Automated checks verifying SGP4 propagation, ECI radial conservation, and geodesic pass geometry against reference ephemeris.
          </p>
        </div>

        <button
          onClick={runChecks}
          disabled={loading}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-semibold transition cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Re-run Suite
        </button>
      </div>

      {report && (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-5 text-xs font-mono">
            <span
              className={`px-3 py-1 rounded-full border font-bold ${
                report.overall_passed
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-red-500/20 text-red-300 border-red-500/40'
              }`}
            >
              {report.checks_passed}/{report.checks_total} CHECKS PASSED
            </span>
            <span className="px-3 py-1 rounded-full bg-slate-950 border border-slate-800 text-slate-300">
              Catalog: {report.catalog_total} objects
            </span>
            <span className="px-3 py-1 rounded-full bg-slate-950 border border-slate-800 text-rose-300">
              Tracked Debris: {report.debris_tracked}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {report.checks.map((c) => (
              <div key={c.name} className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-white font-semibold text-sm flex items-center gap-2">
                    {c.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-400" />
                    )}
                    {c.name}
                  </span>
                  <span className="text-[10px] font-mono text-cyan-400">{c.category}</span>
                </div>
                <div className="text-xs font-mono text-emerald-300 mb-1">
                  Measured: {c.measured_value} <span className="text-slate-500">| Expected: {c.expected_range}</span>
                </div>
                <p className="text-slate-400 text-xs">{c.details}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
