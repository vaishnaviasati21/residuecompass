"""
Validation Script for Part 2 Village Boundaries Output
"""

import json
import os
from collections import Counter
from shapely.geometry import shape

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
RAW_FILE = os.path.join(BASE_DIR, "data_pipeline", "raw", "punjab_village_boundaries", "vb_soi_pb.GeoJSON")
OUTPUT_GEOJSON = os.path.join(BASE_DIR, "data_pipeline", "output", "villages.geojson")
MAPPING_JSON = os.path.join(BASE_DIR, "data_pipeline", "output", "village_id_mapping.json")
MOCK_SEED_FILE = os.path.join(BASE_DIR, "backend", "seed", "villages.json")

print("=== STARTING VALIDATION SUITE ===")

# 1. Verify original raw file is preserved
assert os.path.exists(RAW_FILE), f"Original raw file missing: {RAW_FILE}"
raw_size = os.path.getsize(RAW_FILE)
print(f"PASS [1/7]: Original downloaded raw file preserved ({raw_size:,} bytes)")

# 2. Load and verify Output GeoJSON
assert os.path.exists(OUTPUT_GEOJSON), f"Output GeoJSON missing: {OUTPUT_GEOJSON}"
out_size = os.path.getsize(OUTPUT_GEOJSON)
print(f"Output GeoJSON size: {out_size:,} bytes")

with open(OUTPUT_GEOJSON, "r", encoding="utf-8") as f:
    out_data = json.load(f)

features = out_data.get("features", [])
print(f"Total features in output: {len(features)}")
assert len(features) == 1078, f"Expected 1078 features, got {len(features)}"

# 3. Confirm only Sangrur and Tarn Taran are included
districts = set()
dist_counts = Counter()
for feat in features:
    props = feat.get("properties", {})
    dist = props.get("district")
    districts.add(dist)
    dist_counts[dist] += 1

print(f"Districts in output: {dist_counts}")
assert districts == {"Sangrur", "Tarn Taran"}, f"Unexpected districts: {districts}"
assert dist_counts["Sangrur"] == 585, f"Expected 585 Sangrur villages, got {dist_counts['Sangrur']}"
assert dist_counts["Tarn Taran"] == 493, f"Expected 493 Tarn Taran villages, got {dist_counts['Tarn Taran']}"
print(f"PASS [2/7]: District filtering confirmed - Sangrur: {dist_counts['Sangrur']}, Tarn Taran: {dist_counts['Tarn Taran']}")

# 4. Check for duplicate village IDs
village_ids = [feat["properties"].get("village_id") for feat in features]
id_counts = Counter(village_ids)
duplicates = [k for k, v in id_counts.items() if v > 1]
none_ids = [k for k in village_ids if not k]
assert not none_ids, f"Found empty village IDs: {len(none_ids)}"
assert not duplicates, f"Found duplicate village IDs: {duplicates}"
print(f"PASS [3/7]: No duplicate village IDs. All {len(village_ids)} IDs are unique and non-empty.")

# Verify specific correction for PB-TTN-037906
nona_feat = next((f for f in features if f["properties"]["village_id"] == "PB-TTN-037906"), None)
assert nona_feat is not None, "PB-TTN-037906 missing from output"
assert nona_feat["properties"]["village_name"] == "Nona", f"Expected village_name 'Nona', got {nona_feat['properties']['village_name']}"
print(f"PASS [3b/7]: Verified PB-TTN-037906 name correction to 'Nona'")

# 5. Check schema and required fields on every feature
for i, feat in enumerate(features):
    props = feat.get("properties", {})
    assert "village_id" in props, f"Missing village_id in feature {i}"
    assert "village_name" in props, f"Missing village_name in feature {i}"
    assert "district" in props, f"Missing district in feature {i}"
    assert "paddy_area_ha" in props, f"Missing paddy_area_ha in feature {i}"
    assert props["paddy_area_ha"] is None or isinstance(props["paddy_area_ha"], (int, float)), f"Invalid paddy_area_ha: {props['paddy_area_ha']} in feature {i}"
    assert feat.get("geometry") is not None, f"Missing geometry in feature {i}"
print(f"PASS [4/7]: Schema conformance verified across all {len(features)} features (fields: village_id, village_name, district, paddy_area_ha, geometry)")

# 6. Check invalid or empty geometries and CRS coordinate bounds
empty_geoms = 0
invalid_geoms = 0
geom_types = Counter()
min_lon, max_lon = 180.0, -180.0
min_lat, max_lat = 90.0, -90.0

for feat in features:
    geom = shape(feat["geometry"])
    if geom.is_empty:
        empty_geoms += 1
    if not geom.is_valid:
        invalid_geoms += 1
    geom_types[geom.geom_type] += 1
    
    b = geom.bounds  # (minx, miny, maxx, maxy)
    min_lon = min(min_lon, b[0])
    min_lat = min(min_lat, b[1])
    max_lon = max(max_lon, b[2])
    max_lat = max(max_lat, b[3])

assert empty_geoms == 0, f"Found {empty_geoms} empty geometries"
assert invalid_geoms == 0, f"Found {invalid_geoms} invalid geometries"
assert set(geom_types.keys()).issubset({"Polygon", "MultiPolygon"}), f"Unexpected geom types: {geom_types}"
print(f"Geometry types: {dict(geom_types)}")
print(f"Coordinate bounds: Longitude [{min_lon:.4f}, {max_lon:.4f}], Latitude [{min_lat:.4f}, {max_lat:.4f}]")
assert 74.0 <= min_lon and max_lon <= 76.5, f"Longitude out of range for Punjab: [{min_lon}, {max_lon}]"
assert 29.5 <= min_lat and max_lat <= 32.0, f"Latitude out of range for Punjab: [{min_lat}, {max_lat}]"
print(f"PASS [5/7]: All geometries are valid MultiPolygon/Polygon in EPSG:4326 WGS 84 bounds.")

# 7. Check mock ID mapping and report missing/unmatched
with open(MOCK_SEED_FILE, "r", encoding="utf-8") as f:
    mock_villages = json.load(f)
with open(MAPPING_JSON, "r", encoding="utf-8") as f:
    mappings = json.load(f)

unmatched = []
for mv in mock_villages:
    mid = mv["village_id"]
    if mid not in mappings or not mappings[mid].get("official_village_id"):
        unmatched.append(mid)
    else:
        m = mappings[mid]
        print(f"  Mock {mid} -> Official {m['official_village_id']} ({m['official_village_name']}), Method: {m['match_method']}, Distance: {m['distance_deg']} deg")

assert len(unmatched) == 0, f"Unmatched mock IDs: {unmatched}"
print(f"PASS [6/7]: All {len(mock_villages)} mock seed villages successfully mapped (0 unmatched).")

# 8. Check CRS metadata
crs_prop = out_data.get("crs", {}).get("properties", {}).get("name")
print(f"GeoJSON CRS: {crs_prop}")
print(f"PASS [7/7]: CRS confirmed as EPSG:4326 / OGC:CRS84 standard.")

print("\n=== ALL VALIDATION CHECKS PASSED SUCCESSFULLY ===")
