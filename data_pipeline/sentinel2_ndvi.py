"""
Sentinel-2 Harmonized Surface Reflectance (L2A) NDVI Processor
Target Village: PB-SNG-039755 (Saron, Sangrur)
Date range: 2025-08-01 to 2025-09-01
"""

import os
import json
import csv
import sys
import ee

PROJECT_ID = "my-project-agriloop-76016"
TARGET_VILLAGE_ID = "PB-SNG-039755"
START_DATE = "2025-08-01"
END_DATE = "2025-09-01"

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
GEOJSON_PATH = os.path.join(BASE_DIR, "data_pipeline", "output", "villages.geojson")
OUTPUT_CSV_PATH = os.path.join(BASE_DIR, "data_pipeline", "output", "test_ndvi_saron.csv")


def mask_s2_sr(image):
    """
    Mask cloud, cloud shadow, cirrus, snow, defective and no-data pixels using SCL band.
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
    # Valid pixels: not in [0, 1, 3, 8, 9, 10, 11]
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


def run_pipeline():
    print(f"Initializing Earth Engine with project: {PROJECT_ID}")
    ee.Initialize(project=PROJECT_ID)

    test_str = ee.String("Earth Engine connected").getInfo()
    print(f"API Connection verified: {test_str}")

    # 1. Load village polygon from villages.geojson
    print(f"Loading village boundary from: {GEOJSON_PATH}")
    with open(GEOJSON_PATH, "r", encoding="utf-8") as f:
        geojson_data = json.load(f)

    village_feature = None
    for feat in geojson_data.get("features", []):
        if feat.get("properties", {}).get("village_id") == TARGET_VILLAGE_ID:
            village_feature = feat
            break

    if not village_feature:
        raise ValueError(f"Village {TARGET_VILLAGE_ID} not found in {GEOJSON_PATH}")

    props = village_feature["properties"]
    village_name = props["village_name"]
    district = props["district"]
    geom_data = village_feature["geometry"]

    print(f"Found village: {village_name} ({TARGET_VILLAGE_ID}), District: {district}")
    ee_geom = ee.Geometry(geom_data)

    # 2. Query Sentinel-2 Collection
    print(f"Querying COPERNICUS/S2_SR_HARMONIZED for {START_DATE} to {END_DATE}...")
    s2_raw = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(ee_geom)
        .filterDate(START_DATE, END_DATE)
        .select(["B4", "B8", "SCL"])
    )

    image_count_before = s2_raw.size().getInfo()
    print(f"Image count before filtering/masking: {image_count_before}")

    if image_count_before == 0:
        raise RuntimeError(f"No Sentinel-2 images found for bounding region between {START_DATE} and {END_DATE}.")

    # 3. Apply SCL mask and compute NDVI
    s2_processed = s2_raw.map(mask_s2_sr)

    # Count images that contain valid pixels within the village
    def count_valid_pixels(img):
        valid_cnt = img.select("ndvi").reduceRegion(
            reducer=ee.Reducer.count(),
            geometry=ee_geom,
            scale=10,
            maxPixels=1e8
        ).get("ndvi")
        return img.set("valid_pixel_count", valid_cnt)

    s2_with_counts = s2_processed.map(count_valid_pixels)
    s2_valid = s2_with_counts.filter(ee.Filter.gt("valid_pixel_count", 0))
    image_count_after = s2_valid.size().getInfo()
    print(f"Image count after filtering for clear pixels: {image_count_after}")

    # 4. Generate composite and calculate statistics
    # Use median composite across valid observations in the time window
    ndvi_composite = s2_processed.select("ndvi").median()

    # Reducers for village-level mean, median, and valid pixel count
    stats = ndvi_composite.reduceRegion(
        reducer=ee.Reducer.mean().combine(
            reducer2=ee.Reducer.median(),
            sharedInputs=True
        ).combine(
            reducer2=ee.Reducer.count(),
            sharedInputs=True
        ),
        geometry=ee_geom,
        scale=10,
        maxPixels=1e8
    ).getInfo()

    print(f"Raw reduction stats: {stats}")

    ndvi_mean = stats.get("ndvi_mean")
    ndvi_median = stats.get("ndvi_median")
    valid_pixel_count = stats.get("ndvi_count", 0)

    # Calculate exact valid area coverage percentage
    valid_mask_img = ndvi_composite.select("ndvi").mask().unmask(0)
    mask_mean = valid_mask_img.reduceRegion(
        reducer=ee.Reducer.mean(),
        geometry=ee_geom,
        scale=10,
        maxPixels=1e8
    ).getInfo().get("ndvi", 0.0)

    valid_area_pct = round(mask_mean * 100.0, 2) if mask_mean else 0.0
    print(f"Valid area coverage: {valid_area_pct}% ({valid_pixel_count} valid pixels)")

    # Determine meaningful quality flag based on actual area coverage
    if valid_pixel_count == 0 or valid_area_pct == 0.0:
        quality_flag = "HEAVY_CLOUD_NO_VALID_PIXELS"
        ndvi_mean = None
        ndvi_median = None
    elif valid_area_pct < 25.0:
        quality_flag = "LOW_COVERAGE"
    elif valid_area_pct < 75.0:
        quality_flag = "MEDIUM_COVERAGE"
    else:
        quality_flag = "HIGH_CONFIDENCE_CLEAR"

    # Validate output values
    if ndvi_mean is not None:
        assert -1.0 <= ndvi_mean <= 1.0, f"NDVI mean out of bounds: {ndvi_mean}"
        assert -1.0 <= ndvi_median <= 1.0, f"NDVI median out of bounds: {ndvi_median}"
        print(f"Validated NDVI values: Mean = {ndvi_mean:.4f}, Median = {ndvi_median:.4f}")

    # 5. Save results to CSV
    os.makedirs(os.path.dirname(OUTPUT_CSV_PATH), exist_ok=True)
    row = {
        "village_id": TARGET_VILLAGE_ID,
        "village_name": village_name,
        "district": district,
        "start_date": START_DATE,
        "end_date": END_DATE,
        "image_count": image_count_before,
        "image_count_with_valid_pixels": image_count_after,
        "ndvi_mean": f"{ndvi_mean:.4f}" if ndvi_mean is not None else "",
        "ndvi_median": f"{ndvi_median:.4f}" if ndvi_median is not None else "",
        "valid_pixel_count": valid_pixel_count,
        "quality_flag": quality_flag
    }

    # Match required column list
    fieldnames = [
        "village_id",
        "village_name",
        "district",
        "start_date",
        "end_date",
        "image_count",
        "ndvi_mean",
        "ndvi_median",
        "valid_pixel_count",
        "quality_flag"
    ]

    # Write CSV
    with open(OUTPUT_CSV_PATH, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames, extrasaction="ignore")
        writer.writeheader()
        writer.writerow(row)

    print(f"Successfully saved NDVI test results to: {OUTPUT_CSV_PATH}")
    return row


if __name__ == "__main__":
    run_pipeline()
