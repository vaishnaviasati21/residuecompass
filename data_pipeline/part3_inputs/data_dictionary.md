# Part 3 Feature Tables — Data Dictionary

Comprehensive metadata dictionary for all feature tables prepared in `data_pipeline/part3_inputs/`.

## 1. Harvest Features (`harvest_features.csv`)

| Column Name | Type | Units | Source | Description & Formula | Nature |
|---|---|---|---|---|---|
| `village_id` | Text | — | SOI / Census | Official Village ID (`PB-SNG-{vlcode}`, `PB-TTN-{vlcode}`) | Identifier |
| `village_name` | Text | — | SOI | Official administrative village name | Identifier |
| `district` | Text | — | SOI | District (`Sangrur`, `Tarn Taran`) | Category |
| `season` | Text | — | Metadata | Agricultural season (`Kharif 2025`) | Category |
| `paddy_area_ha` | Float | ha | Part 2 Area Model | Estimated village paddy area | Derived Feature |
| `peak_ndvi` | Float | [-1, 1] | Sentinel-2 | Maximum composite NDVI achieved in Kharif 2025 | Observation |
| `peak_ndvi_period` | Date | YYYY-MM-DD | Sentinel-2 | 10-day dekad start date of peak NDVI | Observation |
| `baseline_ndvi` | Float | [-1, 1] | Sentinel-2 | Minimum observed composite NDVI | Observation |
| `seasonal_ndvi_amplitude` | Float | [-1, 1] | Derived | Peak NDVI minus baseline NDVI | Derived Feature |
| `post_peak_decline_rate_per_dekad` | Float | NDVI/dekad | Derived | Rate of NDVI drop from peak to late October | Derived Feature |
| `harvest_drop_ndvi` | Float | [-1, 1] | Derived | Absolute NDVI drop from peak to late season | Derived Feature |
| `late_oct_ndvi` | Float | [-1, 1] | Sentinel-2 | Composite NDVI during Oct 21 - Oct 31 | Observation |
| `early_nov_ndvi` | Float | [-1, 1] | Sentinel-2 | Composite NDVI during Nov 01 - Nov 11 | Observation |
| `total_kharif_rain_mm` | Float | mm | ERA5-Land | Cumulative June-Nov rainfall at village centroid | Observation |
| `mean_temp_max_c` | Float | °C | ERA5-Land | Average daily maximum temperature | Observation |
| `mean_temp_min_c` | Float | °C | ERA5-Land | Average daily minimum temperature | Observation |
| `cumulative_gdd_base10` | Float | degree-days | ERA5-Land | Cumulative growing degree days base 10°C | Derived Feature |
| `valid_observation_count` | Integer | count | Sentinel-2 | Number of unmasked dekadal composites | Metadata |
| `missing_observation_count` | Integer | count | Sentinel-2 | Number of cloud-obscured missing dekads | Metadata |
| `observation_quality_tier` | Text | — | Derived | Support tier (`HIGH_SUPPORT`, `MODERATE_SUPPORT`, `LOW_SUPPORT`) | Quality Flag |
| `has_ground_truth_harvest_date` | Boolean | — | Audit | Indicates if verified harvest date exists (False) | Metadata |
| `estimated_harvest_window_start` | Date | YYYY-MM-DD | Phenology Model | Earliest estimated harvest date | Derived Estimate |
| `estimated_harvest_window_end` | Date | YYYY-MM-DD | Phenology Model | Latest estimated harvest date | Derived Estimate |
| `estimated_harvest_central_date` | Date | YYYY-MM-DD | Phenology Model | Central expected harvest date | Derived Estimate |

## 2. Straw Features (`straw_features.csv`)

| Column Name | Type | Units | Source | Description | Nature |
|---|---|---|---|---|---|
| `village_id` | Text | — | SOI | Official Village ID | Identifier |
| `paddy_area_ha` | Float | ha | Part 2 Area Model | Estimated village paddy area | Derived Feature |
| `paddy_classification` | Text | — | Part 2 | Crop classification category | Derived Feature |
| `has_measured_yield_label` | Boolean | — | Audit | False (0 field measurements present) | Metadata |
| `assumed_grain_yield_t_ha` | Float | t/ha | PAU Agronomy | Benchmark irrigated yield (6.5 t/ha) | Assumption |
| `assumed_yield_range_t_ha` | Text | t/ha | PAU Agronomy | Yield sensitivity range (5.5 - 7.2 t/ha) | Assumption |
| `straw_to_grain_ratio_expected` | Float | ratio | PAU Standard | Standard straw-to-grain ratio (1.15) | Assumption |
| `estimated_straw_tonnes_expected` | Float | tonnes | Agronomic Model | Expected biomass ($Area \times 6.5 \times 1.15$) | Derived Estimate |
| `estimated_straw_tonnes_low` | Float | tonnes | Agronomic Model | Low biomass scenario ($Area \times 5.5 \times 1.00$) | Scenario Range |
| `estimated_straw_tonnes_high` | Float | tonnes | Agronomic Model | High biomass scenario ($Area \times 7.2 \times 1.30$) | Scenario Range |

## 3. Burn Features (`burn_features.csv`)

| Column Name | Type | Units | Source | Description | Nature |
|---|---|---|---|---|---|
| `village_id` | Text | — | SOI | Official Village ID | Identifier |
| `firms_detection_count` | Integer | count | NASA FIRMS | Total active thermal hotspots detected in village | Observation |
| `first_fire_detection_date` | Date | YYYY-MM-DD | NASA FIRMS | Date of earliest active fire | Observation |
| `last_fire_detection_date` | Date | YYYY-MM-DD | NASA FIRMS | Date of latest active fire | Observation |
| `mean_frp_mw` | Float | MW | NASA FIRMS | Mean Fire Radiative Power | Observation |
| `max_frp_mw` | Float | MW | NASA FIRMS | Peak Fire Radiative Power | Observation |
| `pre_event_nbr` | Float | [-1, 1] | Sentinel-2 | Pre-harvest green canopy NBR | Observation |
| `post_event_nbr` | Float | [-1, 1] | Sentinel-2 | Post-harvest charred stubble NBR | Observation |
| `mean_dnbr` | Float | [-2, 2] | Sentinel-2 | Pre-NBR minus Post-NBR | Derived Feature |
| `burn_coverage_pct` | Float | % | Sentinel-2 | Percent of village area with dNBR > 0.20 & post < 0.15 | Derived Feature |
| `spectral_burn_tier` | Text | — | Sentinel-2 | Burn evidence classification tier | Derived Feature |
| `has_ground_truth_burn_penalty_label` | Boolean | — | Audit | False (0 ground patrol labels present) | Metadata |
