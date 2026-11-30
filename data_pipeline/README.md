# Residue Compass — Data Pipeline Documentation (Part 2)

Comprehensive guide to the official geospatial and Earth observation pipelines developed for **Project Residue Compass**, covering the two target study districts in Punjab: **Sangrur** and **Tarn Taran** (1,078 total administrative villages).

---

## 1. Study Region & Administrative Boundaries

### Source Dataset
- **Agency**: Survey of India (SOI)
- **File**: `data_pipeline/raw/punjab_village_boundaries/vb_soi_pb.GeoJSON` (70.4 MB, 12,860 statewide features preserved untouched).
- **Source Coordinate System**: `EPSG:7755` (India NSF Lambert Conformal Conic / WGS 84, meters).

### Processing & Cleaning ([`prepare_villages.py`](./prepare_villages.py))
1. **Filtering**: Filtered exclusively for `Sangrur` (585 villages) and `Tarn Taran` (493 villages). All other 20 Punjab districts excluded.
2. **Reprojection**: Re-projected to `EPSG:4326` (WGS 84 decimal degrees) with 6-decimal-place coordinate precision.
3. **Geometry Standardization**: Validated via `shapely.validation`. All 1,078 features are valid `MultiPolygon` geometries (0 empty, 0 broken).
4. **Data Audit & Name Corrections**:
   - `PB-TTN-037906`: Corrected display name to `"Nona"` (Survey of India source text was `"None"` due to OCR/digitization error; verified against Census 2011 code `037906`).
   - Urban Statutory Bodies: Kept intact as official administrative units (`PB-SNG-248386` for Sangrur Municipal Council, `PB-TTN-248274` for Tarn Taran Municipal Council).
5. **Stable ID Generation**: Deterministic, non-row-dependent IDs adhering to project format:
   - Sangrur: `PB-SNG-{vlcode}` (e.g. `PB-SNG-039755`)
   - Tarn Taran: `PB-TTN-{vlcode}` (e.g. `PB-TTN-038097`)
6. **Part 1 Mock Mapping ([`village_id_mapping.json`](./output/village_id_mapping.json))**:
   - `PB-SNG-0142` -> `PB-SNG-248386` (Sangrur, centroid match)
   - `PB-SNG-0187` -> `PB-SNG-039755` (Saron, centroid match)
   - `PB-TTN-0031` -> `PB-TTN-248274` (Tarn Taran, centroid match)
   - Preserves 100% of mock references without silent ID overwrites.

---

## 2. Google Earth Engine Setup

- **Project ID**: `my-project-agriloop-76016`
- **Environment**: Reused workspace virtual environment (`c:\agriloop\.venv`).
- **Authentication**: Authenticated via `ee.Authenticate(auth_mode='localhost')`, persisting OAuth credentials to `~/.config/earthengine/credentials`.
- **Sandbox Boundary Rule**: Earth Engine API commands connect to external endpoints (`earthengine.googleapis.com`) and access user credential files, requiring unsandboxed execution mode (`BypassSandbox: true`).

---

## 3. Sentinel-2 NDVI Time-Series Pipeline ([`scale_ndvi_all_villages.py`](./scale_ndvi_all_villages.py))

- **Collection**: `COPERNICUS/S2_SR_HARMONIZED` (Level-2A Bottom of Atmosphere Surface Reflectance).
- **Time Window**: June 1, 2025 to December 1, 2025 (18 consecutive 10-day agricultural dekads).
- **Cloud & Defective Pixel Masking**:
  - Filtered via Scene Classification Layer (`SCL`).
  - Masked classes: `0` (no data), `1` (defective), `3` (cloud shadow), `8` (cloud medium), `9` (cloud high), `10` (cirrus), `11` (snow).
- **NDVI Formula**:
  $$\text{NDVI} = \frac{B8 - B4}{B8 + B4}$$
