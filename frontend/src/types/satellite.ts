// Satellite types — mirrors the Python Pydantic models exactly

export interface OrbitalElements {
  inclination_deg: number | null
  raan_deg: number | null
  eccentricity: number | null
  arg_perigee_deg: number | null
  mean_anomaly_deg: number | null
  mean_motion_rev_per_day: number | null
  epoch: string | null
  bstar: number | null
}

export interface DerivedOrbitalData {
  altitude_km: number | null
  apogee_km: number | null
  perigee_km: number | null
  period_minutes: number | null
  velocity_km_s: number | null
  orbit_type: 'LEO' | 'MEO' | 'GEO' | 'HEO' | null
  latitude: number | null
  longitude: number | null
  position_x: number | null
  position_y: number | null
  position_z: number | null
}

export interface LaunchInfo {
  launch_date: string | null
  launch_site: string | null
  rocket: string | null
  mission_description: string | null
  mission_type: string | null
}

export interface FieldExplanation {
  field: string
  value: string
  unit: string | null
  explanation: string
  analogy: string | null
}

export interface SatelliteModel {
  id: string
  norad_id: number
  name: string
  international_designator: string | null
  object_type: string | null
  operational_status: string | null
  country: string | null
  owner: string | null
  tle_line1: string | null
  tle_line2: string | null
  orbital_elements: OrbitalElements | null
  derived: DerivedOrbitalData | null
  launch: LaunchInfo | null
  explanations: FieldExplanation[] | null
  source: string
  last_updated: string
  is_stale: boolean
}

export interface SatelliteListItem {
  id: string
  norad_id: number
  name: string
  orbit_type: string | null
  altitude_km: number | null
  country: string | null
  object_type: string | null
  operational_status: string | null
  last_updated: string
  is_stale: boolean
}

export interface SearchResult {
  query: string
  total: number
  results: SatelliteListItem[]
  data_source: string
  retrieved_at: string
}

export interface SatelliteDetail {
  satellite: SatelliteModel
  explanations: FieldExplanation[]
  summary: string | null
}

export interface SatellitePosition {
  satellite_id: string
  name: string
  position: {
    lat: number
    lon: number
    alt_km: number
    velocity_km_s: number
    position_eci: { x: number; y: number; z: number }
    timestamp: string
    error: string | null
  }
  computed_at: string
  method: string
  tle_epoch: string | null
}

export interface OrbitPath {
  satellite_id: string
  name: string
  period_minutes: number | null
  orbit_path: Array<{ lat: number; lon: number; alt_km: number }>
  point_count: number
  computed_at: string
}

export interface CatalogStats {
  total: number
  payloads: number
  debris: number
  leo_count: number
  geo_count: number
  last_updated: string | null
}

// ── Extended Features Types ──────────────────────

export interface RocketLaunch {
  id: string
  name: string
  provider: string
  vehicle: string
  pad: string
  window_start: string
  status: string
  orbit_type: string
  payload_description: string
  mission_type: string
  countdown_seconds: number | null
  webcast_url: string | null
}

export interface SpaceConcept {
  slug: string
  title: string
  tagline: string
  icon: string
  eli10: string
  college: string
  formula: string | null
  real_example_name: string
  real_example_id: string
  real_example_stat: string
  visual_type: string
}

export interface QuizQuestion {
  id: number
  question: string
  options: string[]
  correct_index: number
  explanation: string
  hint: string
}

export interface VisiblePass {
  satellite_name: string
  norad_id: number
  rise_time: string
  max_elevation: string
  magnitude: string
  naked_eye: boolean
  direction: string
}

export interface CommercialService {
  category: string
  constellation: string
  resolution: string | null
  revisit_rate: string
  business_use_case: string
}

export interface ClassroomTopic {
  grade_level: string
  title: string
  physics_principle: string
  activity: string
  satellite_lab: string
}

export interface RoleDashboardData {
  role: 'student' | 'astronomer' | 'business' | 'educator'
  headline: string
  subtext: string
  quick_stats: Record<string, string>
  quiz?: QuizQuestion[]
  visible_passes?: VisiblePass[]
  commercial_services?: CommercialService[]
  classroom_topics?: ClassroomTopic[]
}

