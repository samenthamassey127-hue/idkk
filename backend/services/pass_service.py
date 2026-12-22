"""
Earth Observation (EO) & Disaster Response Pass Planner Service.
Computes real SGP4 overhead pass windows (AOS, Max Elevation, LOS) for
Earth-Observation and Weather satellites over any disaster or climate zone.
"""
from __future__ import annotations
import logging
import math
from datetime import datetime, timedelta, timezone
from typing import Optional

from config import settings
from models.features import DisasterZonePreset, SatellitePassWindow, PassPredictResponse
from services import satellite_service
from services.orbital_service import _eci_to_geodetic

logger = logging.getLogger(__name__)

EARTH_RADIUS_KM = 6371.0

DISASTER_PRESETS: list[DisasterZonePreset] = [
    DisasterZonePreset(
        id="mumbai-flood",
        name="Mumbai Coastal Flood Zone",
        hazard_type="Urban Flood & Monsoon Surge",
        lat=19.0760,
        lon=72.8777,
        description="High-density coastal flood basin requiring rapid SAR & optical inundation mapping.",
    ),
    DisasterZonePreset(
        id="bengal-cyclone",
        name="Bay of Bengal Cyclone Corridor",
        hazard_type="Tropical Cyclone",
        lat=18.5000,
        lon=86.5000,
        description="Active cyclone formation corridor monitored by NOAA/METOP/GOES weather constellations.",
    ),
    DisasterZonePreset(
        id="california-wildfire",
        name="Northern California Wildfire Belt",
        hazard_type="Wildfire & Thermal Anomaly",
        lat=39.7596,
        lon=-121.6219,
        description="Thermal hotspot and smoke plume tracking using polar-orbiting EO & weather passes.",
    ),
    DisasterZonePreset(
        id="amazon-basin",
        name="Amazon Deforestation & Drought Basin",
        hazard_type="Deforestation & Drought",
        lat=-3.4653,
        lon=-62.2159,
        description="Canopy loss and river-basin drought telemetry via multi-spectral EO satellites.",
    ),
    DisasterZonePreset(
        id="delhi-airshed",
        name="Indo-Gangetic Airshed (Delhi)",
        hazard_type="Severe Aerosol & Smog",
        lat=28.6139,
        lon=77.2090,
        description="Particulate and atmospheric column monitoring during peak inversion windows.",
    ),
]

EO_KEYWORDS = (
    "NOAA", "METOP", "SENTINEL", "LANDSAT", "TERRA", "AQUA", "SUOMI",
    "JPSS", "ISS", "RESOURCESAT", "CARTOSAT", "OCEANSAT", "RADARSAT",
    "SPOT", "WORLDVIEW", "PLEIADES", "COSMO", "ALOS", "SWOT", "METEOR",
)


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    rlat1, rlon1 = math.radians(lat1), math.radians(lon1)
    rlat2, rlon2 = math.radians(lat2), math.radians(lon2)
    dlat = rlat2 - rlat1
    dlon = rlon2 - rlon1
    a = math.sin(dlat / 2) ** 2 + math.cos(rlat1) * math.cos(rlat2) * math.sin(dlon / 2) ** 2
    return 2.0 * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(a)))


def _elevation_deg(obs_lat: float, obs_lon: float, sat_lat: float, sat_lon: float, sat_alt_km: float) -> tuple[float, float]:
    """
    Compute topocentric elevation angle (degrees) and ground distance (km)
    from observer (obs_lat, obs_lon) to sub-satellite point at altitude sat_alt_km.
    """
    ground_km = _haversine_km(obs_lat, obs_lon, sat_lat, sat_lon)
    gamma = ground_km / EARTH_RADIUS_KM
    r_sat = EARTH_RADIUS_KM + max(sat_alt_km, 100.0)
    # Slant range via law of cosines
    slant = math.sqrt(EARTH_RADIUS_KM ** 2 + r_sat ** 2 - 2.0 * EARTH_RADIUS_KM * r_sat * math.cos(gamma))
    if slant <= 0:
        return 90.0, 0.0
    sin_el = (r_sat * math.cos(gamma) - EARTH_RADIUS_KM) / slant
    el_deg = math.degrees(math.asin(max(-1.0, min(1.0, sin_el))))
    return el_deg, ground_km


def _infer_sensor_mission(name: str) -> str:
    u = name.upper()
    if "SENTINEL-1" in u or "RADARSAT" in u or "COSMO" in u or "ALOS" in u:
        return "C/X-Band SAR (Cloud-Penetrating Flood & Ground Mapping)"
    if "SENTINEL" in u or "LANDSAT" in u or "RESOURCESAT" in u or "CARTOSAT" in u:
        return "Multispectral Optical / Infrared Imaging"
    if "NOAA" in u or "METOP" in u or "SUOMI" in u or "JPSS" in u or "METEOR" in u:
        return "Thermal IR / Atmospheric Sounder & Storm Tracking"
    if "TERRA" in u or "AQUA" in u:
        return "MODIS Wildfire, Aerosol & Climate Radiometry"
    if "ISS" in u or "ZARYA" in u:
        return "Crew Earth Observation / ECOSTRESS / GEDI"
    return "Earth Observation & Environmental Telemetry"


