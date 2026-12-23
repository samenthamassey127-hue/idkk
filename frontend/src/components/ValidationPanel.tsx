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
    <div className="bg-[#0C1017] border border-white/10 rounded-xl p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2 text-sky-400 text-xs font-mono mb-1">
            <FlaskConical className="w-4 h-4" />
            Physics &amp; Telemetry Verification
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold text-zinc-100">Validation Suite</h2>
          <p className="text-zinc-400 text-xs sm:text-sm mt-1">
            Automated checks verifying SGP4 propagation, ECI radial conservation, and geodesic pass geometry.
          </p>
        </div>

        <button
          onClick={runChecks}
          disabled={loading}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Re-run Suite
        </button>
      </div>

      {report && (
        <>
          <div className="flex flex-wrap items-center gap-2.5 mb-5 text-xs font-mono">
            <span
              className={`px-2.5 py-1 rounded-md border font-semibold ${
                report.overall_passed
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-red-500/15 text-red-300 border-red-500/30'
              }`}
            >
              {report.checks_passed}/{report.checks_total} PASSED
            </span>
            <span className="px-2.5 py-1 rounded-md bg-[#07090D] border border-white/10 text-zinc-300">
              Catalog: {report.catalog_total}
            </span>
            <span className="px-2.5 py-1 rounded-md bg-[#07090D] border border-white/10 text-rose-300">
              Debris: {report.debris_tracked}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {report.checks.map((c) => (
              <div key={c.name} className="bg-[#07090D] border border-white/10 rounded-lg p-4">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-zinc-100 font-medium text-sm flex items-center gap-2">
                    {c.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-400" />
                    )}
                    {c.name}
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500">{c.category}</span>
                </div>
                <div className="text-xs font-mono text-emerald-400 mb-1 tabular-nums">
                  Measured: {c.measured_value} <span className="text-zinc-500">| Expected: {c.expected_range}</span>
                </div>
                <p className="text-zinc-400 text-xs">{c.details}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
