import { useState, useEffect } from 'react'
import { Sun, Activity, RefreshCw, Flame } from 'lucide-react'
import { predictOrbitalDecay } from '../api/client'
import type { DecayPredictResponse } from '../types/satellite'

const PRESET_TARGETS = [
  { id: '25544', label: 'ISS (ZARYA) · 25544' },
  { id: '48274', label: 'Tiangong CSS · 48274' },
  { id: '20580', label: 'Hubble Telescope · 20580' },
  { id: '43013', label: 'NOAA-20 · 43013' },
]

function riskPill(risk: string) {
  if (risk === 'CRITICAL') return 'bg-red-500/20 text-red-300 border-red-500/40'
  if (risk === 'ELEVATED') return 'bg-amber-500/20 text-amber-300 border-amber-500/40'
  if (risk === 'MODERATE') return 'bg-sky-500/20 text-sky-300 border-sky-500/40'
  return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
}

export function SolarDecayPanel({ selectedSatelliteId }: { selectedSatelliteId?: string }) {
  const [targetId, setTargetId] = useState(selectedSatelliteId || '25544')
  const [data, setData] = useState<DecayPredictResponse | null>(null)
  const [loading, setLoading] = useState(false)

  const runPredict = async (tid = targetId) => {
    setLoading(true)
    try {
      const res = await predictOrbitalDecay(tid)
      setData(res)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    runPredict(targetId)
  }, [])

  useEffect(() => {
    if (selectedSatelliteId && selectedSatelliteId !== targetId) {
      setTargetId(selectedSatelliteId)
      runPredict(selectedSatelliteId)
    }
  }, [selectedSatelliteId])

  // Build crisp SVG polyline coordinates for Quiet vs Storm decay curve
  const renderCurve = () => {
    if (!data || data.decay_curve.length === 0) return null
    const pts = data.decay_curve
    const allAlts = pts.flatMap((p) => [p.quiet_alt_km, p.storm_alt_km])
    const minAlt = Math.min(...allAlts) - 0.5
    const maxAlt = Math.max(...allAlts) + 0.5
    const span = Math.max(maxAlt - minAlt, 0.5)

    const w = 640
    const h = 190
    const padX = 36
    const padY = 20

    const toX = (day: number) => padX + (day / 90) * (w - padX * 2)
    const toY = (alt: number) => padY + (1 - (alt - minAlt) / span) * (h - padY * 2)

    const quietLine = pts.map((p) => `${toX(p.day).toFixed(1)},${toY(p.quiet_alt_km).toFixed(1)}`).join(' ')
    const stormLine = pts.map((p) => `${toX(p.day).toFixed(1)},${toY(p.storm_alt_km).toFixed(1)}`).join(' ')

    return (
      <div className="liquid-glass-subtle rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="text-xs font-medium text-zinc-200">90-Day Altitude Decay Forecast</div>
          <div className="flex items-center gap-4 text-[11px] font-mono">
            <span className="flex items-center gap-1.5 text-sky-300">
              <span className="w-3 h-0.5 bg-sky-400 inline-block" /> Quiet Sun
            </span>
            <span className="flex items-center gap-1.5 text-amber-300">
              <span className="w-3 h-0.5 bg-amber-400 inline-block" /> Live Solar Storm
            </span>
          </div>
        </div>
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-44 overflow-visible">
          <line x1={padX} y1={h - padY} x2={w - padX} y2={h - padY} stroke="rgba(255,255,255,0.1)" />
          <line x1={padX} y1={padY} x2={padX} y2={h - padY} stroke="rgba(255,255,255,0.1)" />
          <polyline fill="none" stroke="#38bdf8" strokeWidth="2.2" strokeDasharray="5 4" points={quietLine} />
          <polyline fill="none" stroke="#f59e0b" strokeWidth="2.8" points={stormLine} />
          {pts.map((p) => (
            <circle key={p.day} cx={toX(p.day)} cy={toY(p.storm_alt_km)} r="3" fill="#f59e0b" />
          ))}
          <text x={padX} y={padY - 6} fill="#71717a" fontSize="10" fontFamily="monospace">
            {maxAlt.toFixed(1)} km
          </text>
          <text x={padX} y={h - padY + 14} fill="#71717a" fontSize="10" fontFamily="monospace">
            Day 0
          </text>
          <text x={w - padX - 34} y={h - padY + 14} fill="#71717a" fontSize="10" fontFamily="monospace">
            Day 90
          </text>
        </svg>
      </div>
    )
  }

  return (
    <div className="liquid-glass rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2 text-amber-300 text-xs font-mono mb-1">
            <Sun className="w-4 h-4" />
            Physics-Informed ML · NOAA Space Weather
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold text-zinc-100">
            Solar-Storm Orbital Decay Predictor
          </h2>
          <p className="text-zinc-400 text-xs sm:text-sm mt-1">
            Combines live NOAA solar flux (F10.7) &amp; geomagnetic Kp index with TLE BSTAR drag to forecast altitude loss and re-entry windows.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={targetId}
            onChange={(e) => {
              setTargetId(e.target.value)
              runPredict(e.target.value)
            }}
            className="liquid-glass-subtle text-zinc-100 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-amber-400"
          >
            {PRESET_TARGETS.map((p) => (
              <option key={p.id} value={p.id} className="bg-zinc-950">
                {p.label}
              </option>
            ))}
            {!PRESET_TARGETS.some((p) => p.id === targetId) && (
              <option value={targetId} className="bg-zinc-950">
                Selected NORAD #{targetId}
              </option>
            )}
          </select>

          <button
            onClick={() => runPredict(targetId)}
            disabled={loading}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Predicting...' : 'Run ML Forecast'}
          </button>
        </div>
      </div>

      {data && (
        <>
          {/* Live NOAA Space Weather Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="liquid-glass-subtle rounded-xl p-4">
              <div className="text-zinc-400 text-[11px] font-mono">NOAA Kp Index</div>
              <div className="text-zinc-100 text-xl font-mono font-semibold tabular-nums mt-0.5">
                {data.space_weather.kp_index}
              </div>
              <div className="text-[11px] text-amber-300 font-mono mt-0.5">{data.space_weather.storm_level}</div>
            </div>

            <div className="liquid-glass-subtle rounded-xl p-4">
              <div className="text-zinc-400 text-[11px] font-mono">Solar Flux (F10.7)</div>
              <div className="text-zinc-100 text-xl font-mono font-semibold tabular-nums mt-0.5">
                {data.space_weather.f107_flux} <span className="text-xs text-zinc-400">sfu</span>
              </div>
              <div className="text-[11px] text-zinc-500 font-mono mt-0.5">{data.space_weather.source}</div>
            </div>

            <div className="liquid-glass-subtle rounded-xl p-4">
              <div className="text-zinc-400 text-[11px] font-mono flex items-center gap-1">
                <Activity className="w-3 h-3 text-sky-400" /> Storm Drag Anomaly
              </div>
              <div className="text-sky-300 text-xl font-mono font-semibold tabular-nums mt-0.5">
                {data.drag_anomaly_multiplier}x
              </div>
              <div className="text-[11px] text-zinc-400 font-mono mt-0.5">
                {data.storm_decay_km_per_week} km/week
              </div>
            </div>

            <div className="liquid-glass-subtle rounded-xl p-4">
              <div className="text-zinc-400 text-[11px] font-mono flex items-center gap-1">
                <Flame className="w-3 h-3 text-rose-400" /> Est. Lifetime
              </div>
              <div className="text-zinc-100 text-xl font-mono font-semibold tabular-nums mt-0.5">
                {data.lifetime_label}
              </div>
              <div className="mt-1">
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md border ${riskPill(data.reentry_risk)}`}>
                  {data.reentry_risk}
                </span>
              </div>
            </div>
          </div>

          {renderCurve()}

          <div className="liquid-glass-subtle rounded-xl p-4">
            <div className="text-[11px] font-mono text-zinc-400 mb-1">ML Space-Weather Brief</div>
            <p className="text-zinc-200 text-xs sm:text-sm leading-relaxed">{data.ai_brief}</p>
          </div>
        </>
      )}
    </div>
  )
}