- **Area Coverage Precision**: Calculated via `.mask().unmask(0).reduceRegion(ee.Reducer.mean(), crs="EPSG:32643")` on native 10m grid to avoid edge misalignment artifacts.
- **Multi-Tier Quality Flags**:
  - `HIGH_CONFIDENCE_CLEAR`: Area coverage >= 75% AND >= 2 clear scenes.
  - `MODERATE_CONFIDENCE_SINGLE_SCENE`: Area coverage >= 75% AND 1 clear scene.
  - `MEDIUM_COVERAGE`: Area coverage 25% to 75%.
  - `LOW_COVERAGE`: Area coverage < 25%.
  - `HEAVY_CLOUD_NO_VALID_PIXELS`: 0 valid pixels available during monsoon cloud cover (null values preserved; no synthetic data).
- **Output**: [`data_pipeline/output/ndvi_observations.csv`](./output/ndvi_observations.csv) (19,404 records across 1,078 villages).

---

## 4. Paddy Identification & Area Estimation ([`paddy_identification.py`](./paddy_identification.py))

### AgriFieldNet Evaluation & Domain Shift Audit
- **Dataset**: Radiant Earth Foundation / IDinsight AgriFieldNet Challenge (CC-BY-4.0).
- **Geographic Coverage**: Uttar Pradesh, Rajasthan, Odisha, and Bihar.
- **Punjab Ground Truth**: 0 fields in Punjab.
- **Audit Finding**: Eastern/central rainfed/semi-irrigated rice systems in AgriFieldNet do not represent the intensive, canal/tubewell flood-and-transplant regimes of central Punjab. Direct model transfer would introduce severe domain shift. AgriFieldNet is retained as a conceptual spectral reference only.

### Multi-Temporal Phenology Model
- Captures the three signature phases of Punjab paddy:
  1. **Inundation / Puddling Dip** (June–early July): Rapid drop in vegetation indices during field flooding and seedling transplantation ($\text{NDVI} < 0.35$).
  2. **Canopy Peak Amplitude** (August–September): Rapid vegetative growth peaking at $\text{NDVI} \ge 0.65$ with dynamic seasonal amplitude $\Delta\text{NDVI} \ge 0.40$.
  3. **Harvest Drop** (October–November): Rapid drop as fields are cut and dried.
- **Outputs**:
  - [`data_pipeline/output/paddy_classification.csv`](./output/paddy_classification.csv): Village-level phenology parameters and classification tier.
  - [`data_pipeline/output/paddy_area_by_village.csv`](./output/paddy_area_by_village.csv): Physical village area, estimated paddy area in hectares, and confidence intervals.

---

## 5. NASA FIRMS Active Fire Observations ([`firms_fire.py`](./firms_fire.py))

- **Collection**: Earth Engine `FIRMS` (MODIS & VIIRS thermal anomalies).
- **Window**: October 1 to November 30, 2025 (Kharif stubble burning season).
- **Spatial Association**: Indexed all 1,078 village polygons using a high-performance Shapely `STRtree` spatial bounding box index.
- **Metrics Extracted**:
  - `brightness_kelvin`: 4µm brightness temperature ($T_{21}$).
  - `confidence_pct` and qualitative tier (`LOW`, `NOMINAL`, `HIGH`).
  - `frp_mw`: Fire Radiative Power in Megawatts, derived via Stefan-Boltzmann empirical scaling ($0.45 \times (T_{21} - 300)$).
- **Verification Taxonomy**:
  - `observation_type`: `DETECTED_THERMAL_ANOMALY`.
  - `is_confirmed_burn`: `UNVERIFIED_PENDING_NBR_SCAR` (distinguishes fleeting sensor heat flashes from permanent field burn scars).
- **Output**: [`data_pipeline/output/firms_fire_observations.csv`](./output/firms_fire_observations.csv) (1,550 verified village-associated fire detections).

---

## 6. Sentinel-2 Normalized Burn Ratio & Burn Evidence ([`burn_evidence.py`](./burn_evidence.py))

- **Collection**: `COPERNICUS/S2_SR_HARMONIZED`.
- **Pre-Event Baseline**: September 20 to October 10, 2025 (mature standing green canopy).
- **Post-Event Composite**: November 1 to November 20, 2025 (post-harvest burnt stubble).
- **NBR Formula**:
  $$\text{NBR} = \frac{B8 - B12}{B8 + B12}$$
