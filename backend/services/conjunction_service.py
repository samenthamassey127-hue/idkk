"""
Conjunction & Space Debris Collision Risk Service.
Screens a target spacecraft (e.g. ISS, Tiangong, Hubble, NOAA) against tracked
orbital debris and active satellites using real SGP4 3D ECI state vector propagation.
"""
from __future__ import annotations
import logging
import math
from datetime import datetime, timedelta, timezone
from typing import Optional

from config import settings
from models.features import ConjunctionEvent, ConjunctionScreenResponse
from services import satellite_service

logger = logging.getLogger(__name__)


def _classify_risk(miss_km: float) -> str:
    if miss_km < 5.0:
        return "CRITICAL"
    if miss_km < 25.0:
        return "HIGH"
    if miss_km < 100.0:
        return "MODERATE"
    return "LOW"


def _estimate_avoidance_delta_v(miss_km: float, target_alt_km: float) -> float:
    """
    Estimate phasing delta-v (m/s) needed for a 10 km radial/in-track separation
    half an orbit prior to TCA: dv ~ (desired_shift * v_orb) / (3 * r).
    """
    r_km = 6371.0 + max(target_alt_km, 200.0)
    v_km_s = math.sqrt(398600.4418 / r_km)
    desired_shift_km = max(5.0, 15.0 - miss_km) if miss_km < 15.0 else 2.0
    dv_km_s = (desired_shift_km * v_km_s) / (3.0 * r_km)
    return round(max(0.05, dv_km_s * 1000.0), 2)


