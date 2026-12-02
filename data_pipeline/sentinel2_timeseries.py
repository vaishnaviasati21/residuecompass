"""
Sentinel-2 10-day NDVI Time-Series Pipeline
Target Village: PB-SNG-039755 (Saron, Sangrur)
Date Range: 2025-06-01 to 2025-12-01
Collection: COPERNICUS/S2_SR_HARMONIZED
"""

import os
import json
import csv
import sys
import ee

PROJECT_ID = "my-project-agriloop-76016"
TARGET_VILLAGE_ID = "PB-SNG-039755"
START_DATE = "2025-06-01"
END_DATE = "2025-12-01"

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
GEOJSON_PATH = os.path.join(BASE_DIR, "data_pipeline", "output", "villages.geojson")
OUTPUT_CSV_PATH = os.path.join(BASE_DIR, "data_pipeline", "output", "ndvi_timeseries_saron_2025.csv")


def mask_s2_sr(image):
    """
    Mask clouds, cloud shadows, cirrus, snow, defective and no-data pixels using SCL band.
    SCL Classes:
      0: NO_DATA
      1: SATURATED_OR_DEFECTIVE
      2: DARK_AREA_PIXELS
      3: CLOUD_SHADOWS
      4: VEGETATION
      5: NOT_VEGETATED
      6: WATER
      7: UNCLASSIFIED
      8: CLOUD_MEDIUM_PROBABILITY
      9: CLOUD_HIGH_PROBABILITY
      10: THIN_CIRRUS
      11: SNOW
    """
    scl = image.select("SCL")
    # Valid pixels: exclude [0, 1, 3, 8, 9, 10, 11]
    valid_mask = (
        scl.neq(0)
        .And(scl.neq(1))
        .And(scl.neq(3))
        .And(scl.neq(8))
        .And(scl.neq(9))
        .And(scl.neq(10))
        .And(scl.neq(11))
    )
    # NDVI formula: (B8 - B4) / (B8 + B4)
    ndvi = image.normalizedDifference(["B8", "B4"]).rename("ndvi")
    return image.addBands(ndvi).updateMask(valid_mask)


def generate_10day_intervals(start_year=2025, start_month=6, end_month=11):
    """
    Generate 10-day dekadal intervals across 6 full months:
      - Days 01 to 11 (Days 1-10)
      - Days 11 to 21 (Days 11-20)
      - Days 21 to 01 of next month (Days 21-end)
    Total: exactly 18 intervals covering 2025-06-01 to 2025-12-01.
    """
    intervals = []
    for m in range(start_month, end_month + 1):
        intervals.append((f"{start_year}-{m:02d}-01", f"{start_year}-{m:02d}-11"))
        intervals.append((f"{start_year}-{m:02d}-11", f"{start_year}-{m:02d}-21"))
        nxt_m = m + 1
        nxt_y = start_year
        if nxt_m > 12:
            nxt_m = 1
            nxt_y += 1
        intervals.append((f"{start_year}-{m:02d}-21", f"{nxt_y}-{nxt_m:02d}-01"))
    return intervals


