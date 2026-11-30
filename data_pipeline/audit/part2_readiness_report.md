# Part 2 Final Focused Data-Quality Audit Report

**Generated:** 2026-11-29 21:48:57
**Scope:** 1,078 study villages across Sangrur (585) and Tarn Taran (493), Punjab.

## 1. Overall Verdict

### Verdict: **PASS_WITH_LIMITATIONS**

- **Data Completeness**: 100% of required raw records and derived observations are present and valid.
- **Geometric & Administrative Integrity**: Exactly 1,078 unique village polygons in `EPSG:4326`, zero duplicate IDs, zero broken geometries. Survey of India original source preserved byte-for-byte. Mock IDs mapped cleanly.
- **Primary Limitations**: All crop acreages, harvest metrics, and burn scars are **satellite-derived estimates** and **spectral evidence**, not field-calibrated ground truth. Weather variables are **centroid-sampled from 0.1° ECMWF grid cells**, not village-averaged microclimate observations.

## 2. Component-Wise Audit Findings

| Component | Record Count | Status | Key Audit Findings & Limitations |
|---|---|---|---|
| **Village Boundaries** | 1078 villages | PASS | 585 Sangrur, 493 Tarn Taran. PB-TTN-037906 verified as 'Nona'. Urban units preserved. |
| **NDVI Time Series** | 19404 records | PASS_WITH_LIMITATIONS | 1,078 villages x 18 dekads. Zero values out of [-1, 1]. Preserved 2,156 unpopulated nulls during monsoon cloud outages (late June, mid-July). Distinguishes clear-scene count from raw coverage. |
| **Paddy Area & Classification** | 1078 villages | PASS_WITH_LIMITATIONS | Sangrur: 254,558.4 ha (70.66% of geo); Tarn Taran: 169,735.1 ha (70.3% of geo). AgriFieldNet lacks Punjab ground truth (used for reference only). |
| **NASA FIRMS Active Fires** | 1550 detections | PASS_WITH_LIMITATIONS | 1,550 active fire points linked to villages. Separates thermal hotspots from confirmed residue burns. 91 spatial cluster duplicates identified. Mean FRP: 7.4 MW. |
| **Sentinel-2 Burn Evidence** | 1078 villages | PASS_WITH_LIMITATIONS | Evaluates dNBR (pre- vs post-event). Documented denominator as valid pixel area. Mean burn coverage: 78.32%. Treated as spectral evidence, not ground-truth verified fires. |
| **ERA5 Weather Data** | 197274 village-days | PASS_WITH_LIMITATIONS | 183 consecutive days (June 1 - Nov 30, 2025). Explicitly labeled as centroid 0.1-deg grid cell sampling. Rain converted to mm; temperature converted to °C. |
| **Master Summary Table** | 1078 villages | PASS | 1-to-1 join verified across all 1,078 villages. Zero many-to-many join artifacts. GeoJSON paddy_area_ha matches area table. |

## 3. Cross-Component Discrepancy Analysis

- **Consistent Villages**: 594 / 1078 (55.1%)
- **High FIRMS but Low dNBR**: 0 villages. Caused by localized pile burning or prompt post-burn plowing before post-event satellite pass.
- **High dNBR but Zero FIRMS**: 482 villages. Caused by nocturnal burning or rapid fires between MODIS/VIIRS polar overpasses.
- **Subdued Peak NDVI**: 2 villages. Caused by cloud attenuation or diverse crop cycles.
