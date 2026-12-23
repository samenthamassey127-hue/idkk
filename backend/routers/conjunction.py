"""
Conjunction & Space Debris Collision Risk Router.
"""
from __future__ import annotations
from fastapi import APIRouter, HTTPException, Query

from models.features import (
    ConjunctionScreenResponse,
    DodgeSimulateResponse,
    ShellCongestionResponse,
)
from services.conjunction_service import (
    get_shell_congestion,
    screen_conjunctions,
    simulate_dodge_maneuver,
)

router = APIRouter(prefix="/api/conjunctions", tags=["conjunctions"])


@router.get("/screen", response_model=ConjunctionScreenResponse)
async def screen_satellite_conjunctions(
    target_id: str = Query("25544", description="Target NORAD ID (default: 25544 ISS)"),
    hours: int = Query(12, ge=1, le=48, description="Lookahead window in hours"),
    threshold_km: float = Query(200.0, ge=5.0, le=1000.0, description="Screening threshold in km"),
):
    """Screen a target satellite against tracked debris & nearby objects using SGP4."""
    try:
        return await screen_conjunctions(
            target_id=target_id,
            hours=hours,
            threshold_km=threshold_km,
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/simulate", response_model=DodgeSimulateResponse)
async def simulate_dodge(
    target_id: str = Query("25544", description="Target NORAD ID"),
    baseline_miss_km: float = Query(2.4, ge=0.1, le=500.0, description="Initial miss distance in km"),
    delta_v_m_s: float = Query(0.5, ge=0.0, le=5.0, description="Burn delta-v in m/s"),
    lead_orbits: int = Query(3, ge=1, le=12, description="Orbits before TCA"),
):
    """Simulate a collision avoidance burn and return new miss distance + fuel cost."""
    return await simulate_dodge_maneuver(
        target_id=target_id,
        baseline_miss_km=baseline_miss_km,
        delta_v_m_s=delta_v_m_s,
        lead_orbits=lead_orbits,
    )


@router.get("/congestion", response_model=ShellCongestionResponse)
async def shell_congestion():
    """Return LEO altitude-shell debris & payload congestion heatmap data."""
    return get_shell_congestion()
