"""
Pydantic Models for Expanded ORBITLY Features:
- Launches (Live rocket launch schedules & mission profiles)
- Space Concepts (Dual-mode explanations ELI10 & College with visual cues)
- Personalized Dashboard (Students, Astronomers, Small Businesses, Educators)
- Ask ORBITLY Assistant (Conversational Q&A with verified data & citations)
"""
from __future__ import annotations
from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


# ── Rocket Launches ──────────────────────────────────────
class RocketLaunch(BaseModel):
    id: str
    name: str
    provider: str                    # SpaceX, NASA, ISRO, Rocket Lab, ESA
    vehicle: str                     # Falcon 9, Starship, PSLV, Ariane 6
    pad: str                         # Cape Canaveral SLC-40, Satish Dhawan, etc.
    window_start: datetime
    status: str                      # Go, TBD, Success, In Flight
    orbit_type: str                  # LEO, GTO, Lunar, Deep Space
    payload_description: str
    mission_type: str                # Communications, Crew, Earth Observation, Planetary
    countdown_seconds: Optional[int] = None
    webcast_url: Optional[str] = None


# ── Space Concepts ──────────────────────────────────────
class SpaceConcept(BaseModel):
    slug: str
    title: str
    tagline: str
    icon: str
    eli10: str                       # Explain like I'm 10 years old
    college: str                     # College / Aerospace Engineering explanation
    formula: Optional[str] = None    # Mathematical formula
    real_example_name: str           # e.g., ISS (ZARYA)
    real_example_id: str             # e.g., 25544
    real_example_stat: str           # e.g., "7.66 km/s at 420 km altitude"
    visual_type: str                 # ellipse, tilt, velocity_curve, altitude_scale


# ── Personalized Dashboard ──────────────────────────────
class QuizQuestion(BaseModel):
    id: int
    question: str
    options: List[str]
    correct_index: int
    explanation: str
    hint: str


class VisiblePass(BaseModel):
    satellite_name: str
    norad_id: int
    rise_time: str
    max_elevation: str
    magnitude: str                   # e.g. -3.2 (very bright)
    naked_eye: bool
    direction: str                   # e.g. "SW to NE"


class CommercialService(BaseModel):
    category: str                    # Broadband, Optical Imaging, SAR, IoT
    constellation: str               # Starlink, Planet SkySat, Capella Space
    resolution: Optional[str] = None # e.g. "0.5m GSD"
    revisit_rate: str                # e.g. "Daily / 90 mins"
    business_use_case: str


class ClassroomTopic(BaseModel):
    grade_level: str                 # Middle School, High School, College
    title: str
    physics_principle: str           # Newton's Gravity, Kepler's 3rd Law, Centripetal Force
    activity: str
    satellite_lab: str


class RoleDashboardData(BaseModel):
    role: str                        # student, astronomer, business, educator
    headline: str
    subtext: str
    quick_stats: Dict[str, str]
    quiz: Optional[List[QuizQuestion]] = None
    visible_passes: Optional[List[VisiblePass]] = None
    commercial_services: Optional[List[CommercialService]] = None
    classroom_topics: Optional[List[ClassroomTopic]] = None


# ── Ask ORBITLY Assistant ────────────────────────────────
class AssistantQuery(BaseModel):
    question: str
    satellite_id: Optional[str] = None
    mode: Optional[str] = "balanced"  # eli10, college, balanced


class AssistantDataPoint(BaseModel):
    label: str
    value: str
    unit: Optional[str] = None


class AssistantResponse(BaseModel):
    question: str
    answer: str
    eli10_summary: str
    verified: bool
    data_points: List[AssistantDataPoint]
    source: str
    visual_cue: Optional[str] = None
    suggested_followups: List[str]


# ── Space Debris & Conjunction Radar ─────────────────────
class ConjunctionEvent(BaseModel):
    target_id: str
    target_name: str
    chaser_id: str
    chaser_name: str
    chaser_type: str                 # DEBRIS, ROCKET BODY, PAYLOAD
    miss_distance_km: float
    relative_velocity_km_s: float
    tca_utc: datetime
    minutes_to_tca: float
    risk_level: str                  # CRITICAL, HIGH, MODERATE, LOW
    avoidance_delta_v_m_s: float
    chaser_altitude_km: Optional[float] = None


