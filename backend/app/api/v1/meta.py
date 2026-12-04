"""Metadata & transparency provenance router."""
from __future__ import annotations

from fastapi import APIRouter

from app.schemas.dashboard import ProvenanceResponse, ProvenanceSource

router = APIRouter(prefix="/meta", tags=["meta"])


@router.get("/provenance", response_model=ProvenanceResponse)
def get_provenance():
    """
    Lists every data source used by Sunehri, its period, whether it is real or
    simulated, and known limitations (derived from docs/assumptions_and_limits.md).
    """
    return ProvenanceResponse(
        platform="Sunehri",
        pilot_scope="Sangrur (585 villages) and Tarn Taran (493 villages), Punjab — 1,078 villages",
        ground_truth_warning=(
            "No Punjab field-level ground-truth harvest or yield labels exist in this dataset. "
            "All model outputs are satellite- and weather-based estimates; R2/F1 metrics on "
            "held-out cross-sensor splits do not constitute field-verified accuracy."
        ),
        sources=[
            ProvenanceSource(
                name="Sentinel-2 Phenology & NDVI / dNBR",
                category="satellite",
                period="Kharif 2025 (Jun–Nov 2025)",
                is_simulated=False,
                limitations=(
                    "10-day dekadal composites; cloud cover causes missing values (17,331 of 19,404 "
                    "observations non-null). Post-harvest dNBR burn scars (Nov 1–20) can miss light or "
                    "rapidly tilled burns."
                ),
            ),
            ProvenanceSource(
                name="NASA FIRMS Active Fire Detections (VIIRS/MODIS)",
                category="satellite",
                period="Oct–Nov 2025",
                is_simulated=False,
                limitations=(
                    "Afternoon sun-synchronous overpass (~13:30 IST) misses evening residue burns "
                    "(~17:00–19:00 IST), yielding ~41–46% recall when used alone."
                ),
            ),
            ProvenanceSource(
                name="ECMWF ERA5-Land Daily Weather",
                category="weather",
                period="Jun–Nov 2025",
                is_simulated=False,
                limitations="Gridded reanalysis (~9 km resolution) interpolated to village centroids.",
            ),
            ProvenanceSource(
                name="XGBoost Harvest, Straw & Burn Models (v2.0)",
                category="model",
                period="Kharif 2025",
                is_simulated=False,
                limitations=(
                    "Satellite-derived estimates only. Geographic holdout from Sangrur (Malwa) to "
                    "Tarn Taran (Majha) exhibits ~15.2-day MAE due to Basmati/PR-126 vs. Parmal variety differences."
                ),
            ),
            ProvenanceSource(
                name="PAU / ICAR / DES Agronomic & Cost Baselines",
                category="economics",
                period="2025–2026 baseline",
                is_simulated=False,
                limitations=(
                    "Uses fixed regional averages (e.g., 1.15 straw-to-grain ratio, INR 750/t baling, "
                    "INR 5.50/t/km transport, 1.28x Haversine winding factor). Local rates vary."
                ),
            ),
            ProvenanceSource(
                name="Buyers, Balers, Trucks & Dispatch Matches",
                category="logistics",
                period="Simulated pilot schedule",
                is_simulated=True,
                limitations=(
                    "SIMULATED sample data for demonstration and scheduling validation until real "
                    "industrial buyers, CHCs, and transporters are onboarded."
                ),
            ),
        ],
    )
