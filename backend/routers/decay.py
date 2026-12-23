"""
ML Solar-Storm Orbital Decay & Space Weather Router.
"""
from __future__ import annotations
from fastapi import APIRouter, HTTPException, Query

from models.features import DecayPredictResponse, SpaceWeatherStatus
from services.decay_service import get_live_space_weather, predict_orbital_decay

router = APIRouter(prefix="/api/decay", tags=["decay"])


@router.get("/space-weather", response_model=SpaceWeatherStatus)
async def space_weather_status():
    """Return live NOAA SWPC Kp and F10.7 solar flux."""
    return await get_live_space_weather()


@router.get("/predict", response_model=DecayPredictResponse)
async def predict_decay(
    target_id: str = Query("25544", description="Target NORAD ID (default: 25544 ISS)"),
):
    """Predict solar-storm orbital decay & re-entry risk using Physics-Informed ML."""
    try:
        return await predict_orbital_decay(target_id=target_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
