"""
Scalable Sentinel-2 NDVI Pipeline for all 1,078 Punjab Villages (Sangrur & Tarn Taran)
Collection: COPERNICUS/S2_SR_HARMONIZED
Kharif Season: 2025-06-01 to 2025-12-01 (18 Dekadal Intervals)
Output: data_pipeline/output/ndvi_observations.csv
"""

import os
import json
import csv
import sys
import time
import ee

PROJECT_ID = "my-project-agriloop-76016"
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
GEOJSON_PATH = os.path.join(BASE_DIR, "data_pipeline", "output", "villages.geojson")
OUTPUT_CSV = os.path.join(BASE_DIR, "data_pipeline", "output", "ndvi_observations.csv")

BATCH_SIZE = 50  # 50 villages per batch to stay safely within GEE memory limits


def mask_s2_sr(image):
    """SCL masking: exclude 0 (no data), 1 (defective), 3 (shadow), 8/9 (cloud), 10 (cirrus), 11 (snow)."""
    scl = image.select("SCL")
    valid = (
        scl.neq(0)
        .And(scl.neq(1))
        .And(scl.neq(3))
        .And(scl.neq(8))
        .And(scl.neq(9))
        .And(scl.neq(10))
        .And(scl.neq(11))
    )
    ndvi = image.normalizedDifference(["B8", "B4"]).rename("ndvi")
    return image.addBands(ndvi).addBands(valid.rename("valid_mask")).updateMask(valid)


def get_dekad_intervals():
    intervals = []
    for m in range(6, 12):
        intervals.append((f"2025-{m:02d}-01", f"2025-{m:02d}-11"))
        intervals.append((f"2025-{m:02d}-11", f"2025-{m:02d}-21"))
        nxt_m = m + 1
        intervals.append((f"2025-{m:02d}-21", f"2025-{nxt_m:02d}-01"))
    return intervals


