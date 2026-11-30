"""
Master Village-Wise Geospatial & Remote Sensing Aggregation Pipeline (Part 2, Section 10)
Integrates:
  1. villages.geojson (official boundaries)
  2. paddy_area_by_village.csv (phenological crop classification)
  3. ndvi_observations.csv (Sentinel-2 10-day time series)
  4. firms_fire_observations.csv (NASA FIRMS active fire points)
  5. burn_evidence.csv (Sentinel-2 NBR / dNBR spectral burn scars)
  6. weather_observations.csv (ERA5-Land daily meteorology)

Outputs:
  - data_pipeline/output/village_master_summary.csv
  - updates data_pipeline/output/villages.geojson (populating paddy_area_ha while preserving Part 1 schema)
"""

import os
import json
import csv
from collections import defaultdict
from shapely.geometry import shape
import pyproj
from shapely.ops import transform

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
GEOJSON_PATH = os.path.join(BASE_DIR, "data_pipeline", "output", "villages.geojson")
PADDY_CSV = os.path.join(BASE_DIR, "data_pipeline", "output", "paddy_area_by_village.csv")
NDVI_CSV = os.path.join(BASE_DIR, "data_pipeline", "output", "ndvi_observations.csv")
FIRMS_CSV = os.path.join(BASE_DIR, "data_pipeline", "output", "firms_fire_observations.csv")
BURN_CSV = os.path.join(BASE_DIR, "data_pipeline", "output", "burn_evidence.csv")
WEATHER_CSV = os.path.join(BASE_DIR, "data_pipeline", "output", "weather_observations.csv")

OUTPUT_SUMMARY_CSV = os.path.join(BASE_DIR, "data_pipeline", "output", "village_master_summary.csv")