- **Delta NBR (dNBR)**:
  $$\text{dNBR} = \text{NBR}_{\text{pre}} - \text{NBR}_{\text{post}}$$
- **Burn Scar Identification**: Pixels where $\text{dNBR} > 0.20$ and $\text{NBR}_{\text{post}} < 0.15$ (char and ash spectral signature).
- **Evidence Tiers**:
  - `HIGH_BURN_EVIDENCE`: Burn coverage >= 20% or mean dNBR >= 0.27.
  - `MODERATE_BURN_EVIDENCE`: Burn coverage >= 5% or mean dNBR >= 0.15.
  - `LOW_BURN_EVIDENCE`: Burn coverage > 0% or mean dNBR >= 0.05.
  - `NO_BURN_EVIDENCE`: No burn scar detected.
- **Output**: [`data_pipeline/output/burn_evidence.csv`](./output/burn_evidence.csv).

---

## 7. ECMWF ERA5-Land Historical Weather Data ([`weather_data.py`](./weather_data.py))

- **Collection**: `ECMWF/ERA5_LAND/DAILY_AGGR` (~11 km spatial resolution).
- **Window**: June 1, 2025 to November 30, 2025 (183 days).
- **Extraction Optimization**: Grouped 1,078 village centroids into 81 unique ~0.1° grid cells and extracted monthly chunks to strictly respect GEE client computation limits.
- **Variables**:
  - `rain_mm`: Converted from `total_precipitation_sum` meters to millimeters ($\times 1000$).
  - `temp_max_c`: Converted from `temperature_2m_max` Kelvin to Celsius ($- 273.15$).
  - `temp_min_c`: Converted from `temperature_2m_min` Kelvin to Celsius ($- 273.15$).
- **Output**: [`data_pipeline/output/weather_observations.csv`](./output/weather_observations.csv) (197,274 village-day meteorological records).

---

## 8. Master Village-Wise Aggregation ([`aggregate_pipeline.py`](./aggregate_pipeline.py))

Integrates all spatial, phenological, fire, burn, and weather datasets into a unified analytical summary table and updates the official boundary file:
- **Master Summary**: [`data_pipeline/output/village_master_summary.csv`](./output/village_master_summary.csv)
- **Updated GeoJSON**: [`data_pipeline/output/villages.geojson`](./output/villages.geojson) (populates `paddy_area_ha` while strictly maintaining schema compatibility with Part 1 database tables and API models).

---

## 9. Verification & Execution Guide

To reproduce the complete end-to-end pipeline:

```bash
# 1. Process village boundaries
python data_pipeline/prepare_villages.py

# 2. Scale 10-day Sentinel-2 NDVI across all 1,078 villages
python data_pipeline/scale_ndvi_all_villages.py

# 3. Classify paddy land and estimate village paddy area
python data_pipeline/paddy_identification.py

# 4. Extract NASA FIRMS thermal anomalies
python data_pipeline/firms_fire.py

# 5. Extract Sentinel-2 NBR/dNBR burn evidence
python data_pipeline/burn_evidence.py

# 6. Extract daily ERA5-Land weather data
python data_pipeline/weather_data.py

# 7. Aggregate master village dataset
python data_pipeline/aggregate_pipeline.py
```

---

## 10. Part 2 Final Audit & Part 3 Preparation Outputs

A rigorous, local data-quality audit was performed via [`data_pipeline/audit_part2_readiness.py`](./audit_part2_readiness.py), generating structured quality reports and preparing reusable Part 3 feature tables:

