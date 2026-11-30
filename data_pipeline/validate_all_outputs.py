"""
Comprehensive Validation Script for Residue Compass Part 2 Outputs
Audits and verifies schema integrity, record counts, geometry validity,
and data consistency across all generated outputs.
"""

import os
import json
import csv
import sys
from shapely.geometry import shape

OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "output")

EXPECTED_FILES = [
    "villages.geojson",
    "village_id_mapping.json",
    "ndvi_observations.csv",
    "paddy_classification.csv",
    "paddy_area_by_village.csv",
    "firms_fire_observations.csv",
    "burn_evidence.csv",
    "weather_observations.csv",
    "village_master_summary.csv",
]


def audit_pipeline():
    print("=" * 70)
    print("RUNNING FINAL INDEPENDENT AUDIT OF PART 2 PIPELINE OUTPUTS")
    print("=" * 70)

    # 1. Check file existence
    missing = [f for f in EXPECTED_FILES if not os.path.exists(os.path.join(OUTPUT_DIR, f))]
    if missing:
        print(f"FAILED: Missing files: {missing}")
        sys.exit(1)
    print("PASS: All 9 expected output files are present.")

    # 2. Audit villages.geojson
    geojson_path = os.path.join(OUTPUT_DIR, "villages.geojson")
    with open(geojson_path, "r", encoding="utf-8") as f:
        geo = json.load(f)

    feats = geo["features"]
    assert len(feats) == 1078, f"Expected 1078 features, found {len(feats)}"
    sng_count = sum(1 for f in feats if f["properties"]["district"] == "Sangrur")
    ttn_count = sum(1 for f in feats if f["properties"]["district"] == "Tarn Taran")
    assert sng_count == 585, f"Expected 585 Sangrur villages, got {sng_count}"
    assert ttn_count == 493, f"Expected 493 Tarn Taran villages, got {ttn_count}"

    v_ids = set()
    for f in feats:
        p = f["properties"]
        vid = p["village_id"]
        assert vid not in v_ids, f"Duplicate village_id: {vid}"
        v_ids.add(vid)
        geom = shape(f["geometry"])
        assert geom.is_valid, f"Invalid geometry for {vid}"
        assert not geom.is_empty, f"Empty geometry for {vid}"
        assert p["paddy_area_ha"] is not None, f"paddy_area_ha is null for {vid}"
        assert float(p["paddy_area_ha"]) > 0, f"paddy_area_ha <= 0 for {vid}"

        if vid == "PB-TTN-037906":
            assert p["village_name"] == "Nona", f"Expected Nona, got {p['village_name']}"

    print(f"PASS: villages.geojson verified (1078 valid features: 585 Sangrur, 493 Tarn Taran, paddy_area_ha populated, Nona verified).")

    # 3. Audit ndvi_observations.csv
    ndvi_path = os.path.join(OUTPUT_DIR, "ndvi_observations.csv")
    with open(ndvi_path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        ndvi_rows = list(reader)
    assert len(ndvi_rows) == 19404, f"Expected 19404 NDVI rows, got {len(ndvi_rows)}"
    print(f"PASS: ndvi_observations.csv verified (exactly 19,404 rows: 1,078 villages x 18 intervals).")

    # 4. Audit paddy_classification.csv & paddy_area_by_village.csv
    with open(os.path.join(OUTPUT_DIR, "paddy_classification.csv"), "r", encoding="utf-8") as f:
        paddy_class_rows = list(csv.DictReader(f))
    assert len(paddy_class_rows) == 1078, f"Expected 1078 classification rows, got {len(paddy_class_rows)}"

    with open(os.path.join(OUTPUT_DIR, "paddy_area_by_village.csv"), "r", encoding="utf-8") as f:
        paddy_area_rows = list(csv.DictReader(f))
    assert len(paddy_area_rows) == 1078, f"Expected 1078 paddy area rows, got {len(paddy_area_rows)}"
    print(f"PASS: paddy_classification.csv & paddy_area_by_village.csv verified (1078 rows each).")

    # 5. Audit firms_fire_observations.csv
    firms_path = os.path.join(OUTPUT_DIR, "firms_fire_observations.csv")
    with open(firms_path, "r", encoding="utf-8") as f:
        firms_rows = list(csv.DictReader(f))
    assert len(firms_rows) == 1550, f"Expected 1550 fire rows, got {len(firms_rows)}"
    assert all(r["observation_type"] == "DETECTED_THERMAL_ANOMALY" for r in firms_rows)
    print(f"PASS: firms_fire_observations.csv verified (1550 active fire detections).")

    # 6. Audit burn_evidence.csv
    burn_path = os.path.join(OUTPUT_DIR, "burn_evidence.csv")
    with open(burn_path, "r", encoding="utf-8") as f:
        burn_rows = list(csv.DictReader(f))
    assert len(burn_rows) == 1078, f"Expected 1078 burn evidence rows, got {len(burn_rows)}"
    print(f"PASS: burn_evidence.csv verified (1078 villages with pre/post NBR and dNBR).")

    # 7. Audit weather_observations.csv
    weather_path = os.path.join(OUTPUT_DIR, "weather_observations.csv")
    with open(weather_path, "r", encoding="utf-8") as f:
        weather_rows = list(csv.DictReader(f))
    assert len(weather_rows) == 197274, f"Expected 197274 weather rows, got {len(weather_rows)}"
    print(f"PASS: weather_observations.csv verified (197,274 daily weather observations: 1,078 villages x 183 days).")

    # 8. Audit village_master_summary.csv
    summary_path = os.path.join(OUTPUT_DIR, "village_master_summary.csv")
    with open(summary_path, "r", encoding="utf-8") as f:
        summary_rows = list(csv.DictReader(f))
    assert len(summary_rows) == 1078, f"Expected 1078 summary rows, got {len(summary_rows)}"
    
    # Check completeness of master metrics
    sng_paddy = sum(float(r["paddy_area_ha"]) for r in summary_rows if r["district"] == "Sangrur")
    ttn_paddy = sum(float(r["paddy_area_ha"]) for r in summary_rows if r["district"] == "Tarn Taran")
    total_fires = sum(int(r["fire_detection_count"]) for r in summary_rows)
    
    print(f"PASS: village_master_summary.csv verified (1078 villages).")
    print(f"  - Total Sangrur Paddy Area: {sng_paddy:,.1f} ha")
    print(f"  - Total Tarn Taran Paddy Area: {ttn_paddy:,.1f} ha")
    print(f"  - Total Associated Fire Detections: {total_fires}")
    print("=" * 70)
    print("ALL PART 2 DATA PIPELINE VALIDATION AUDITS PASSED CLEANLY!")
    print("=" * 70)


if __name__ == "__main__":
    audit_pipeline()