def run_scaling():
    print(f"Initializing Earth Engine with project: {PROJECT_ID}")
    ee.Initialize(project=PROJECT_ID)

    print(f"Loading village boundaries from: {GEOJSON_PATH}")
    with open(GEOJSON_PATH, "r", encoding="utf-8") as f:
        geo_data = json.load(f)

    all_features = geo_data.get("features", [])
    print(f"Loaded {len(all_features)} total village boundaries.")

    intervals = get_dekad_intervals()
    print(f"Total dekadal intervals: {len(intervals)}")

    # Load existing processed keys to support seamless resumability
    existing_keys = set()
    fieldnames = [
        "village_id",
        "village_name",
        "district",
        "period_start",
        "period_end",
        "image_count",
        "clear_image_count",
        "ndvi_mean",
        "ndvi_median",
        "valid_pixel_count",
        "valid_area_pct",
        "quality_flag"
    ]

    if os.path.exists(OUTPUT_CSV):
        with open(OUTPUT_CSV, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                existing_keys.add((row["village_id"], row["period_start"]))
        print(f"Resuming: found {len(existing_keys)} existing village-interval records in {OUTPUT_CSV}")
    else:
        os.makedirs(os.path.dirname(OUTPUT_CSV), exist_ok=True)
        with open(OUTPUT_CSV, "w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=fieldnames)
            writer.writeheader()

    # Pre-build batches of villages
    batches = [all_features[i:i + BATCH_SIZE] for i in range(0, len(all_features), BATCH_SIZE)]
    print(f"Divided villages into {len(batches)} batches of up to {BATCH_SIZE} villages.")

    total_records_written = len(existing_keys)

    # Combined Reducer
    combined_reducer = (
        ee.Reducer.mean().setOutputs(["mean"])
        .combine(ee.Reducer.median().setOutputs(["median"]), sharedInputs=True)
        .combine(ee.Reducer.count().setOutputs(["count"]), sharedInputs=True)
    )

    mask_reducer = ee.Reducer.mean().setOutputs(["area_pct"])

    for int_idx, (p_start, p_end) in enumerate(intervals, 1):
        print(f"\n==========================================")
        print(f"INTERVAL [{int_idx:02d}/{len(intervals)}]: {p_start} to {p_end}")
        print(f"==========================================")

        # First check if all villages for this interval are already processed
        unprocessed_batches = []
        for b_idx, batch in enumerate(batches):
            unprocessed_in_batch = [f for f in batch if (f["properties"]["village_id"], p_start) not in existing_keys]
            if unprocessed_in_batch:
                unprocessed_batches.append((b_idx, unprocessed_in_batch))

        if not unprocessed_batches:
            print(f"All villages already processed for interval {p_start} to {p_end}. Skipping.")
            continue

        for b_idx, batch_feats in unprocessed_batches:
            batch_start_time = time.time()
            ee_features = [
                ee.Feature(f["geometry"], {
                    "village_id": f["properties"]["village_id"],
                    "village_name": f["properties"]["village_name"],
                    "district": f["properties"]["district"]
                })
                for f in batch_feats
            ]
            batch_fc = ee.FeatureCollection(ee_features)
            batch_bounds = batch_fc.geometry().bounds()

            # Query raw imagery for batch bounding box
            s2_raw = (
                ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
                .filterBounds(batch_bounds)
                .filterDate(p_start, p_end)
                .select(["B4", "B8", "SCL"])
            )

            raw_image_count = s2_raw.size().getInfo()

            if raw_image_count == 0:
                # No imagery
                new_rows = []
                for f in batch_feats:
                    p = f["properties"]
                    new_rows.append({
                        "village_id": p["village_id"],
                        "village_name": p["village_name"],
                        "district": p["district"],
                        "period_start": p_start,
                        "period_end": p_end,
                        "image_count": 0,
                        "clear_image_count": 0,
                        "ndvi_mean": "",
                        "ndvi_median": "",
                        "valid_pixel_count": 0,
                        "valid_area_pct": 0.0,
                        "quality_flag": "NO_IMAGERY"
                    })
                with open(OUTPUT_CSV, "a", newline="", encoding="utf-8") as f:
                    writer = csv.DictWriter(f, fieldnames=fieldnames)
                    writer.writerows(new_rows)
                for r in new_rows:
                    existing_keys.add((r["village_id"], p_start))
                total_records_written += len(new_rows)
                print(f"  Batch {b_idx+1}/{len(batches)} ({len(batch_feats)} villages): 0 raw scenes -> NO_IMAGERY recorded.")
                continue

            s2_masked = s2_raw.map(mask_s2_sr)

            # Usable scenes count in batch bounding box
            def count_valid(img):
                c = img.select("ndvi").reduceRegion(
                    reducer=ee.Reducer.count(),
                    geometry=batch_bounds,
                    scale=100,  # Coarse scale just for scene usability check
                    maxPixels=1e8
                ).get("ndvi")
                return img.set("valid_cnt", c)

            clear_image_count = s2_masked.map(count_valid).filter(ee.Filter.gt("valid_cnt", 0)).size().getInfo()

            if clear_image_count == 0:
                # Heavy cloud over entire batch
                new_rows = []
                for f in batch_feats:
                    p = f["properties"]
                    new_rows.append({
                        "village_id": p["village_id"],
                        "village_name": p["village_name"],
                        "district": p["district"],
                        "period_start": p_start,
                        "period_end": p_end,
                        "image_count": raw_image_count,
                        "clear_image_count": 0,
                        "ndvi_mean": "",
                        "ndvi_median": "",
                        "valid_pixel_count": 0,
                        "valid_area_pct": 0.0,
                        "quality_flag": "HEAVY_CLOUD_NO_VALID_PIXELS"
                    })
                with open(OUTPUT_CSV, "a", newline="", encoding="utf-8") as f:
                    writer = csv.DictWriter(f, fieldnames=fieldnames)
                    writer.writerows(new_rows)
                for r in new_rows:
                    existing_keys.add((r["village_id"], p_start))
                total_records_written += len(new_rows)
                print(f"  Batch {b_idx+1}/{len(batches)} ({len(batch_feats)} villages): All {raw_image_count} scenes obscured -> HEAVY_CLOUD recorded.")
                continue

            # Composite
            composite = s2_masked.select("ndvi").median()
            valid_mask_img = composite.mask().unmask(0)

            # Reduce regions for NDVI stats
            reduced_ndvi = composite.reduceRegions(
                collection=batch_fc,
                reducer=combined_reducer,
                scale=20,
                crs="EPSG:32643"
            )

            # Reduce regions for area pct
            reduced_area = valid_mask_img.reduceRegions(
                collection=batch_fc,
                reducer=mask_reducer,
                scale=20,
                crs="EPSG:32643"
            )

            ndvi_info = reduced_ndvi.getInfo()["features"]
            area_info = {f["properties"]["village_id"]: f["properties"].get("area_pct", 0.0) for f in reduced_area.getInfo()["features"]}

            new_rows = []
            for feat_res in ndvi_info:
                p = feat_res["properties"]
                vid = p["village_id"]
                mean_val = p.get("mean")
                med_val = p.get("median")
                count_val = p.get("count", 0)
                mask_val = area_info.get(vid, 0.0)
                area_pct = round(mask_val * 100.0, 2) if mask_val is not None else 0.0

                if count_val == 0 or mean_val is None or area_pct == 0.0:
                    q_flag = "HEAVY_CLOUD_NO_VALID_PIXELS"
                    mean_str = ""
                    med_str = ""
                    count_val = 0
                elif area_pct < 25.0:
                    q_flag = "LOW_COVERAGE"
                    mean_str = f"{mean_val:.4f}"
                    med_str = f"{med_val:.4f}"
                elif area_pct < 75.0:
                    q_flag = "MEDIUM_COVERAGE"
                    mean_str = f"{mean_val:.4f}"
                    med_str = f"{med_val:.4f}"
                else:
                    if clear_image_count >= 2:
                        q_flag = "HIGH_CONFIDENCE_CLEAR"
                    else:
                        q_flag = "MODERATE_CONFIDENCE_SINGLE_SCENE"
                    mean_str = f"{mean_val:.4f}"
                    med_str = f"{med_val:.4f}"

                new_rows.append({
                    "village_id": vid,
                    "village_name": p["village_name"],
                    "district": p["district"],
                    "period_start": p_start,
                    "period_end": p_end,
                    "image_count": raw_image_count,
                    "clear_image_count": clear_image_count,
                    "ndvi_mean": mean_str,
                    "ndvi_median": med_str,
                    "valid_pixel_count": count_val,
                    "valid_area_pct": area_pct,
                    "quality_flag": q_flag
                })

            # Append to CSV
            with open(OUTPUT_CSV, "a", newline="", encoding="utf-8") as f:
                writer = csv.DictWriter(f, fieldnames=fieldnames)
                writer.writerows(new_rows)

            for r in new_rows:
                existing_keys.add((r["village_id"], p_start))

            total_records_written += len(new_rows)
            elapsed = time.time() - batch_start_time
            print(f"  Batch {b_idx+1}/{len(batches)} ({len(batch_feats)} villages) done in {elapsed:.1f}s | Progress: {total_records_written}/{len(all_features)*len(intervals)} total records.")

    print(f"\nCompleted all {len(intervals)} intervals across all {len(all_features)} villages!")
    print(f"Total records in {OUTPUT_CSV}: {total_records_written}")


if __name__ == "__main__":
    run_scaling()
