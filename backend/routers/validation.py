"""
Validation & Accuracy Benchmark Router.
"""
from __future__ import annotations
from fastapi import APIRouter

from models.features import ValidationReport
from services.validation_service import run_validation_suite

router = APIRouter(prefix="/api/validation", tags=["validation"])


@router.get("", response_model=ValidationReport)
async def get_validation_report():
    """Run live SGP4 physics and orbital geometry validation checks."""
    return run_validation_suite()
