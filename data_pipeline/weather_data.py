"""
ERA5-Land Historical Weather Data Pipeline (Part 2, Section 9)
Retrieves daily precipitation, maximum temperature, and minimum temperature from
ECMWF/ERA5_LAND/DAILY_AGGR for all 1,078 villages in Sangrur & Tarn Taran for Kharif 2025.
Output schema matches backend/app/models/tables.py (WeatherObservation).
"""

import os
import json
import csv
import sys
from datetime import datetime
import ee
from shapely.geometry import shape

PROJECT_ID = "my-project-agriloop-76016"
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
GEOJSON_PATH = os.path.join(BASE_DIR, "data_pipeline", "output", "villages.geojson")
OUTPUT_CSV = os.path.join(BASE_DIR, "data_pipeline", "output", "weather_observations.csv")

# Monthly chunks to respect Earth Engine's 5000 element getInfo limit
MONTH_CHUNKS = [
    ("2025-06-01", "2025-07-01"),
    ("2025-07-01", "2025-08-01"),
    ("2025-08-01", "2025-09-01"),
    ("2025-09-01", "2025-10-01"),
    ("2025-10-01", "2025-11-01"),
    ("2025-11-01", "2025-12-01"),
]


def run_weather_pipeline():
    print(f"Initializing Earth Engine with project: {PROJECT_ID}")
    ee.Initialize(project=PROJECT_ID)

    print(f"Loading village geometries from: {GEOJSON_PATH}")
    with open(GEOJSON_PATH, "r", encoding="utf-8") as f:
        geo = json.load(f)

    features = geo["features"]
    print(f"Loaded {len(features)} village features.")

    village_centroids = []
    grid_cells = {}

    for f in features:
        props = f["properties"]
        geom = shape(f["geometry"])
        c = geom.centroid
        v_info = {
            "village_id": props["village_id"],
            "village_name": props["village_name"],
            "district": props["district"],
            "lon": c.x,
            "lat": c.y
        }
        village_centroids.append(v_info)
        grid_key = (round(c.y, 1), round(c.x, 1))
        if grid_key not in grid_cells:
            grid_cells[grid_key] = []
        grid_cells[grid_key].append(v_info)

    print(f"Grouped {len(village_centroids)} villages into {len(grid_cells)} unique ERA5 grid cells.")

    grid_pts = []
    for (lat, lon), v_list in grid_cells.items():
        cell_id = f"{lat:.1f}_{lon:.1f}"
        grid_pts.append(
            ee.Feature(ee.Geometry.Point(lon, lat), {"cell_id": cell_id})
        )
    fc_grid = ee.FeatureCollection(grid_pts)

    def extract_day(img):
        d_str = img.date().format("YYYY-MM-dd")
        sampled = img.reduceRegions(
            collection=fc_grid,
            reducer=ee.Reducer.first(),
            scale=11132
        )
        return sampled.map(lambda f: f.set("obs_date", d_str))

    weather_by_cell = {}

    for idx, (m_start, m_end) in enumerate(MONTH_CHUNKS, 1):
        print(f"Extracting month [{idx}/{len(MONTH_CHUNKS)}]: {m_start} to {m_end}...")
        era5_sub = (
            ee.ImageCollection("ECMWF/ERA5_LAND/DAILY_AGGR")
            .filterDate(m_start, m_end)
            .select(["temperature_2m_max", "temperature_2m_min", "total_precipitation_sum"])
        )
        sub_fc = era5_sub.map(extract_day).flatten()
        month_feats = sub_fc.getInfo()["features"]
        print(f"  Retrieved {len(month_feats)} records for {m_start}..{m_end}")

        for feat in month_feats:
            p = feat["properties"]
            cid = p.get("cell_id")
            obs_date = p.get("obs_date")
            t_max_k = p.get("temperature_2m_max")
            t_min_k = p.get("temperature_2m_min")
            precip_m = p.get("total_precipitation_sum")

            t_max_c = round(t_max_k - 273.15, 2) if t_max_k is not None else None
            t_min_c = round(t_min_k - 273.15, 2) if t_min_k is not None else None
            rain_mm = round(precip_m * 1000.0, 2) if precip_m is not None else None

            weather_by_cell[(cid, obs_date)] = {
                "rain_mm": rain_mm,
                "temp_max_c": t_max_c,
                "temp_min_c": t_min_c
            }

    # Map back to all 1,078 villages
    print("Mapping grid cell weather records to all 1,078 villages...")
    output_rows = []
    dates = sorted(list(set(d for (cid, d) in weather_by_cell.keys())))
    print(f"Time series spans {len(dates)} days ({dates[0]} to {dates[-1]}).")

    for v in village_centroids:
        c_lat, c_lon = round(v["lat"], 1), round(v["lon"], 1)
        cid = f"{c_lat:.1f}_{c_lon:.1f}"
        vid = v["village_id"]
        vname = v["village_name"]
        district = v["district"]

        for d in dates:
            w = weather_by_cell.get((cid, d), {})
            rain_val = f"{w['rain_mm']:.2f}" if w.get("rain_mm") is not None else ""
            tmax_val = f"{w['temp_max_c']:.2f}" if w.get("temp_max_c") is not None else ""
            tmin_val = f"{w['temp_min_c']:.2f}" if w.get("temp_min_c") is not None else ""

            output_rows.append({
                "village_id": vid,
                "village_name": vname,
                "district": district,
                "obs_date": d,
                "rain_mm": rain_val,
                "temp_max_c": tmax_val,
                "temp_min_c": tmin_val,
                "source": "ECMWF_ERA5_LAND"
            })

    print(f"Generated {len(output_rows)} village-day weather records.")

    # Save to CSV
    os.makedirs(os.path.dirname(OUTPUT_CSV), exist_ok=True)
    fieldnames = [
        "village_id",
        "village_name",
        "district",
        "obs_date",
        "rain_mm",
        "temp_max_c",
        "temp_min_c",
        "source"
    ]

    with open(OUTPUT_CSV, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(output_rows)

    print(f"Successfully saved weather observations to: {OUTPUT_CSV}")
    return len(output_rows)


if __name__ == "__main__":
    run_weather_pipeline()
