"""
Residue Compass - Part 3.2 Straw Quantity Validator
Validates mathematical integrity, scenarios, consistency, and completeness of straw estimates.
"""

import os
import csv
import sys

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PRED_PATH = os.path.join(BASE_DIR, "data_pipeline", "part3_output", "straw_quantity_predictions.csv")


def validate_straw_predictions():
    print("=" * 60)
    print("VALIDATING STRAW QUANTITY PREDICTIONS")
    print("=" * 60)

    if not os.path.exists(PRED_PATH):
        print(f"FAILED: Prediction file not found: {PRED_PATH}")
        sys.exit(1)

    with open(PRED_PATH, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        rows = list(reader)

    print(f"Loaded {len(rows)} prediction records.")
    assert len(rows) == 1078, f"Expected 1078 records, found {len(rows)}"

    vid_set = set()
    scenario_order_violations = 0
    negative_values = 0

    for r in rows:
        vid = r["village_id"]
        assert vid not in vid_set, f"Duplicate village_id: {vid}"
        vid_set.add(vid)

        pha = float(r["paddy_area_ha"])
        straw_exp = float(r["estimated_straw_quantity_t"])
        straw_low = float(r["low_estimate_t"])
        straw_high = float(r["high_estimate_t"])

        if straw_low < 0 or straw_exp < 0 or straw_high < 0 or pha < 0:
            negative_values += 1

        if not (straw_low <= straw_exp <= straw_high):
            scenario_order_violations += 1

    assert negative_values == 0, f"Found {negative_values} negative values!"
    assert scenario_order_violations == 0, f"Found {scenario_order_violations} scenario order violations!"

    print("PASS: 1078 valid village records.")
    print("PASS: Zero negative values.")
    print("PASS: Scenario ordering (low <= expected <= high) strictly verified across all villages.")
    print("=" * 60)
    print("STRAW QUANTITY VALIDATION PASSED CLEANLY")
    print("=" * 60)


if __name__ == "__main__":
    validate_straw_predictions()