export interface AssistantQuery {
  question: string
  satellite_id?: string
  mode?: 'eli10' | 'college' | 'balanced'
}

export interface AssistantDataPoint {
  label: string
  value: string
  unit?: string | null
}

export interface AssistantResponse {
  question: string
  answer: string
  eli10_summary: string
  verified: boolean
  data_points: AssistantDataPoint[]
  source: string
  visual_cue?: string | null
  suggested_followups: string[]
}

export interface ConjunctionEvent {
  target_id: string
  target_name: string
  chaser_id: string
  chaser_name: string
  chaser_type: string
  miss_distance_km: number
  relative_velocity_km_s: number
  tca_utc: string
  minutes_to_tca: number
  risk_level: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW' | string
  avoidance_delta_v_m_s: number
  chaser_altitude_km?: number | null
}

export interface ConjunctionScreenResponse {
  target_id: string
  target_name: string
  target_altitude_km: number
  window_hours: number
  screened_objects: number
  debris_screened: number
  alerts_count: number
  highest_risk: string
  events: ConjunctionEvent[]
  ai_brief: string
  computed_at: string
}

export interface DisasterZonePreset {
  id: string
  name: string
  hazard_type: string
  lat: number
  lon: number
  description: string
}

export interface SatellitePassWindow {
  satellite_id: string
  satellite_name: string
  sensor_mission: string
  aos_utc: string
  max_elevation_utc: string
  los_utc: string
  max_elevation_deg: number
  min_ground_distance_km: number
  duration_minutes: number
  minutes_until_aos: number
  quality: 'OPTIMAL' | 'GOOD' | 'GRAZING' | string
}

export interface PassPredictResponse {
  location_name: string
  lat: number
  lon: number
  window_hours: number
  satellites_evaluated: number
  passes_found: number
  passes: SatellitePassWindow[]
  ai_brief: string
  computed_at: string
}

export interface ValidationCheck {
  name: string
  category: string
  passed: boolean
  measured_value: string
  expected_range: string
  details: string
}

export interface ValidationReport {
  overall_passed: boolean
  checks_passed: number
  checks_total: number
  sgp4_available: boolean
  catalog_total: number
  debris_tracked: number
  checks: ValidationCheck[]
  computed_at: string
}

export interface UserProfile {
  id: number
  username: string
  email: string
  role: string
  created_at: string
}

export interface UserProgress {
  xp: number
  satellites_tracked: string[]
  quizzes_completed: string[]
  quiz_score: number
  conjunctions_screened: number
  passes_planned: number
  updated_at: string
}

export interface AuthResponse {
  token: string
  user: UserProfile
  progress: UserProgress
}

export interface SpaceWeatherStatus {
  kp_index: number
  f107_flux: number
  storm_level: string
  source: string
  observed_at: string
}

export interface DecayCurvePoint {
  day: number
  quiet_alt_km: number
  storm_alt_km: number
}

export interface DecayPredictResponse {
  satellite_id: string
  satellite_name: string
  current_altitude_km: number
  bstar_drag: number
  space_weather: SpaceWeatherStatus
  quiet_decay_km_per_week: number
  storm_decay_km_per_week: number
  drag_anomaly_multiplier: number
  estimated_lifetime_days: number | null
  lifetime_label: string
  reentry_risk: string
  decay_curve: DecayCurvePoint[]
  ai_brief: string
  computed_at: string
}

export interface DodgeCurvePoint {
  delta_v_m_s: number
  miss_distance_km: number
}

export interface DodgeSimulateResponse {
  target_id: string
  target_name: string
  baseline_miss_km: number
  delta_v_m_s: number
  lead_orbits: number
  new_miss_km: number
  separation_gain_km: number
  altitude_change_km: number
  fuel_mass_fraction_pct: number
  safe_clearance: boolean
  curve: DodgeCurvePoint[]
}

export interface AltitudeShellBin {
  shell_label: string
  min_alt_km: number
  max_alt_km: number
  total_objects: number
  payloads: number
  debris: number
  rocket_bodies: number
  congestion_index: number
  kessler_risk: string
}

export interface ShellCongestionResponse {
  total_leo_objects: number
  peak_shell: string
  shells: AltitudeShellBin[]
  computed_at: string
}

