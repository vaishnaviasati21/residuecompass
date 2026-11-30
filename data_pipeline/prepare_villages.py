"""
Data Pipeline: Punjab Village Boundaries Processing Script (Part 2)

Prepares official village boundaries for Sangrur and Tarn Taran:
- Source: Survey of India (SOI) Punjab Village Boundaries GeoJSON (EPSG:7755)
- Output: EPSG:4326 GeoJSON with valid geometries, stable LGD-based IDs, and clean schema
"""

import json
import os
import sys
from collections import Counter
import numpy as np
from pyproj import Transformer
import shapely
from shapely.geometry import shape, mapping, Polygon, MultiPolygon, GeometryCollection
from shapely.validation import make_valid

# Define paths relative to repo root
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
RAW_FILE = os.path.join(BASE_DIR, "data_pipeline", "raw", "punjab_village_boundaries", "vb_soi_pb.GeoJSON")
OUTPUT_DIR = os.path.join(BASE_DIR, "data_pipeline", "output")
OUTPUT_GEOJSON = os.path.join(OUTPUT_DIR, "villages.geojson")
MAPPING_JSON = os.path.join(OUTPUT_DIR, "village_id_mapping.json")
MOCK_SEED_FILE = os.path.join(BASE_DIR, "backend", "seed", "villages.json")

os.makedirs(OUTPUT_DIR, exist_ok=True)

print(f"Reading raw boundary data from: {RAW_FILE}")
with open(RAW_FILE, "r", encoding="utf-8") as f:
    raw_data = json.load(f)

raw_features = raw_data.get("features", [])
print(f"Total features in raw file: {len(raw_features)}")

# Transformer from EPSG:7755 (India NSF LCC) to EPSG:4326 (WGS 84 Lon/Lat)
transformer = Transformer.from_crs("EPSG:7755", "EPSG:4326", always_xy=True)

def project_coords(coords):
    # Vectorized transformation: coords is (N, 2)
    x, y = transformer.transform(coords[:, 0], coords[:, 1])
    # Round to 6 decimal places (~0.1m precision)
    return np.column_stack([np.round(x, 6), np.round(y, 6)])

# Districts to include
ALLOWED_DISTRICTS = {
    "sangrur": "Sangrur",
    "tarn taran": "Tarn Taran",
    "tarntaran": "Tarn Taran"
}

DISTRICT_PREFIX = {
    "Sangrur": "PB-SNG",
    "Tarn Taran": "PB-TTN"
}

# Data cleaning overrides for verified source anomalies (raw file preserved untouched)
NAME_OVERRIDES = {
    "PB-TTN-037906": "Nona"  # Raw SOI has "None", Census 2011 & Gram Panchayat is NONA
}

filtered_features = []
district_counts = Counter()
repaired_count = 0
dropped_empty_count = 0

for feat in raw_features:
    props = feat.get("properties", {})
    raw_dist = str(props.get("district", "")).strip().lower()
    
    if raw_dist not in ALLOWED_DISTRICTS:
        continue
    
    canon_dist = ALLOWED_DISTRICTS[raw_dist]
    district_counts[canon_dist] += 1
    
    # Village code & name
    vlcode = str(props.get("vlcode", "")).strip()
    village_name = str(props.get("village", "")).strip()
    
    if not vlcode:
        raise ValueError(f"Missing vlcode for feature: {props}")
    if not village_name:
        raise ValueError(f"Missing village name for feature: {props}")
    
    prefix = DISTRICT_PREFIX[canon_dist]
    village_id = f"{prefix}-{vlcode}"
    
    if village_id in NAME_OVERRIDES:
        village_name = NAME_OVERRIDES[village_id]
    
    # Process geometry
    raw_geom = shape(feat["geometry"])
    geom_4326 = shapely.transform(raw_geom, project_coords)
    
    if geom_4326.is_empty:
        dropped_empty_count += 1
        continue
        
    if not geom_4326.is_valid:
        geom_4326 = make_valid(geom_4326)
        repaired_count += 1
        
    # Ensure geometry is strictly Polygon or MultiPolygon
    if isinstance(geom_4326, GeometryCollection):
        polys = [g for g in geom_4326.geoms if isinstance(g, (Polygon, MultiPolygon))]
        if not polys:
            dropped_empty_count += 1
            continue
        geom_4326 = shapely.unary_union(polys)
        
    if not isinstance(geom_4326, (Polygon, MultiPolygon)):
        raise TypeError(f"Unexpected geometry type: {type(geom_4326)} for {village_id}")
    
    # Re-verify validity
    if not geom_4326.is_valid:
        geom_4326 = make_valid(geom_4326)
        repaired_count += 1
        
    out_feature = {
        "type": "Feature",
        "id": village_id,
        "properties": {
            "village_id": village_id,
            "village_name": village_name,
            "district": canon_dist,
            "paddy_area_ha": None
        },
        "geometry": mapping(geom_4326)
    }
    filtered_features.append(out_feature)

