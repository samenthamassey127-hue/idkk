"""
Automated validation tests for ORBITLY orbital mechanics, conjunction screening,
EO pass geometry, and FastAPI endpoints.
"""
import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi.testclient import TestClient
from main import app
from services.validation_service import run_validation_suite
from services.conjunction_service import _classify_risk, _estimate_avoidance_delta_v
from services.pass_service import _elevation_deg, _haversine_km


class TestOrbitlyValidation(unittest.TestCase):
    def test_physics_validation_suite(self):
        report = run_validation_suite()
        self.assertTrue(report.sgp4_available)
        self.assertEqual(report.checks_passed, report.checks_total)
        self.assertTrue(report.overall_passed)

    def test_conjunction_risk_classification(self):
        self.assertEqual(_classify_risk(2.1), "CRITICAL")
        self.assertEqual(_classify_risk(12.0), "HIGH")
        self.assertEqual(_classify_risk(50.0), "MODERATE")
        self.assertEqual(_classify_risk(150.0), "LOW")
        self.assertGreater(_estimate_avoidance_delta_v(3.0, 420.0), 0.0)

    def test_pass_geometry_bounds(self):
        el_zenith, dist = _elevation_deg(19.076, 72.8777, 19.076, 72.8777, 550.0)
        self.assertAlmostEqual(el_zenith, 90.0, places=1)
        self.assertLess(dist, 0.1)

        el_far, _ = _elevation_deg(0.0, 0.0, 60.0, 60.0, 500.0)
        self.assertLess(el_far, 0.0)

        self.assertGreater(_haversine_km(19.076, 72.8777, 28.6139, 77.2090), 1100.0)

    def test_api_endpoints(self):
        client = TestClient(app)
        r_health = client.get("/api/health")
        self.assertEqual(r_health.status_code, 200)
        self.assertEqual(r_health.json()["status"], "ok")

        r_val = client.get("/api/validation")
        self.assertEqual(r_val.status_code, 200)
        self.assertTrue(r_val.json()["overall_passed"])

        r_presets = client.get("/api/passes/presets")
        self.assertEqual(r_presets.status_code, 200)
        self.assertGreaterEqual(len(r_presets.json()), 5)


if __name__ == "__main__":
    unittest.main()
