import { useState, useEffect } from 'react'
import { ShieldAlert, RefreshCw, Crosshair, Flame, Layers } from 'lucide-react'
import {
  getShellCongestion,
  screenConjunctions,
  simulateDodgeManeuver,
  trackProgress,
} from '../api/client'
import { useOrbitlyStore } from '../store/orbitly'
import type {
  ConjunctionScreenResponse,
  DodgeSimulateResponse,
  ShellCongestionResponse,
} from '../types/satellite'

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
  const [subTab, setSubTab] = useState<'alerts' | 'dodge' | 'heatmap'>('alerts')
  const [targetId, setTargetId] = useState(selectedSatelliteId || '25544')
  const [hours, setHours] = useState(12)
  const [thresholdKm] = useState(250)
  const [data, setData] = useState<ConjunctionScreenResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Dodge Simulator state
  const [baselineMissKm, setBaselineMissKm] = useState(2.4)
  const [deltaV, setDeltaV] = useState(0.5)
  const [leadOrbits, setLeadOrbits] = useState(3)
  const [simData, setSimData] = useState<DodgeSimulateResponse | null>(null)

  // Shell Congestion state
  const [congestion, setCongestion] = useState<ShellCongestionResponse | null>(null)

  const { authToken, setProgress } = useOrbitlyStore()

  const runScreen = async (tid = targetId) => {
    setLoading(true)
    setError(null)
    try {
      const res = await screenConjunctions(tid, hours, thresholdKm)
      setData(res)
      if (res.events.length > 0) {
        setBaselineMissKm(Math.max(0.5, res.events[0].miss_distance_km))
      }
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

  const runSim = async (tid = targetId, base = baselineMissKm, dv = deltaV, orb = leadOrbits) => {
    try {
      const res = await simulateDodgeManeuver(tid, base, dv, orb)
      setSimData(res)
    } catch {
      // ignore transient error
    }
  }

  useEffect(() => {
    runScreen(targetId)
    getShellCongestion().then(setCongestion).catch(() => {})
  }, [])

  useEffect(() => {
    if (selectedSatelliteId && selectedSatelliteId !== targetId) {
      setTargetId(selectedSatelliteId)
      runScreen(selectedSatelliteId)
    }
  }, [selectedSatelliteId])

  useEffect(() => {
    if (subTab === 'dodge') {
      runSim(targetId, baselineMissKm, deltaV, leadOrbits)
    }
  }, [subTab, targetId, baselineMissKm, deltaV, leadOrbits])

  const renderDodgeCurve = () => {
    if (!simData || simData.curve.length === 0) return null
    const pts = simData.curve
    const maxMiss = Math.max(...pts.map((p) => p.miss_distance_km), 15)
    const w = 560
    const h = 160
    const padX = 34
    const padY = 18

    const toX = (dv: number) => padX + (dv / 2.0) * (w - padX * 2)
    const toY = (m: number) => padY + (1 - m / maxMiss) * (h - padY * 2)
    const poly = pts.map((p) => `${toX(p.delta_v_m_s).toFixed(1)},${toY(p.miss_distance_km).toFixed(1)}`).join(' ')
    const safeY = toY(10.0)

    return (
      <div className="liquid-glass-subtle rounded-xl p-4">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="text-zinc-200 font-medium">Miss Distance vs. Burn Δv</span>
          <span className="text-emerald-400 font-mono text-[11px]">10 km Safe Threshold</span>
        </div>
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-36 overflow-visible">
          <line x1={padX} y1={safeY} x2={w - padX} y2={safeY} stroke="rgba(52,211,153,0.45)" strokeDasharray="4 4" />
          <polyline fill="none" stroke="#38bdf8" strokeWidth="2.5" points={poly} />
          <circle cx={toX(simData.delta_v_m_s)} cy={toY(simData.new_miss_km)} r="5" fill="#f59e0b" />
          <text x={padX} y={h - 2} fill="#71717a" fontSize="10" fontFamily="monospace">0.0 m/s</text>
          <text x={w - padX - 40} y={h - 2} fill="#71717a" fontSize="10" fontFamily="monospace">2.0 m/s</text>
        </svg>
      </div>
    )
  }

  return (
    <div className="liquid-glass rounded-2xl p-6 sm:p-8 space-y-6">
      {/* Header + Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2 text-rose-400 text-xs font-mono mb-1">
            <ShieldAlert className="w-4 h-4" />
            Orbital Safety &amp; Collision Avoidance
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold text-zinc-100">
            Debris Radar &amp; Dodge Simulator
          </h2>
          <p className="text-zinc-400 text-xs sm:text-sm mt-1">
            Screen SGP4 trajectories against Cosmos-2251 debris, simulate avoidance burns, and inspect LEO congestion shells.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={targetId}
            onChange={(e) => {
              setTargetId(e.target.value)
              runScreen(e.target.value)
            }}
            className="liquid-glass-subtle text-zinc-100 text-xs rounded-xl px-3 py-2 focus:outline-none"
          >
            {TARGET_PRESETS.map((p) => (
              <option key={p.id} value={p.id} className="bg-zinc-950">
                {p.label}
              </option>
            ))}
            {!TARGET_PRESETS.some((p) => p.id === targetId) && (
              <option value={targetId} className="bg-zinc-950">Selected NORAD #{targetId}</option>
            )}
          </select>

          <select
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
            className="liquid-glass-subtle text-zinc-100 text-xs rounded-xl px-3 py-2"
          >
            <option value={6} className="bg-zinc-950">Next 6h</option>
            <option value={12} className="bg-zinc-950">Next 12h</option>
            <option value={24} className="bg-zinc-950">Next 24h</option>
          </select>

          <button
            onClick={() => runScreen(targetId)}
            disabled={loading}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Screening...' : 'Screen Orbit'}
          </button>
        </div>
      </div>

      {/* Clean Sub-Tabs to avoid congestion */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setSubTab('alerts')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
            subTab === 'alerts'
              ? 'bg-white/15 text-white border border-white/20'
              : 'liquid-glass-subtle text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
          Screening Alerts
        </button>
        <button
          onClick={() => setSubTab('dodge')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
            subTab === 'dodge'
              ? 'bg-white/15 text-white border border-white/20'
              : 'liquid-glass-subtle text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Flame className="w-3.5 h-3.5 text-amber-400" />
          Dodge Simulator
        </button>
        <button
          onClick={() => setSubTab('heatmap')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
            subTab === 'heatmap'
              ? 'bg-white/15 text-white border border-white/20'
              : 'liquid-glass-subtle text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5 text-sky-400" />
          Debris Shell Heatmap
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
          {error}
        </div>
      )}

      {/* TAB 1: Screening Alerts */}
      {subTab === 'alerts' && data && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="liquid-glass-subtle rounded-xl p-4">
              <div className="text-zinc-400 text-[11px] font-mono">Target Altitude</div>
              <div className="text-zinc-100 text-lg font-mono font-semibold tabular-nums">{data.target_altitude_km} km</div>
            </div>
            <div className="liquid-glass-subtle rounded-xl p-4">
              <div className="text-zinc-400 text-[11px] font-mono">Debris Screened</div>
              <div className="text-sky-300 text-lg font-mono font-semibold tabular-nums">{data.debris_screened}</div>
            </div>
            <div className="liquid-glass-subtle rounded-xl p-4">
              <div className="text-zinc-400 text-[11px] font-mono">Close Approaches</div>
              <div className="text-amber-300 text-lg font-mono font-semibold tabular-nums">{data.alerts_count}</div>
            </div>
            <div className="liquid-glass-subtle rounded-xl p-4">
              <div className="text-zinc-400 text-[11px] font-mono">Highest Risk</div>
              <div className="mt-1">
                <span className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md border ${riskBadge(data.highest_risk)}`}>
                  {data.highest_risk}
                </span>
              </div>
            </div>
          </div>

          <div className="liquid-glass-subtle rounded-xl p-4">
            <div className="text-[11px] font-mono text-zinc-400 mb-1">Operator Brief</div>
            <p className="text-zinc-200 text-xs sm:text-sm leading-relaxed">{data.ai_brief}</p>
          </div>

          {data.events.length === 0 ? (
            <div className="text-center py-8 text-zinc-400 text-sm liquid-glass-subtle rounded-xl">
              No close approaches under {thresholdKm} km in the next {data.window_hours}h. Switch to <strong className="text-zinc-200">Dodge Simulator</strong> to test maneuver scenarios.
            </div>
          ) : (
            <div className="overflow-x-auto liquid-glass-subtle rounded-xl p-3">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-zinc-400 border-b border-white/10">
                    <th className="py-2.5 pr-3">Chaser Object</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Miss Distance</th>
                    <th className="py-2.5 px-3">Rel. Velocity</th>
                    <th className="py-2.5 px-3">TCA</th>
                    <th className="py-2.5 px-3">Action</th>
                    <th className="py-2.5 pl-3 text-right">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {data.events.slice(0, 8).map((ev) => (
                    <tr key={`${ev.chaser_id}-${ev.tca_utc}`} className="hover:bg-white/[0.03] transition">
                      <td className="py-2.5 pr-3">
                        <button
                          onClick={() => onSelectSatellite?.(ev.chaser_id)}
                          className="text-sky-300 hover:text-sky-200 font-medium flex items-center gap-1.5 cursor-pointer"
                        >
                          <Crosshair className="w-3 h-3" />
                          {ev.chaser_name}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-zinc-300 font-mono">{ev.chaser_type}</td>
                      <td className="py-2.5 px-3 text-white font-mono font-bold tabular-nums">{ev.miss_distance_km} km</td>
                      <td className="py-2.5 px-3 text-zinc-300 font-mono tabular-nums">{ev.relative_velocity_km_s} km/s</td>
                      <td className="py-2.5 px-3 text-zinc-300 font-mono tabular-nums">in {ev.minutes_to_tca}m</td>
                      <td className="py-2.5 px-3">
                        <button
                          onClick={() => {
                            setBaselineMissKm(Math.max(0.5, ev.miss_distance_km))
                            setSubTab('dodge')
                          }}
                          className="text-[11px] text-amber-300 hover:text-amber-200 underline cursor-pointer"
                        >
                          Simulate Burn
                        </button>
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border ${riskBadge(ev.risk_level)}`}>
                          {ev.risk_level}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Interactive Dodge Simulator */}
      {subTab === 'dodge' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="liquid-glass-subtle rounded-xl p-4 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Burn Δv</span>
                <span className="text-amber-300 font-mono font-semibold">{deltaV.toFixed(2)} m/s</span>
              </div>
              <input
                type="range"
                min="0"
                max="2"
                step="0.05"
                value={deltaV}
                onChange={(e) => setDeltaV(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>

            <div className="liquid-glass-subtle rounded-xl p-4 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Lead Time</span>
                <span className="text-sky-300 font-mono font-semibold">{leadOrbits} orbits</span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                step="1"
                value={leadOrbits}
                onChange={(e) => setLeadOrbits(Number(e.target.value))}
                className="w-full accent-sky-400 cursor-pointer"
              />
            </div>

            <div className="liquid-glass-subtle rounded-xl p-4 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Initial Miss Distance</span>
                <span className="text-rose-300 font-mono font-semibold">{baselineMissKm.toFixed(1)} km</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="15"
                step="0.5"
                value={baselineMissKm}
                onChange={(e) => setBaselineMissKm(Number(e.target.value))}
                className="w-full accent-rose-400 cursor-pointer"
              />
            </div>
          </div>

          {simData && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="liquid-glass-subtle rounded-xl p-4">
                  <div className="text-zinc-400 text-[11px] font-mono">New Miss Distance</div>
                  <div className="text-emerald-300 text-xl font-mono font-semibold tabular-nums">
                    {simData.new_miss_km} km
                  </div>
                </div>
                <div className="liquid-glass-subtle rounded-xl p-4">
                  <div className="text-zinc-400 text-[11px] font-mono">Separation Gain</div>
                  <div className="text-sky-300 text-xl font-mono font-semibold tabular-nums">
                    +{simData.separation_gain_km} km
                  </div>
                </div>
                <div className="liquid-glass-subtle rounded-xl p-4">
                  <div className="text-zinc-400 text-[11px] font-mono">Propellant Used</div>
                  <div className="text-zinc-100 text-xl font-mono font-semibold tabular-nums">
                    {simData.fuel_mass_fraction_pct}%
                  </div>
                </div>
                <div className="liquid-glass-subtle rounded-xl p-4">
                  <div className="text-zinc-400 text-[11px] font-mono">Clearance Status</div>
                  <div className="mt-1">
                    <span
                      className={`text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-md border ${
                        simData.safe_clearance
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-red-500/20 text-red-300 border-red-500/40'
                      }`}
                    >
                      {simData.safe_clearance ? 'SAFE (>=10 km)' : 'AT RISK (<10 km)'}
                    </span>
                  </div>
                </div>
              </div>

              {renderDodgeCurve()}
            </>
          )}
        </div>
      )}

      {/* TAB 3: Orbital Shell Debris Congestion Heatmap */}
      {subTab === 'heatmap' && congestion && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
            <span>
              Tracked LEO objects: <strong className="text-zinc-100 font-mono">{congestion.total_leo_objects}</strong>
            </span>
            <span>
              Peak Congestion Shell: <strong className="text-rose-300 font-mono">{congestion.peak_shell}</strong>
            </span>
          </div>

          <div className="space-y-3">
            {congestion.shells.map((s) => {
              const isTargetHere =
                data && data.target_altitude_km >= s.min_alt_km && data.target_altitude_km < s.max_alt_km
              return (
                <div
                  key={s.shell_label}
                  className={`liquid-glass-subtle rounded-xl p-4 ${
                    isTargetHere ? 'ring-1 ring-sky-400/60' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-zinc-100 font-mono text-xs font-semibold">{s.shell_label}</span>
                      {isTargetHere && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-300 border border-sky-500/30">
                          {data?.target_name} sits here
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-mono">
                      <span className="text-rose-300">{s.debris} debris</span>
                      <span className="text-sky-300">{s.payloads} payloads</span>
                      <span className={`px-2 py-0.5 rounded-md border text-[10px] ${riskBadge(s.kessler_risk)}`}>
                        {s.kessler_risk}
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-white/5 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-400 via-amber-400 to-rose-500 transition-all"
                      style={{ width: `${Math.max(4, s.congestion_index)}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
