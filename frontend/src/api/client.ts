import axios from 'axios'
import type {
  SearchResult,
  SatelliteDetail,
  SatelliteListItem,
  SatellitePosition,
  OrbitPath,
  CatalogStats,
  RocketLaunch,
  SpaceConcept,
  RoleDashboardData,
  AssistantQuery,
  AssistantResponse,
  ConjunctionScreenResponse,
  DisasterZonePreset,
  PassPredictResponse,
  ValidationReport,
  AuthResponse,
  UserProfile,
  UserProgress,
  DecayPredictResponse,
  DodgeSimulateResponse,
  ShellCongestionResponse,
} from '../types/satellite'

const BASE_URL = import.meta.env.VITE_API_BASE || ''

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

// ── Satellites ─────────────────────────────────

export async function getFeaturedSatellites(limit = 12): Promise<SatelliteListItem[]> {
  const { data } = await api.get<SatelliteListItem[]>('/api/satellites/featured', {
    params: { limit },
  })
  return data
}

export async function getSatelliteDetail(id: string): Promise<SatelliteDetail> {
  const { data } = await api.get<SatelliteDetail>(`/api/satellites/${id}`)
  return data
}

export async function getSatellitePosition(id: string): Promise<SatellitePosition> {
  const { data } = await api.get<SatellitePosition>(`/api/satellites/${id}/position`)
  return data
}

export async function getSatelliteOrbit(id: string, points = 180): Promise<OrbitPath> {
  const { data } = await api.get<OrbitPath>(`/api/satellites/${id}/orbit`, {
    params: { points },
  })
  return data
}

export async function getCatalogStats(): Promise<CatalogStats> {
  const { data } = await api.get<CatalogStats>('/api/satellites/stats')
  return data
}

// ── Search ─────────────────────────────────────

export async function searchSatellites(query: string, limit = 20): Promise<SearchResult> {
  const { data } = await api.get<SearchResult>('/api/search', {
    params: { q: query, limit },
  })
  return data
}

// ── Health ─────────────────────────────────────

export async function getHealth(): Promise<{
  status: string
  timestamp: string
  cache: Record<string, unknown>
  catalog: CatalogStats
}> {
  const { data } = await api.get('/api/health')
  return data
}

// ── Extended Space Features ────────────────────

export async function getLaunches(provider?: string, missionType?: string): Promise<RocketLaunch[]> {
  const { data } = await api.get<RocketLaunch[]>('/api/launches', {
    params: { provider, mission_type: missionType },
  })
  return data
}

export async function getConcepts(): Promise<SpaceConcept[]> {
  const { data } = await api.get<SpaceConcept[]>('/api/concepts')
  return data
}

export async function getDashboardRole(role: string): Promise<RoleDashboardData> {
  const { data } = await api.get<RoleDashboardData>(`/api/dashboard/${role}`)
  return data
}

export async function askAssistant(query: AssistantQuery): Promise<AssistantResponse> {
  const { data } = await api.post<AssistantResponse>('/api/assistant/ask', query)
  return data
}

// ── Conjunctions, EO Passes & Validation ───────

export async function screenConjunctions(
  targetId = '25544',
  hours = 12,
  thresholdKm = 200
): Promise<ConjunctionScreenResponse> {
  const { data } = await api.get<ConjunctionScreenResponse>('/api/conjunctions/screen', {
    params: { target_id: targetId, hours, threshold_km: thresholdKm },
  })
  return data
}

export async function getDisasterPresets(): Promise<DisasterZonePreset[]> {
  const { data } = await api.get<DisasterZonePreset[]>('/api/passes/presets')
  return data
}

export async function predictPasses(
  lat: number,
  lon: number,
  locationName: string,
  hours = 24
): Promise<PassPredictResponse> {
  const { data } = await api.get<PassPredictResponse>('/api/passes/predict', {
    params: { lat, lon, location_name: locationName, hours },
  })
  return data
}

export async function getValidationReport(): Promise<ValidationReport> {
  const { data } = await api.get<ValidationReport>('/api/validation')
  return data
}

// ── Auth & User Progress ───────────────────────

export async function registerUser(
  username: string,
  email: string,
  password: string,
  role = 'student'
): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/api/auth/register', {
    username,
    email,
    password,
    role,
  })
  return data
}

export async function loginUser(identifier: string, password: string): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/api/auth/login', {
    identifier,
    password,
  })
  return data
}

export async function getMe(token: string): Promise<{ user: UserProfile; progress: UserProgress }> {
  const { data } = await api.get<{ user: UserProfile; progress: UserProgress }>('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  })
  return data
}

export async function logoutUser(token: string): Promise<void> {
  await api.post('/api/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } })
}

export async function trackProgress(
  token: string,
  eventType: 'satellite_viewed' | 'quiz_answered' | 'conjunction_screened' | 'pass_planned',
  itemId?: string,
  correct = false
): Promise<{ progress: UserProgress }> {
  const { data } = await api.post<{ progress: UserProgress }>(
    '/api/progress/track',
    { event_type: eventType, item_id: itemId, correct },
    { headers: { Authorization: `Bearer ${token}` } }
  )
  return data
}

// ── ML Solar-Storm Decay, Dodge Sim & Congestion ─

export async function predictOrbitalDecay(targetId = '25544'): Promise<DecayPredictResponse> {
  const { data } = await api.get<DecayPredictResponse>('/api/decay/predict', {
    params: { target_id: targetId },
  })
  return data
}

export async function simulateDodgeManeuver(
  targetId = '25544',
  baselineMissKm = 2.4,
  deltaVmS = 0.5,
  leadOrbits = 3
): Promise<DodgeSimulateResponse> {
  const { data } = await api.get<DodgeSimulateResponse>('/api/conjunctions/simulate', {
    params: {
      target_id: targetId,
      baseline_miss_km: baselineMissKm,
      delta_v_m_s: deltaVmS,
      lead_orbits: leadOrbits,
    },
  })
  return data
}

export async function getShellCongestion(): Promise<ShellCongestionResponse> {
  const { data } = await api.get<ShellCongestionResponse>('/api/conjunctions/congestion')
  return data
}

