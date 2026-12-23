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
    <div className="bg-[#0C1017] border border-white/10 rounded-xl p-5 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6 pb-4 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono mb-1">
            <Globe2 className="w-4 h-4" />
            Earth Observation &amp; Disaster Response
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold text-zinc-100">
            Climate &amp; Crisis Pass Planner
          </h2>
          <p className="text-zinc-400 text-xs sm:text-sm mt-1">
            Real SGP4 overhead pass windows (AOS, max elevation, LOS) for weather and mapping satellites over any target zone.
          </p>
        </div>

        <button
          onClick={() => runPredict(lat, lon, locationName)}
          disabled={loading}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition cursor-pointer self-start lg:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Computing...' : 'Predict 24h Passes'}
        </button>
      </div>

      {/* Preset Disaster Zones */}
      <div className="flex flex-wrap gap-2 mb-4">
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
              className={`text-xs px-3 py-1.5 rounded-lg border transition cursor-pointer ${
                active
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200 font-medium'
                  : 'bg-[#07090D] border-white/10 text-zinc-400 hover:text-zinc-200'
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
          className="sm:col-span-2 bg-[#07090D] border border-white/10 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
        />
        <input
          type="number"
          step="0.01"
          value={lat}
          onChange={(e) => setLat(Number(e.target.value))}
          placeholder="Latitude"
          className="bg-[#07090D] border border-white/10 rounded-lg px-3 py-2 text-xs text-zinc-100 font-mono tabular-nums focus:outline-none focus:border-emerald-500"
        />
        <input
          type="number"
          step="0.01"
          value={lon}
          onChange={(e) => setLon(Number(e.target.value))}
          placeholder="Longitude"
          className="bg-[#07090D] border border-white/10 rounded-lg px-3 py-2 text-xs text-zinc-100 font-mono tabular-nums focus:outline-none focus:border-emerald-500"
        />
      </div>

      {data && (
        <>
          <div className="bg-[#07090D] border border-white/10 rounded-lg p-3.5 mb-5">
            <div className="text-[11px] font-mono text-zinc-500 mb-1">Mission Brief</div>
            <p className="text-zinc-200 text-xs sm:text-sm leading-relaxed">{data.ai_brief}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.passes.slice(0, 6).map((p) => (
              <div
                key={`${p.satellite_id}-${p.aos_utc}`}
                onClick={() => onSelectSatellite?.(p.satellite_id)}
                className="bg-[#07090D] border border-white/10 hover:border-emerald-500/40 rounded-lg p-4 transition cursor-pointer"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-zinc-100 font-medium text-sm truncate">{p.satellite_name}</span>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md border ${qualityBadge(p.quality)}`}>
                    {p.max_elevation_deg}° {p.quality}
                  </span>
                </div>
                <div className="text-emerald-400/90 text-[11px] mb-3">{p.sensor_mission}</div>
                <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono tabular-nums">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-sky-400" />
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
