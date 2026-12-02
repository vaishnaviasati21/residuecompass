import csv
import os

csv_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "data_pipeline", "output", "ndvi_timeseries_saron_2025.csv"))
expected_cols = [
    "village_id", "village_name", "district", "period_start", "period_end",
    "image_count", "clear_image_count", "ndvi_mean", "ndvi_median",
    "valid_pixel_count", "valid_area_pct", "quality_flag"
]

with open(csv_path, "r", encoding="utf-8") as f:
    reader = csv.DictReader(f)
    rows = list(reader)

print(f"Total rows read: {len(rows)}")
assert len(rows) == 18, f"Expected 18 rows, got {len(rows)}"
assert reader.fieldnames == expected_cols, f"Headers mismatch: {reader.fieldnames}"

valid_intervals = 0
missing_intervals = 0

for idx, r in enumerate(rows, 1):
    assert r["village_id"] == "PB-SNG-039755"
    assert r["village_name"] == "Saron"
    assert r["district"] == "Sangrur"
    
    img_cnt = int(r["image_count"])
    clear_cnt = int(r["clear_image_count"])
    px_cnt = int(r["valid_pixel_count"])
    area_pct = float(r["valid_area_pct"])
    q_flag = r["quality_flag"]
    p_start = r["period_start"]
    p_end = r["period_end"]
    
    if q_flag == "HEAVY_CLOUD_NO_VALID_PIXELS":
        missing_intervals += 1
        assert r["ndvi_mean"] == "", f"Row {idx} mean should be blank for missing obs"
        assert r["ndvi_median"] == "", f"Row {idx} median should be blank for missing obs"
        assert clear_cnt == 0
        assert px_cnt == 0
        assert area_pct == 0.0
        print(f"Interval {idx:02d} [{p_start} to {p_end}] is CLOUDY/MISSING: {q_flag}")
    else:
        valid_intervals += 1
        mean_val = float(r["ndvi_mean"])
        med_val = float(r["ndvi_median"])
        assert -1.0 <= mean_val <= 1.0, f"Invalid mean NDVI: {mean_val}"
        assert -1.0 <= med_val <= 1.0, f"Invalid median NDVI: {med_val}"
        assert clear_cnt > 0
        assert px_cnt > 0
        assert area_pct > 0.0
        assert q_flag in ["HIGH_CONFIDENCE_CLEAR", "MODERATE_CONFIDENCE_SINGLE_SCENE", "MEDIUM_COVERAGE", "LOW_COVERAGE"], f"Unexpected quality flag: {q_flag}"
        print(f"Interval {idx:02d} [{p_start} to {p_end}] NDVI: mean={mean_val:.4f}, median={med_val:.4f}, area={area_pct:.1f}%, flag={q_flag}")

print(f"\nSummary: {valid_intervals} valid intervals, {missing_intervals} missing/cloudy intervals.")
print("Validation PASSED successfully!")