async def _generate_conjunction_brief(
    target_name: str,
    target_alt: float,
    debris_screened: int,
    events: list[ConjunctionEvent],
) -> str:
    if not events:
        return (
            f"No close approaches within the screening threshold were detected for {target_name} "
            f"({target_alt:.0f} km altitude) across {debris_screened} tracked debris objects."
        )

    top = events[0]
    fallback = (
        f"SGP4 screening of {target_name} ({target_alt:.0f} km) across {debris_screened} debris objects "
        f"flagged {len(events)} close approach(es). Closest predicted conjunction is {top.chaser_name} "
        f"({top.chaser_type}) at {top.miss_distance_km:.2f} km miss distance and {top.relative_velocity_km_s:.2f} km/s "
        f"relative velocity in {top.minutes_to_tca:.0f} min ({top.risk_level} risk; est. avoidance Δv ≈ {top.avoidance_delta_v_m_s} m/s)."
    )

    api_key = settings.gemini_api_key.strip()
    if not api_key:
        return fallback

    prompt = (
        f"You are an orbital safety officer. Summarize this live SGP4 conjunction screening in 2 concise, "
        f"actionable sentences for mission operators and students.\n"
        f"Target: {target_name} at {target_alt:.1f} km\n"
        f"Debris screened: {debris_screened}\n"
        f"Closest object: {top.chaser_name} ({top.chaser_type}), miss distance {top.miss_distance_km:.2f} km, "
        f"relative speed {top.relative_velocity_km_s:.2f} km/s, TCA in {top.minutes_to_tca:.0f} min, "
        f"risk {top.risk_level}, estimated avoidance delta-v {top.avoidance_delta_v_m_s} m/s."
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
        logger.warning(f"[ConjunctionService] Gemini brief failed: {e}")

    return fallback


async def screen_conjunctions(
    target_id: str = "25544",
    hours: int = 12,
    step_minutes: int = 5,
    threshold_km: float = 200.0,
    max_candidates: int = 250,
) -> ConjunctionScreenResponse:
    """
    Propagate target and candidate debris/satellites in 3D ECI space using SGP4
    to detect closest approaches within `threshold_km` over the next `hours`.
    """
    from sgp4.api import Satrec, jday

    target = await satellite_service.get_satellite_by_id(target_id)
    if not target or not target.tle_line1 or not target.tle_line2:
        raise ValueError(f"Target satellite '{target_id}' not found or missing TLE data.")

    target_alt = (target.derived.altitude_km if target.derived and target.derived.altitude_km else 420.0)
    target_satrec = Satrec.twoline2rv(target.tle_line1, target.tle_line2)

    now = datetime.now(timezone.utc)
    steps = max(12, int((hours * 60) / max(1, step_minutes)))

    # Precompute target ECI state vectors across time grid
    time_grid: list[datetime] = []
    jd_grid: list[tuple[float, float]] = []
    target_states: list[Optional[tuple[tuple[float, float, float], tuple[float, float, float]]]] = []

    for i in range(steps + 1):
        dt = now + timedelta(minutes=i * step_minutes)
        jd, fr = jday(dt.year, dt.month, dt.day, dt.hour, dt.minute, dt.second)
        e, r, v = target_satrec.sgp4(jd, fr)
        time_grid.append(dt)
        jd_grid.append((jd, fr))
        target_states.append((r, v) if e == 0 else None)

    # Select candidate chasers: prioritize DEBRIS and nearby altitude objects
    all_sats = satellite_service.get_all_satellites()
    debris_candidates = []
    other_candidates = []
    for sat in all_sats:
        if sat.id == target.id or not sat.tle_line1 or not sat.tle_line2:
            continue
        alt = sat.derived.altitude_km if sat.derived and sat.derived.altitude_km else None
        if alt is not None and abs(alt - target_alt) > 450.0:
            continue
        if sat.object_type == "DEBRIS":
            debris_candidates.append(sat)
        else:
            other_candidates.append(sat)

    candidates = (debris_candidates + other_candidates)[:max_candidates]
    debris_screened = sum(1 for c in candidates if c.object_type == "DEBRIS")

    events: list[ConjunctionEvent] = []
    for chaser in candidates:
        try:
            chaser_satrec = Satrec.twoline2rv(chaser.tle_line1, chaser.tle_line2)
        except Exception:
            continue

        min_dist = float("inf")
        best_idx = -1
        best_rel_v = 0.0

        for idx, (jd, fr) in enumerate(jd_grid):
            t_state = target_states[idx]
            if t_state is None:
                continue
            e, cr, cv = chaser_satrec.sgp4(jd, fr)
            if e != 0:
                continue
            tr, tv = t_state
            dx = tr[0] - cr[0]
            dy = tr[1] - cr[1]
            dz = tr[2] - cr[2]
            dist = math.sqrt(dx * dx + dy * dy + dz * dz)
            if dist < min_dist:
                min_dist = dist
                best_idx = idx
                dvx = tv[0] - cv[0]
                dvy = tv[1] - cv[1]
                dvz = tv[2] - cv[2]
                best_rel_v = math.sqrt(dvx * dvx + dvy * dvy + dvz * dvz)

        if best_idx >= 0 and min_dist <= threshold_km:
            tca_dt = time_grid[best_idx]
            mins_to_tca = max(0.0, (tca_dt - now).total_seconds() / 60.0)
            events.append(
                ConjunctionEvent(
                    target_id=target.id,
                    target_name=target.name,
                    chaser_id=chaser.id,
                    chaser_name=chaser.name,
                    chaser_type=chaser.object_type or "UNKNOWN",
                    miss_distance_km=round(min_dist, 2),
                    relative_velocity_km_s=round(best_rel_v, 2),
                    tca_utc=tca_dt,
                    minutes_to_tca=round(mins_to_tca, 1),
                    risk_level=_classify_risk(min_dist),
                    avoidance_delta_v_m_s=_estimate_avoidance_delta_v(min_dist, target_alt),
                    chaser_altitude_km=(
                        round(chaser.derived.altitude_km, 1)
                        if chaser.derived and chaser.derived.altitude_km
                        else None
                    ),
                )
            )

    events.sort(key=lambda ev: ev.miss_distance_km)
    top_events = events[:25]

    highest_risk = "NONE"
    if top_events:
        rank = {"CRITICAL": 4, "HIGH": 3, "MODERATE": 2, "LOW": 1}
        highest_risk = max(top_events, key=lambda e: rank.get(e.risk_level, 0)).risk_level

    ai_brief = await _generate_conjunction_brief(
        target.name, target_alt, debris_screened, top_events
    )

    return ConjunctionScreenResponse(
        target_id=target.id,
        target_name=target.name,
        target_altitude_km=round(target_alt, 1),
        window_hours=hours,
        screened_objects=len(candidates),
        debris_screened=debris_screened,
        alerts_count=len(events),
        highest_risk=highest_risk,
        events=top_events,
        ai_brief=ai_brief,
        computed_at=now,
    )