class ConjunctionScreenResponse(BaseModel):
    target_id: str
    target_name: str
    target_altitude_km: float
    window_hours: int
    screened_objects: int
    debris_screened: int
    alerts_count: int
    highest_risk: str
    events: List[ConjunctionEvent]
    ai_brief: str
    computed_at: datetime


# ── Earth Observation & Disaster Pass Planner ────────────
class DisasterZonePreset(BaseModel):
    id: str
    name: str
    hazard_type: str
    lat: float
    lon: float
    description: str


class SatellitePassWindow(BaseModel):
    satellite_id: str
    satellite_name: str
    sensor_mission: str
    aos_utc: datetime
    max_elevation_utc: datetime
    los_utc: datetime
    max_elevation_deg: float
    min_ground_distance_km: float
    duration_minutes: float
    minutes_until_aos: float
    quality: str                     # OPTIMAL (>=45 deg), GOOD (>=20 deg), GRAZING (<20 deg)


class PassPredictResponse(BaseModel):
    location_name: str
    lat: float
    lon: float
    window_hours: int
    satellites_evaluated: int
    passes_found: int
    passes: List[SatellitePassWindow]
    ai_brief: str
    computed_at: datetime


# ── Validation & Accuracy Benchmark ──────────────────────
class ValidationCheck(BaseModel):
    name: str
    category: str
    passed: bool
    measured_value: str
    expected_range: str
    details: str


class ValidationReport(BaseModel):
    overall_passed: bool
    checks_passed: int
    checks_total: int
    sgp4_available: bool
    catalog_total: int
    debris_tracked: int
    checks: List[ValidationCheck]
    computed_at: datetime


# ── ML Solar-Storm Orbital Decay Predictor ───────────────
class SpaceWeatherStatus(BaseModel):
    kp_index: float
    f107_flux: float
    storm_level: str                 # QUIET, ACTIVE, G1 MINOR STORM, G2+ GEOMAGNETIC STORM
    source: str
    observed_at: datetime


class DecayCurvePoint(BaseModel):
    day: int
    quiet_alt_km: float
    storm_alt_km: float


class DecayPredictResponse(BaseModel):
    satellite_id: str
    satellite_name: str
    current_altitude_km: float
    bstar_drag: float
    space_weather: SpaceWeatherStatus
    quiet_decay_km_per_week: float
    storm_decay_km_per_week: float
    drag_anomaly_multiplier: float
    estimated_lifetime_days: Optional[float] = None
    lifetime_label: str
    reentry_risk: str                # CRITICAL, ELEVATED, MODERATE, NOMINAL
    decay_curve: List[DecayCurvePoint]
    ai_brief: str
    computed_at: datetime


# ── Interactive Dodge-Maneuver Simulator ─────────────────
class DodgeCurvePoint(BaseModel):
    delta_v_m_s: float
    miss_distance_km: float


class DodgeSimulateResponse(BaseModel):
    target_id: str
    target_name: str
    baseline_miss_km: float
    delta_v_m_s: float
    lead_orbits: int
    new_miss_km: float
    separation_gain_km: float
    altitude_change_km: float
    fuel_mass_fraction_pct: float
    safe_clearance: bool             # >= 10 km miss distance
    curve: List[DodgeCurvePoint]


# ── Orbital Shell Debris Congestion Heatmap ──────────────
class AltitudeShellBin(BaseModel):
    shell_label: str
    min_alt_km: int
    max_alt_km: int
    total_objects: int
    payloads: int
    debris: int
    rocket_bodies: int
    congestion_index: int            # 0 - 100 normalized
    kessler_risk: str                # CRITICAL, HIGH, MODERATE, LOW


class ShellCongestionResponse(BaseModel):
    total_leo_objects: int
    peak_shell: str
    shells: List[AltitudeShellBin]
    computed_at: datetime