def process_timeseries():
    print(f"Initializing Earth Engine with project: {PROJECT_ID}")
    ee.Initialize(project=PROJECT_ID)

    test_conn = ee.String("Earth Engine connected").getInfo()
    print(f"Earth Engine connection verified: {test_conn}")

    # 1. Load village geometry
    print(f"Loading village boundary from: {GEOJSON_PATH}")
    with open(GEOJSON_PATH, "r", encoding="utf-8") as f:
        geojson_data = json.load(f)

    village_feat = None
    for feat in geojson_data.get("features", []):
        if feat.get("properties", {}).get("village_id") == TARGET_VILLAGE_ID:
            village_feat = feat
            break

    if not village_feat:
        raise ValueError(f"Village ID {TARGET_VILLAGE_ID} not found in {GEOJSON_PATH}")

    props = village_feat["properties"]
    village_name = props["village_name"]
    district = props["district"]
    ee_geom = ee.Geometry(village_feat["geometry"])
    print(f"Loaded village: {village_name} ({TARGET_VILLAGE_ID}), District: {district}")

    # 2. Generate 10-day intervals
    intervals = generate_10day_intervals(2025, 6, 11)
    print(f"Generated {len(intervals)} consecutive 10-day intervals between {START_DATE} and {END_DATE}")

    results = []

    for idx, (p_start, p_end) in enumerate(intervals, 1):
        print(f"Processing interval [{idx:02d}/{len(intervals)}]: {p_start} to {p_end}...")
        
        # Query raw imagery in interval
        s2_raw = (
            ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
            .filterBounds(ee_geom)
            .filterDate(p_start, p_end)
            .select(["B4", "B8", "SCL"])
        )
        image_count = s2_raw.size().getInfo()

        if image_count == 0:
            print(f"  No imagery acquired for interval {p_start} to {p_end}")
            results.append({
                "village_id": TARGET_VILLAGE_ID,
                "village_name": village_name,
                "district": district,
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
            continue

        # Apply cloud & invalid pixel masking
        s2_masked = s2_raw.map(mask_s2_sr)

        # Count usable scenes containing >= 1 valid pixel inside village
        def tag_valid_pixels(img):
            cnt = img.select("ndvi").reduceRegion(
                reducer=ee.Reducer.count(),
                geometry=ee_geom,
                scale=10,
                maxPixels=1e8
            ).get("ndvi")
            return img.set("valid_pixel_count", cnt)

        s2_tagged = s2_masked.map(tag_valid_pixels)
        s2_usable = s2_tagged.filter(ee.Filter.gt("valid_pixel_count", 0))
        clear_image_count = s2_usable.size().getInfo()

        # If zero scenes had clear pixels
        if clear_image_count == 0:
            print(f"  All {image_count} scenes were obscured by cloud/shadow (0 clear scenes)")
            results.append({
                "village_id": TARGET_VILLAGE_ID,
                "village_name": village_name,
                "district": district,
                "period_start": p_start,
                "period_end": p_end,
                "image_count": image_count,
                "clear_image_count": 0,
                "ndvi_mean": "",
                "ndvi_median": "",
                "valid_pixel_count": 0,
                "valid_area_pct": 0.0,
                "quality_flag": "HEAVY_CLOUD_NO_VALID_PIXELS"
            })
            continue

        # Generate median composite across valid observations in interval
        ndvi_composite = s2_masked.select("ndvi").median()

        # Compute mean, median, and valid pixel count
        stats = ndvi_composite.reduceRegion(
            reducer=ee.Reducer.mean().combine(
                ee.Reducer.median(), sharedInputs=True
            ).combine(
                ee.Reducer.count(), sharedInputs=True
            ),
            geometry=ee_geom,
            scale=10,
            maxPixels=1e8
        ).getInfo()

        ndvi_mean = stats.get("ndvi_mean")
        ndvi_median = stats.get("ndvi_median")
        valid_pixel_count = stats.get("ndvi_count", 0)

        # Compute exact valid area coverage percentage
        valid_mask_img = ndvi_composite.select("ndvi").mask().unmask(0)
        mask_mean = valid_mask_img.reduceRegion(
            reducer=ee.Reducer.mean(),
            geometry=ee_geom,
            scale=10,
            maxPixels=1e8
        ).getInfo().get("ndvi", 0.0)

        valid_area_pct = round(mask_mean * 100.0, 2) if mask_mean else 0.0

        # Assign documented quality flags based on coverage thresholds and observation counts
        if valid_pixel_count == 0 or valid_area_pct == 0.0:
            quality_flag = "HEAVY_CLOUD_NO_VALID_PIXELS"
            ndvi_mean = None
            ndvi_median = None
        elif valid_area_pct < 25.0:
            quality_flag = "LOW_COVERAGE"
        elif valid_area_pct < 75.0:
            quality_flag = "MEDIUM_COVERAGE"
        else:
            # High area coverage: distinguish multi-scene from single-scene confirmation
            if clear_image_count >= 2:
                quality_flag = "HIGH_CONFIDENCE_CLEAR"
            else:
                quality_flag = "MODERATE_CONFIDENCE_SINGLE_SCENE"

        print(f"  Images: {image_count} raw, {clear_image_count} clear | Area: {valid_area_pct}% | Mean: {ndvi_mean} | Flag: {quality_flag}")

        results.append({
            "village_id": TARGET_VILLAGE_ID,
            "village_name": village_name,
            "district": district,
            "period_start": p_start,
            "period_end": p_end,
            "image_count": image_count,
            "clear_image_count": clear_image_count,
            "ndvi_mean": f"{ndvi_mean:.4f}" if ndvi_mean is not None else "",
            "ndvi_median": f"{ndvi_median:.4f}" if ndvi_median is not None else "",
            "valid_pixel_count": valid_pixel_count,
            "valid_area_pct": valid_area_pct,
            "quality_flag": quality_flag
        })

    # Save to CSV
    os.makedirs(os.path.dirname(OUTPUT_CSV_PATH), exist_ok=True)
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

    with open(OUTPUT_CSV_PATH, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(results)

    print(f"\nSuccessfully wrote {len(results)} interval records to: {OUTPUT_CSV_PATH}")
    return results


if __name__ == "__main__":
    process_timeseries()
