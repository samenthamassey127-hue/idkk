"""
Conjunction & Space Debris Collision Risk Router.
"""
from __future__ import annotations
from fastapi import APIRouter, HTTPException, Query

from models.features import ConjunctionScreenResponse
from services.conjunction_service import screen_conjunctions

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
