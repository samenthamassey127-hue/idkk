import { useState, useEffect } from 'react'
import { AlertTriangle, ShieldAlert, RefreshCw, Crosshair, Sparkles } from 'lucide-react'
import { screenConjunctions, trackProgress } from '../api/client'
import { useOrbitlyStore } from '../store/orbitly'
import type { ConjunctionScreenResponse } from '../types/satellite'

const TARGET_PRESETS = [
  { id: '25544', label: 'ISS (ZARYA) · 25544' },
  { id: '48274', label: 'Tiangong CSS · 48274' },
  { id: '20580', label: 'Hubble Space Telescope · 20580' },
  { id: '43013', label: 'NOAA-20 Weather · 43013' },
]

function riskBadge(risk: string) {
  switch (risk) {
    case 'CRITICAL':
      return 'bg-red-500/20 text-red-300 border-red-500/40'
    case 'HIGH':
      return 'bg-amber-500/20 text-amber-300 border-amber-500/40'
    case 'MODERATE':
      return 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30'
    default:
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
  }
}

export function ConjunctionRadar({
  selectedSatelliteId,
  onSelectSatellite,
}: {
  selectedSatelliteId?: string
  onSelectSatellite?: (noradId: string) => void
}) {
  const [targetId, setTargetId] = useState(selectedSatelliteId || '25544')
  const [hours, setHours] = useState(12)
  const [thresholdKm, setThresholdKm] = useState(250)
  const [data, setData] = useState<ConjunctionScreenResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { authToken, setProgress } = useOrbitlyStore()

  const runScreen = async (tid = targetId) => {
    setLoading(true)
    setError(null)
    try {
      const res = await screenConjunctions(tid, hours, thresholdKm)
      setData(res)
      if (authToken) {
        trackProgress(authToken, 'conjunction_screened', tid)
          .then((p) => setProgress(p.progress))
          .catch(() => {})
      }
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Failed to run conjunction screening')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    runScreen(targetId)
  }, [])

  useEffect(() => {
    if (selectedSatelliteId && selectedSatelliteId !== targetId) {
      setTargetId(selectedSatelliteId)
      runScreen(selectedSatelliteId)
    }
  }, [selectedSatelliteId])

  return (
    <div className="bg-slate-900/75 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 text-rose-400 text-xs font-mono font-bold uppercase tracking-widest mb-1.5">
            <ShieldAlert className="w-4 h-4" />
            Orbital Safety & Debris Collision Radar
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            Live SGP4 Conjunction Screening
          </h2>
          <p className="text-slate-400 text-sm mt-1">
            Propagates 3D ECI trajectories against tracked Cosmos-2251 debris &amp; active LEO traffic to flag close approaches and estimate avoidance Δv.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={targetId}
            onChange={(e) => {
              setTargetId(e.target.value)
              runScreen(e.target.value)
            }}
            className="bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-cyan-500"
          >
            {TARGET_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
            {!TARGET_PRESETS.some((p) => p.id === targetId) && (
              <option value={targetId}>Selected NORAD #{targetId}</option>
            )}
          </select>

          <select
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
            className="bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-2"
          >
            <option value={6}>Next 6h</option>
            <option value={12}>Next 12h</option>
            <option value={24}>Next 24h</option>
          </select>

          <button
            onClick={() => runScreen(targetId)}
            disabled={loading}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Screening...' : 'Screen Orbit'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs mb-4">
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5">
              <div className="text-slate-400 text-[11px] uppercase">Target Altitude</div>
              <div className="text-white text-lg font-mono font-bold">{data.target_altitude_km} km</div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5">
              <div className="text-slate-400 text-[11px] uppercase">Debris Screened</div>
              <div className="text-cyan-300 text-lg font-mono font-bold">{data.debris_screened}</div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5">
              <div className="text-slate-400 text-[11px] uppercase">Close Approaches</div>
              <div className="text-amber-300 text-lg font-mono font-bold">{data.alerts_count}</div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5">
              <div className="text-slate-400 text-[11px] uppercase">Highest Risk</div>
              <div className="mt-1">
                <span className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border ${riskBadge(data.highest_risk)}`}>
                  {data.highest_risk}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-cyan-500/5 border border-cyan-500/20 rounded-2xl p-4 mb-5 flex items-start gap-3">
            <Sparkles className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <p className="text-slate-200 text-xs sm:text-sm leading-relaxed">{data.ai_brief}</p>
          </div>

          {data.events.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-sm border border-dashed border-slate-800 rounded-2xl">
              No conjunctions under {thresholdKm} km in the next {data.window_hours}h. Try increasing the window or threshold.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-800">
                    <th className="py-2.5 pr-3">Chaser Object</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Miss Distance</th>
                    <th className="py-2.5 px-3">Rel. Velocity</th>
                    <th className="py-2.5 px-3">TCA</th>
                    <th className="py-2.5 px-3">Est. Δv</th>
                    <th className="py-2.5 pl-3 text-right">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {data.events.slice(0, 10).map((ev) => (
                    <tr key={`${ev.chaser_id}-${ev.tca_utc}`} className="hover:bg-slate-800/30 transition">
                      <td className="py-2.5 pr-3">
                        <button
                          onClick={() => onSelectSatellite?.(ev.chaser_id)}
                          className="text-cyan-300 hover:text-cyan-200 font-medium flex items-center gap-1.5 cursor-pointer"
                        >
                          <Crosshair className="w-3 h-3" />
                          {ev.chaser_name}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300 font-mono">{ev.chaser_type}</td>
                      <td className="py-2.5 px-3 text-white font-mono font-bold">{ev.miss_distance_km} km</td>
                      <td className="py-2.5 px-3 text-slate-300 font-mono">{ev.relative_velocity_km_s} km/s</td>
                      <td className="py-2.5 px-3 text-slate-300 font-mono">in {ev.minutes_to_tca}m</td>
                      <td className="py-2.5 px-3 text-amber-300 font-mono">{ev.avoidance_delta_v_m_s} m/s</td>
                      <td className="py-2.5 pl-3 text-right">
                        <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${riskBadge(ev.risk_level)}`}>
                          {ev.risk_level}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