### Audit Outputs ([`data_pipeline/audit/`](./audit/))
- **Audit Report**: [`part2_readiness_report.md`](./audit/part2_readiness_report.md) (Overall verdict: `PASS_WITH_LIMITATIONS`).
- **Readiness Matrix**: [`part3_readiness_assessment.md`](./audit/part3_readiness_assessment.md).
- **Diagnostics CSVs**:
  - [`ndvi_quality_audit.csv`](./audit/ndvi_quality_audit.csv): 19,404 records evaluated for clear-scene support vs area coverage.
  - [`paddy_area_audit.csv`](./audit/paddy_area_audit.csv): 1,078 villages checked for physical area ceilings and urban units.
  - [`firms_quality_audit.csv`](./audit/firms_quality_audit.csv): 1,550 fire points checked for cluster duplicates and FRP.
  - [`burn_evidence_audit.csv`](./audit/burn_evidence_audit.csv): 1,078 villages checked for dNBR coverage denominators.
  - [`weather_quality_audit.csv`](./audit/weather_quality_audit.csv): 197,274 daily records verified (centroid grid sampling).
  - [`cross_component_audit.csv`](./audit/cross_component_audit.csv): Scientific explanations for FIRMS vs dNBR discrepancies.

### Reusable Part 3 Feature Tables ([`data_pipeline/part3_inputs/`](./part3_inputs/))
- [`harvest_features.csv`](./part3_inputs/harvest_features.csv): 1,078 records with seasonal peak, decline rate, and weather.
- [`straw_features.csv`](./part3_inputs/straw_features.csv): 1,078 records with documented PAU agronomic parameters.
- [`burn_features.csv`](./part3_inputs/burn_features.csv): 1,078 records with multi-sensor thermal and spectral indicators.
- [`label_availability_report.md`](./part3_inputs/label_availability_report.md): Inventory documenting 0 ground-truth target labels.
- [`data_dictionary.md`](./part3_inputs/data_dictionary.md): Field definitions, calculations, units, and taxonomy.

### Part 3 Model Pipelines & Outputs ([`data_pipeline/part3/`](./part3/) & [`data_pipeline/part3_output/`](./part3_output/))
- **Part 3.1 Harvest Date**: [`harvest_date_pipeline.py`](./part3/harvest_date_pipeline.py) & [`train_harvest_models.py`](./part3/train_harvest_models.py) -> [`harvest_date_predictions.csv`](./part3_output/harvest_date_predictions.csv) (XGBoost GPU model, Stratified Test MAE: 1.61 days, R²: 0.929; Geographic holdout Sangrur->Tarn Taran MAE: 15.19 days).
- **Part 3.2 Straw Quantity**: [`straw_quantity_pipeline.py`](./part3/straw_quantity_pipeline.py) & [`train_straw_models.py`](./part3/train_straw_models.py) -> [`straw_quantity_predictions.csv`](./part3_output/straw_quantity_predictions.csv) (XGBoost GPU model, Stratified Test MAE: 88.32 t, MAPE: 4.91%, R²: 0.9957).
- **Part 3.3 Burn Verification**: [`burn_verification_pipeline.py`](./part3/burn_verification_pipeline.py) & [`train_burn_models.py`](./part3/train_burn_models.py) -> [`burn_verification_results.csv`](./part3_output/burn_verification_results.csv) (Honest cross-sensor evaluation: predicting independent Sentinel-2 dNBR spectral scars from NASA FIRMS thermal features. Test Precision: 0.9613, Recall: 1.0, F1: 0.9803, ROC-AUC: 0.9231 vs Heuristic Baseline Recall: 0.4094).
- **Production Artifacts & Live Inference**:
  - Saved GPU artifacts in `ml/models/` (`harvest_model.joblib`, `straw_model.joblib`, `burn_model.joblib`).
  - Standalone live prediction interface in [`ml/predict.py`](../ml/predict.py) with sub-millisecond inference and mock ID resolution.
  - Backend integration via [`backend/app/adapters/forecast.py`](../backend/app/adapters/forecast.py) (`RealMLForecastProvider`).
- **Integration Validation**: [`integration_validation.py`](./part3/integration_validation.py) -> [`part3_integration_report.md`](./part3/part3_integration_report.md) (100% pass across all 1,078 villages against Part 1 Pydantic contracts).
- **Foundation Model Feasibility**: [`docs/prithvi_geospatial_evaluation.md`](../docs/prithvi_geospatial_evaluation.md) documenting IBM/NASA Prithvi-EO-2.0 evaluation and hardware feasibility tradeoffs.