async def _generate_pass_brief(
    location_name: str,
    lat: float,
    lon: float,
    passes: list[SatellitePassWindow],
) -> str:
    if not passes:
        return f"No LEO Earth-Observation passes above 10° elevation were found for {location_name} ({lat:.2f}°, {lon:.2f}°) in this window."

    first = passes[0]
    fallback = (
        f"Next Earth-Observation window over {location_name} ({lat:.2f}°, {lon:.2f}°): "
        f"{first.satellite_name} rises in {first.minutes_until_aos:.0f} min reaching {first.max_elevation_deg:.1f}° "
        f"max elevation ({first.quality} geometry) for {first.sensor_mission.lower()}."
    )

    api_key = settings.gemini_api_key.strip()
    if not api_key:
        return fallback

    summary_lines = "\n".join(
        f"- {p.satellite_name}: AOS in {p.minutes_until_aos:.0f}m, max el {p.max_elevation_deg:.1f}°, {p.sensor_mission}"
        for p in passes[:3]
    )
    prompt = (
        f"You are an Earth-Observation disaster response coordinator. In 2 concise sentences, "
        f"brief responders at {location_name} ({lat:.2f}°, {lon:.2f}°) on the upcoming satellite passes:\n{summary_lines}"
    )

    try:
        import httpx
        models = list(dict.fromkeys([settings.gemini_model, "gemini-3.1-flash-lite"]))
        payload = {"contents": [{"parts": [{"text": prompt}]}]}
        async with httpx.AsyncClient(timeout=8.0) as client:
            for model in models:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
                resp = await client.post(url, json=payload)
                if resp.status_code in (429, 503):
                    continue
                if resp.status_code == 200:
                    return resp.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
                break
    except Exception as e:
        logger.warning(f"[PassService] Gemini brief failed: {e}")

    return fallback


async def predict_eo_passes(
    lat: float,
    lon: float,
    location_name: str = "Custom Target Zone",
    hours: int = 24,
    min_elevation_deg: float = 10.0,
) -> PassPredictResponse:
    """Predict real SGP4 Earth-Observation passes over (lat, lon) for the next `hours`."""
    from sgp4.api import Satrec, jday

    all_sats = satellite_service.get_all_satellites()
    eo_sats = []
    for sat in all_sats:
        if not sat.tle_line1 or not sat.tle_line2 or sat.object_type == "DEBRIS":
            continue
        alt = sat.derived.altitude_km if sat.derived and sat.derived.altitude_km else 9999.0
        if alt > 1500.0:
            continue
        if any(kw in sat.name.upper() for kw in EO_KEYWORDS):
            eo_sats.append(sat)

    # Cap to keep serverless latency fast
    eo_sats = eo_sats[:45]

    now = datetime.now(timezone.utc)
    step_minutes = 2
    steps = max(30, int((hours * 60) / step_minutes))
    time_grid = [now + timedelta(minutes=i * step_minutes) for i in range(steps + 1)]
    jd_grid = [jday(dt.year, dt.month, dt.day, dt.hour, dt.minute, dt.second) for dt in time_grid]

    passes: list[SatellitePassWindow] = []

    for sat in eo_sats:
        try:
            satrec = Satrec.twoline2rv(sat.tle_line1, sat.tle_line2)
        except Exception:
            continue

        in_pass = False
        aos_dt: Optional[datetime] = None
        max_el = -90.0
        max_el_dt: Optional[datetime] = None
        min_ground = float("inf")

        for idx, (jd, fr) in enumerate(jd_grid):
            e, r, _ = satrec.sgp4(jd, fr)
            if e != 0:
                continue
            dt = time_grid[idx]
            slat, slon, salt = _eci_to_geodetic(r[0], r[1], r[2], dt)
            el_deg, ground_km = _elevation_deg(lat, lon, slat, slon, salt)

            if el_deg >= min_elevation_deg:
                if not in_pass:
                    in_pass = True
                    aos_dt = dt
                    max_el = el_deg
                    max_el_dt = dt
                    min_ground = ground_km
                else:
                    if el_deg > max_el:
                        max_el = el_deg
                        max_el_dt = dt
                    if ground_km < min_ground:
                        min_ground = ground_km
            elif in_pass and aos_dt and max_el_dt:
                los_dt = dt
                duration = max(1.0, (los_dt - aos_dt).total_seconds() / 60.0)
                quality = "OPTIMAL" if max_el >= 45.0 else ("GOOD" if max_el >= 20.0 else "GRAZING")
                passes.append(
                    SatellitePassWindow(
                        satellite_id=sat.id,
                        satellite_name=sat.name,
                        sensor_mission=_infer_sensor_mission(sat.name),
                        aos_utc=aos_dt,
                        max_elevation_utc=max_el_dt,
                        los_utc=los_dt,
                        max_elevation_deg=round(max_el, 1),
                        min_ground_distance_km=round(min_ground, 1),
                        duration_minutes=round(duration, 1),
                        minutes_until_aos=round(max(0.0, (aos_dt - now).total_seconds() / 60.0), 1),
                        quality=quality,
                    )
                )
                in_pass = False

    passes.sort(key=lambda p: p.aos_utc)
    top_passes = passes[:25]
    ai_brief = await _generate_pass_brief(location_name, lat, lon, top_passes)

    return PassPredictResponse(
        location_name=location_name,
        lat=round(lat, 4),
        lon=round(lon, 4),
        window_hours=hours,
        satellites_evaluated=len(eo_sats),
        passes_found=len(passes),
        passes=top_passes,
        ai_brief=ai_brief,
        computed_at=now,
    )
