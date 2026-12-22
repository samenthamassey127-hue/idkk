"""
Earth Observation (EO) & Disaster Response Pass Planner Router.
"""
from __future__ import annotations
from fastapi import APIRouter, Query

from models.features import DisasterZonePreset, PassPredictResponse
from services.pass_service import DISASTER_PRESETS, predict_eo_passes

router = APIRouter(prefix="/api/passes", tags=["passes"])


@router.get("/presets", response_model=list[DisasterZonePreset])
async def get_disaster_presets():
    """Return curated high-impact disaster & climate monitoring zones."""
    return DISASTER_PRESETS


@router.get("/predict", response_model=PassPredictResponse)
async def predict_passes(
    lat: float = Query(19.0760, ge=-90.0, le=90.0, description="Observer latitude"),
    lon: float = Query(72.8777, ge=-180.0, le=180.0, description="Observer longitude"),
    location_name: str = Query("Mumbai Coastal Flood Zone", description="Target region name"),
    hours: int = Query(24, ge=1, le=72, description="Prediction window in hours"),
    min_elevation_deg: float = Query(10.0, ge=0.0, le=60.0, description="Minimum elevation angle"),
):
    """Predict real SGP4 Earth-Observation satellite passes over any location."""
    return await predict_eo_passes(
        lat=lat,
        lon=lon,
        location_name=location_name,
        hours=hours,
        min_elevation_deg=min_elevation_deg,
    )
