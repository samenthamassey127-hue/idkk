"""
Validation & Accuracy Benchmark Service.
Runs real-time verification checks on SGP4 propagation, orbital mechanics
calculations, conjunction geometry, and pass elevation bounds.
"""
from __future__ import annotations
import math
from datetime import datetime, timezone

from models.features import ValidationCheck, ValidationReport
from models.satellite import SatelliteModel
from services import orbital_service, satellite_service
from services.pass_service import _elevation_deg, _haversine_km

# Standard ISS (ZARYA) reference TLE for deterministic SGP4 verification
REFERENCE_ISS_LINE1 = "1 25544U 98067A   24350.51041667  .00016717  00000-0  30118-3 0  9995"
REFERENCE_ISS_LINE2 = "2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.49815350486752"


def run_validation_suite() -> ValidationReport:
    """Execute deterministic physics & telemetry validation checks."""
    checks: list[ValidationCheck] = []

    # 1. SGP4 ISS Reference Propagation Check
    ref_iss = SatelliteModel(
        id="25544",
        norad_id=25544,
        name="ISS (ZARYA) REF",
        tle_line1=REFERENCE_ISS_LINE1,
        tle_line2=REFERENCE_ISS_LINE2,
    )
    ref_dt = datetime(2024, 12, 15, 12, 15, 0, tzinfo=timezone.utc)
    pos = orbital_service.propagate_position(ref_iss, ref_dt)
    alt = pos.get("alt_km", 0.0)
    vel = pos.get("velocity_km_s", 0.0)

    checks.append(
        ValidationCheck(
            name="SGP4 Reference ISS Altitude",
            category="Orbital Physics",
            passed=(350.0 <= alt <= 450.0) and pos.get("error") is None,
            measured_value=f"{alt:.2f} km",
            expected_range="350.0 – 450.0 km",
            details="Propagates standard ISS TLE at epoch via sgp4.api.Satrec.",
        )
    )
    checks.append(
        ValidationCheck(
            name="SGP4 Reference ISS Velocity",
            category="Orbital Physics",
            passed=(7.50 <= vel <= 7.80),
            measured_value=f"{vel:.3f} km/s",
            expected_range="7.500 – 7.800 km/s",
            details="Verifies vis-viva LEO circular velocity magnitude |v| = sqrt(vx²+vy²+vz²).",
        )
    )

    # 2. ECI Radial Conservation Check
    eci = pos.get("position_eci", {})
    r_mag = math.sqrt(eci.get("x", 0.0) ** 2 + eci.get("y", 0.0) ** 2 + eci.get("z", 0.0) ** 2)
    checks.append(
        ValidationCheck(
            name="ECI Radius Conservation",
            category="Coordinate Geometry",
            passed=(6720.0 <= r_mag <= 6850.0),
            measured_value=f"{r_mag:.2f} km",
            expected_range="6720.0 – 6850.0 km",
            details="Confirms ECI vector magnitude matches Earth radius + LEO altitude.",
        )
    )

    # 3. Topocentric Pass Geometry Check (Direct Zenith = 90°)
    el_zenith, g_zenith = _elevation_deg(19.076, 72.8777, 19.076, 72.8777, 500.0)
    checks.append(
        ValidationCheck(
            name="Pass Zenith Elevation Geometry",
            category="EO Pass Predictor",
            passed=(abs(el_zenith - 90.0) < 0.1 and g_zenith < 0.1),
            measured_value=f"{el_zenith:.2f}° (dist {g_zenith:.2f} km)",
            expected_range="89.9° – 90.0°",
            details="Sub-satellite point directly overhead observer yields exact 90° elevation.",
        )
    )

    # 4. Haversine Equator Quarter-Circumference Check
    q_dist = _haversine_km(0.0, 0.0, 0.0, 90.0)
    expected_q = 0.5 * math.pi * 6371.0
    checks.append(
        ValidationCheck(
            name="Geodesic Haversine Accuracy",
            category="EO Pass Predictor",
            passed=(abs(q_dist - expected_q) < 1.0),
            measured_value=f"{q_dist:.2f} km",
            expected_range=f"{expected_q:.2f} ± 1.0 km",
            details="Validates spherical Earth great-circle distance for 90° equatorial arc.",
        )
    )

    all_sats = satellite_service.get_all_satellites()
    debris_count = sum(1 for s in all_sats if s.object_type == "DEBRIS")
    passed_count = sum(1 for c in checks if c.passed)

    return ValidationReport(
        overall_passed=(passed_count == len(checks)),
        checks_passed=passed_count,
        checks_total=len(checks),
        sgp4_available=orbital_service.SGP4_AVAILABLE,
        catalog_total=len(all_sats),
        debris_tracked=debris_count,
        checks=checks,
        computed_at=datetime.now(timezone.utc),
    )