print(f"\nFiltered village counts: {dict(district_counts)}")
print(f"Total output features: {len(filtered_features)}")
print(f"Repaired geometries: {repaired_count}")
print(f"Dropped empty geometries: {dropped_empty_count}")

# Check duplicate village IDs
vids = [f["properties"]["village_id"] for f in filtered_features]
dup_vids = [k for k, v in Counter(vids).items() if v > 1]
if dup_vids:
    raise ValueError(f"Duplicate village IDs detected: {dup_vids}")
print(f"All {len(vids)} village IDs are unique.")

# Build Output GeoJSON
output_geojson = {
    "type": "FeatureCollection",
    "name": "punjab_villages_sangrur_tarntaran",
    "crs": {
        "type": "name",
        "properties": {
            "name": "urn:ogc:def:crs:OGC:1.3:CRS84"
        }
    },
    "features": filtered_features
}

with open(OUTPUT_GEOJSON, "w", encoding="utf-8") as f:
    json.dump(output_geojson, f, ensure_ascii=False)
print(f"Successfully wrote output GeoJSON to: {OUTPUT_GEOJSON}")

# Map existing mock village IDs
print("\n--- Mapping Existing Mock Seed Villages ---")
with open(MOCK_SEED_FILE, "r", encoding="utf-8") as f:
    mock_villages = json.load(f)

mappings = {}
for mv in mock_villages:
    mid = mv["village_id"]
    mname = mv["village_name"]
    mdist = mv["district"]
    c_coords = mv["centroid"]["coordinates"]
    mpt = shapely.geometry.Point(c_coords[0], c_coords[1])
    
    matched = None
    # Check spatial containment
    for feat in filtered_features:
        f_props = feat["properties"]
        if f_props["district"] != mdist:
            continue
        g = shape(feat["geometry"])
        if g.contains(mpt) or g.distance(mpt) < 1e-6:
            matched = {
                "mock_village_id": mid,
                "mock_village_name": mname,
                "mock_district": mdist,
                "mock_centroid": c_coords,
                "official_village_id": f_props["village_id"],
                "official_village_name": f_props["village_name"],
                "official_district": f_props["district"],
                "match_method": "spatial_point_in_polygon",
                "distance_deg": 0.0,
                "notes": f"Mock centroid coordinates fall directly inside official boundary of {f_props['village_name']}"
            }
            break
            
    if not matched:
        # Fallback to nearest
        best_d = float("inf")
        best_feat = None
        for feat in filtered_features:
            f_props = feat["properties"]
            if f_props["district"] != mdist:
                continue
            g = shape(feat["geometry"])
            d = g.distance(mpt)
            if d < best_d:
                best_d = d
                best_feat = feat
        matched = {
            "mock_village_id": mid,
            "mock_village_name": mname,
            "mock_district": mdist,
            "mock_centroid": c_coords,
            "official_village_id": best_feat["properties"]["village_id"],
            "official_village_name": best_feat["properties"]["village_name"],
            "official_district": best_feat["properties"]["district"],
            "match_method": "nearest_boundary",
            "distance_deg": best_d,
            "notes": f"Nearest official village boundary"
        }
    mappings[mid] = matched
    print(f"Matched {mid} ({mname}, {mdist}) -> {matched['official_village_id']} ({matched['official_village_name']}) via {matched['match_method']}")

with open(MAPPING_JSON, "w", encoding="utf-8") as f:
    json.dump(mappings, f, indent=2, ensure_ascii=False)
print(f"Successfully wrote mock ID mapping to: {MAPPING_JSON}")

print("\n--- Summary Validation Complete ---")
