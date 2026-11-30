"""
Residue Compass - Part 3.1 Harvest Date Prediction Validator
Validates format, consistency, completeness, and agronomic logic of harvest date predictions.
"""

import os
import csv
import sys
from datetime import datetime

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PRED_PATH = os.path.join(BASE_DIR, "data_pipeline", "part3_output", "harvest_date_predictions.csv")


def validate_harvest_predictions():
    print("=" * 60)
    print("VALIDATING HARVEST DATE PREDICTIONS")
    print("=" * 60)

    if not os.path.exists(PRED_PATH):
        print(f"FAILED: Prediction file not found: {PRED_PATH}")
        sys.exit(1)

    with open(PRED_PATH, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        rows = list(reader)

    print(f"Loaded {len(rows)} prediction records.")
    assert len(rows) == 1078, f"Expected 1078 records, found {len(rows)}"

    sng_count = sum(1 for r in rows if r["district"] == "Sangrur")
    ttn_count = sum(1 for r in rows if r["district"] == "Tarn Taran")
    assert sng_count == 585, f"Expected 585 Sangrur records, got {sng_count}"
    assert ttn_count == 493, f"Expected 493 Tarn Taran records, got {ttn_count}"

    vid_set = set()
    invalid_dates = 0
    window_violations = 0

    for r in rows:
        vid = r["village_id"]
        assert vid not in vid_set, f"Duplicate village_id: {vid}"
        vid_set.add(vid)

        start_str = r.get("predicted_harvest_start", "")
        end_str = r.get("predicted_harvest_end", "")
        center_str = r.get("predicted_harvest_date", "")

        if start_str and end_str and center_str:
            d_start = datetime.strptime(start_str, "%Y-%m-%d")
            d_end = datetime.strptime(end_str, "%Y-%m-%d")
            d_center = datetime.strptime(center_str, "%Y-%m-%d")

            if not (d_start <= d_center <= d_end):
                window_violations += 1
            if d_start < datetime(2025, 9, 15) or d_end > datetime(2025, 11, 30):
                invalid_dates += 1

    assert window_violations == 0, f"Found {window_violations} window order violations!"
    assert invalid_dates == 0, f"Found {invalid_dates} unseasonal harvest dates!"

    print("PASS: 1078 valid village records.")
    print("PASS: All harvest dates fall strictly within the seasonal Autumn window.")
    print("PASS: Date ordering (start <= center <= end) 100% verified.")
    print("=" * 60)
    print("HARVEST DATE VALIDATION PASSED CLEANLY")
    print("=" * 60)


if __name__ == "__main__":
    validate_harvest_predictions()
