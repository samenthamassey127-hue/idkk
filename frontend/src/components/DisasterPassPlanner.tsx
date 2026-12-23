import { useState, useEffect } from 'react'
import { Globe2, Compass, Clock, Sparkles, RefreshCw } from 'lucide-react'
import { getDisasterPresets, predictPasses, trackProgress } from '../api/client'
import { useOrbitlyStore } from '../store/orbitly'
import type { DisasterZonePreset, PassPredictResponse } from '../types/satellite'

function qualityBadge(q: string) {
  if (q === 'OPTIMAL') return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
  if (q === 'GOOD') return 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
  return 'bg-slate-700/40 text-slate-300 border-slate-600'
}

export function DisasterPassPlanner({
  onSelectSatellite,
}: {
  onSelectSatellite?: (noradId: string) => void
}) {
  const [presets, setPresets] = useState<DisasterZonePreset[]>([])
  const [lat, setLat] = useState(19.076)
  const [lon, setLon] = useState(72.8777)
  const [locationName, setLocationName] = useState('Mumbai Coastal Flood Zone')
  const [data, setData] = useState<PassPredictResponse | null>(null)
  const [loading, setLoading] = useState(false)

  const { authToken, setProgress } = useOrbitlyStore()

  const runPredict = async (targetLat = lat, targetLon = lon, name = locationName) => {
    setLoading(true)
    try {
      const res = await predictPasses(targetLat, targetLon, name, 24)
      setData(res)
      if (authToken) {
        trackProgress(authToken, 'pass_planned', name)
          .then((p) => setProgress(p.progress))
          .catch(() => {})
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    getDisasterPresets().then(setPresets).catch(() => {})
    runPredict(19.076, 72.8777, 'Mumbai Coastal Flood Zone')
  }, [])

  return (
    <div className="bg-slate-900/75 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono font-bold uppercase tracking-widest mb-1.5">
            <Globe2 className="w-4 h-4" />
            Earth Observation &amp; Disaster Response
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            Climate &amp; Crisis Satellite Pass Planner
          </h2>
          <p className="text-slate-400 text-sm mt-1">
            Computes real SGP4 overhead pass windows (AOS, Max Elevation, LOS) for Earth-Observation &amp; Weather satellites over any disaster zone.
          </p>
        </div>

        <button
          onClick={() => runPredict(lat, lon, locationName)}
          disabled={loading}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-xs font-semibold transition cursor-pointer self-start lg:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Computing Passes...' : 'Predict 24h Passes'}
        </button>
      </div>

      {/* Preset Disaster Zones */}
      <div className="flex flex-wrap gap-2 mb-5">
        {presets.map((p) => {
          const active = locationName === p.name
          return (
            <button
              key={p.id}
              onClick={() => {
                setLat(p.lat)
                setLon(p.lon)
                setLocationName(p.name)
                runPredict(p.lat, p.lon, p.name)
              }}
              className={`text-xs px-3 py-1.5 rounded-full border transition cursor-pointer ${
                active
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-semibold'
                  : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              {p.name}
            </button>
          )
        })}
      </div>

      {/* Custom Coordinates */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-5">
        <input
          type="text"
          value={locationName}
          onChange={(e) => setLocationName(e.target.value)}
          placeholder="Region Name"
          className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
        />
        <input
          type="number"
          step="0.01"
          value={lat}
          onChange={(e) => setLat(Number(e.target.value))}
          placeholder="Latitude"
          className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
        />
        <input
          type="number"
          step="0.01"
          value={lon}
          onChange={(e) => setLon(Number(e.target.value))}
          placeholder="Longitude"
          className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
        />
      </div>

      {data && (
        <>
          <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-4 mb-5 flex items-start gap-3">
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-slate-200 text-xs sm:text-sm leading-relaxed">{data.ai_brief}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.passes.slice(0, 6).map((p) => (
              <div
                key={`${p.satellite_id}-${p.aos_utc}`}
                onClick={() => onSelectSatellite?.(p.satellite_id)}
                className="bg-slate-950/70 border border-slate-800 hover:border-emerald-500/40 rounded-2xl p-4 transition cursor-pointer"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-white font-semibold text-sm truncate">{p.satellite_name}</span>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${qualityBadge(p.quality)}`}>
                    {p.max_elevation_deg}° {p.quality}
                  </span>
                </div>
                <div className="text-emerald-300/90 text-[11px] mb-3">{p.sensor_mission}</div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-cyan-400" />
                    AOS in {p.minutes_until_aos}m
                  </span>
                  <span className="flex items-center gap-1">
                    <Compass className="w-3 h-3 text-amber-400" />
                    {p.duration_minutes}m window
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