def run_aggregation():
    print("=" * 60)
    print("STARTING RESIDUE COMPASS MASTER VILLAGE AGGREGATION")
    print("=" * 60)

    # 1. Load Village Boundaries
    print(f"Loading village boundaries: {GEOJSON_PATH}")
    with open(GEOJSON_PATH, "r", encoding="utf-8") as f:
        geo = json.load(f)

    villages = {}
    wgs84 = pyproj.CRS("EPSG:4326")
    utm43n = pyproj.CRS("EPSG:32643")
    project = pyproj.Transformer.from_crs(wgs84, utm43n, always_xy=True).transform

    for feat in geo["features"]:
        props = feat["properties"]
        vid = props["village_id"]
        geom = shape(feat["geometry"])
        geom_utm = transform(project, geom)
        area_ha = round(geom_utm.area / 10000.0, 2)

        villages[vid] = {
            "village_id": vid,
            "village_name": props["village_name"],
            "district": props["district"],
            "total_area_ha": area_ha,
            "paddy_area_ha": None,
            "paddy_coverage_pct": 0.0,
            "peak_ndvi": None,
            "peak_ndvi_period": "",
            "harvest_drop_ndvi": None,
            "fire_detection_count": 0,
            "mean_dnbr": 0.0,
            "burn_coverage_pct": 0.0,
            "burn_evidence_tier": "NO_BURN_EVIDENCE",
            "cumulative_rainfall_mm": 0.0,
            "mean_temp_max_c": 0.0,
            "mean_temp_min_c": 0.0
        }

    print(f"Loaded {len(villages)} base village records.")

    # 2. Integrate Paddy Area
    if os.path.exists(PADDY_CSV):
        print(f"Integrating Paddy Area from: {PADDY_CSV}")
        with open(PADDY_CSV, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                vid = row["village_id"]
                if vid in villages:
                    pha = float(row["paddy_area_ha"]) if row.get("paddy_area_ha") else 0.0
                    villages[vid]["paddy_area_ha"] = round(pha, 2)
                    tot = villages[vid]["total_area_ha"]
                    if tot > 0:
                        villages[vid]["paddy_coverage_pct"] = round(min(100.0, (pha / tot) * 100.0), 2)
    else:
        print(f"Warning: {PADDY_CSV} not found yet. Skipping paddy merge.")

    # 3. Integrate NDVI Observations
    if os.path.exists(NDVI_CSV):
        print(f"Integrating NDVI Time Series from: {NDVI_CSV}")
        ndvi_by_v = defaultdict(list)
        with open(NDVI_CSV, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                vid = row["village_id"]
                mean_str = row.get("ndvi_mean", "")
                if mean_str and mean_str.strip():
                    try:
                        val = float(mean_str)
                        p_start = row.get("period_start", "")
                        ndvi_by_v[vid].append((p_start, val))
                    except ValueError:
                        pass

        for vid, records in ndvi_by_v.items():
            if vid in villages and records:
                # Find peak
                records.sort(key=lambda x: x[1], reverse=True)
                peak_period, peak_val = records[0]
                # Late season (harvest) value
                late_vals = [r[1] for r in records if r[0] >= "2025-10-15"]
                min_late = min(late_vals) if late_vals else records[-1][1]
                drop = round(max(0.0, peak_val - min_late), 4)

                villages[vid]["peak_ndvi"] = round(peak_val, 4)
                villages[vid]["peak_ndvi_period"] = peak_period
                villages[vid]["harvest_drop_ndvi"] = drop
    else:
        print(f"Warning: {NDVI_CSV} not found yet. Skipping NDVI merge.")

    # 4. Integrate FIRMS Active Fire Detections
    if os.path.exists(FIRMS_CSV):
        print(f"Integrating FIRMS Active Fires from: {FIRMS_CSV}")
        fire_counts = defaultdict(int)
        with open(FIRMS_CSV, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                vid = row.get("village_id")
                if vid:
                    fire_counts[vid] += 1

        for vid, count in fire_counts.items():
            if vid in villages:
                villages[vid]["fire_detection_count"] = count
    else:
        print(f"Warning: {FIRMS_CSV} not found yet. Skipping FIRMS merge.")

    # 5. Integrate Burn Evidence (NBR/dNBR)
    if os.path.exists(BURN_CSV):
        print(f"Integrating Burn Evidence from: {BURN_CSV}")
        with open(BURN_CSV, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                vid = row.get("village_id")
                if vid in villages:
                    dnbr_str = row.get("dnbr_mean", "")
                    burn_pct_str = row.get("burn_coverage_pct", "")
                    tier = row.get("evidence_tier", "NO_BURN_EVIDENCE")

                    if dnbr_str and dnbr_str.strip():
                        try:
                            villages[vid]["mean_dnbr"] = round(float(dnbr_str), 4)
                        except ValueError:
                            pass
                    if burn_pct_str and burn_pct_str.strip():
                        try:
                            villages[vid]["burn_coverage_pct"] = round(float(burn_pct_str), 2)
                        except ValueError:
                            pass
                    villages[vid]["burn_evidence_tier"] = tier
    else:
        print(f"Warning: {BURN_CSV} not found yet. Skipping Burn Evidence merge.")

    # 6. Integrate Weather Observations
    if os.path.exists(WEATHER_CSV):
        print(f"Integrating Weather Observations from: {WEATHER_CSV}")
        weather_by_v = defaultdict(lambda: {"rain": 0.0, "tmax_sum": 0.0, "tmin_sum": 0.0, "count": 0})
        with open(WEATHER_CSV, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                vid = row.get("village_id")
                rain_str = row.get("rain_mm", "")
                tmax_str = row.get("temp_max_c", "")
                tmin_str = row.get("temp_min_c", "")

                try:
                    r_val = float(rain_str) if rain_str else 0.0
                    weather_by_v[vid]["rain"] += r_val
                except ValueError:
                    pass

                try:
                    if tmax_str and tmin_str:
                        weather_by_v[vid]["tmax_sum"] += float(tmax_str)
                        weather_by_v[vid]["tmin_sum"] += float(tmin_str)
                        weather_by_v[vid]["count"] += 1
                except ValueError:
                    pass

        for vid, w in weather_by_v.items():
            if vid in villages:
                villages[vid]["cumulative_rainfall_mm"] = round(w["rain"], 2)
                if w["count"] > 0:
                    villages[vid]["mean_temp_max_c"] = round(w["tmax_sum"] / w["count"], 2)
                    villages[vid]["mean_temp_min_c"] = round(w["tmin_sum"] / w["count"], 2)
    else:
        print(f"Warning: {WEATHER_CSV} not found yet. Skipping Weather merge.")

    # 7. Write Master Summary CSV
    fieldnames = [
        "village_id",
        "village_name",
        "district",
        "total_area_ha",
        "paddy_area_ha",
        "paddy_coverage_pct",
        "peak_ndvi",
        "peak_ndvi_period",
        "harvest_drop_ndvi",
        "fire_detection_count",
        "mean_dnbr",
        "burn_coverage_pct",
        "burn_evidence_tier",
        "cumulative_rainfall_mm",
        "mean_temp_max_c",
        "mean_temp_min_c"
    ]

    os.makedirs(os.path.dirname(OUTPUT_SUMMARY_CSV), exist_ok=True)
    summary_rows = list(villages.values())
    summary_rows.sort(key=lambda x: (x["district"], x["village_name"]))

    with open(OUTPUT_SUMMARY_CSV, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(summary_rows)

    print(f"\nSaved Master Summary for {len(summary_rows)} villages to: {OUTPUT_SUMMARY_CSV}")

    # 8. Update villages.geojson with populated paddy_area_ha
    # Preserves Part 1 schema: village_id, village_name, district, paddy_area_ha, geometry
    print(f"Updating paddy_area_ha in: {GEOJSON_PATH}")
    for feat in geo["features"]:
        vid = feat["properties"]["village_id"]
        if vid in villages and villages[vid]["paddy_area_ha"] is not None:
            feat["properties"]["paddy_area_ha"] = villages[vid]["paddy_area_ha"]

    with open(GEOJSON_PATH, "w", encoding="utf-8") as f:
        json.dump(geo, f, indent=2)

    print("Successfully updated villages.geojson with empirical paddy area.")
    print("=" * 60)


if __name__ == "__main__":
    run_aggregation()
