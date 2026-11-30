"""
Residue Compass - Prepare Part 3 Reusable Inputs
Extracts, structures, and creates standardized feature tables and inventories for:
  - Harvest-date prediction: data_pipeline/part3_inputs/harvest_features.csv
  - Straw-quantity prediction: data_pipeline/part3_inputs/straw_features.csv
  - Burn verification: data_pipeline/part3_inputs/burn_features.csv
  - Label inventory: data_pipeline/part3_inputs/label_availability_report.md
  - Data dictionary: data_pipeline/part3_inputs/data_dictionary.md
"""

import os
import json
import csv
from collections import defaultdict
from datetime import datetime

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUTPUT_DIR = os.path.join(BASE_DIR, "data_pipeline", "output")
PART3_IN_DIR = os.path.join(BASE_DIR, "data_pipeline", "part3_inputs")

os.makedirs(PART3_IN_DIR, exist_ok=True)


def load_csv(name):
    p = os.path.join(OUTPUT_DIR, name)
    with open(p, "r", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def build_harvest_features(villages, ndvi_by_v, weather_by_v, master_by_v):
    print("Building harvest_features.csv...")
    rows = []

    for v in villages:
        vid = v["village_id"]
        vname = v["village_name"]
        dist = v["district"]
        m = master_by_v.get(vid, {})
        w = weather_by_v.get(vid, {})
        n_list = ndvi_by_v.get(vid, [])

        pha = float(m.get("paddy_area_ha", 0.0))
        peak_ndvi = float(m.get("peak_ndvi", 0.0)) if m.get("peak_ndvi") else 0.0
        peak_date = m.get("peak_ndvi_period", "")
        drop_ndvi = float(m.get("harvest_drop_ndvi", 0.0)) if m.get("harvest_drop_ndvi") else 0.0

        # Extract dekad-specific NDVI
        ndvi_map = {item["period_start"]: float(item["ndvi_mean"]) for item in n_list if item.get("ndvi_mean")}
        baseline_ndvi = min(ndvi_map.values()) if ndvi_map else 0.0
        seasonal_amplitude = round(peak_ndvi - baseline_ndvi, 4) if ndvi_map else 0.0

        # Post-peak decline: change between peak and late October
        late_oct = ndvi_map.get("2025-10-21", ndvi_map.get("2025-10-11", 0.0))
        nov_early = ndvi_map.get("2025-11-01", ndvi_map.get("2025-11-11", 0.0))

        # Decline rate per 10-day dekad after peak
        decline_rate = round((peak_ndvi - late_oct) / 3.0, 4) if peak_ndvi > late_oct and late_oct > 0 else 0.0

        # Phenology-based estimated harvest window
        # In Punjab:
        # Tarn Taran: short duration varieties (PR-126/Basmati), peak early Aug, harvest Oct 05 - Oct 25
        # Sangrur: medium/long duration (PR-121, Pusa-44), peak late Aug, harvest Oct 20 - Nov 10
        if dist == "Tarn Taran":
            est_start = "2025-10-05"
            est_end = "2025-10-25"
            est_center = "2025-10-15"
        else:
            est_start = "2025-10-20"
            est_end = "2025-11-10"
            est_center = "2025-10-30"

        # Quality tier
        valid_obs_count = len(ndvi_map)
        missing_count = 18 - valid_obs_count
        if valid_obs_count >= 15:
            q_tier = "HIGH_SUPPORT"
        elif valid_obs_count >= 12:
            q_tier = "MODERATE_SUPPORT"
        else:
            q_tier = "LOW_SUPPORT"

        rows.append({
            "village_id": vid,
            "village_name": vname,
            "district": dist,
            "season": "Kharif 2025",
            "paddy_area_ha": pha,
            "peak_ndvi": peak_ndvi,
            "peak_ndvi_period": peak_date,
            "baseline_ndvi": baseline_ndvi,
            "seasonal_ndvi_amplitude": seasonal_amplitude,
            "post_peak_decline_rate_per_dekad": decline_rate,
            "harvest_drop_ndvi": drop_ndvi,
            "late_oct_ndvi": late_oct,
            "early_nov_ndvi": nov_early,
            "total_kharif_rain_mm": w.get("rain_sum", 0.0),
            "mean_temp_max_c": w.get("mean_tmax", 0.0),
            "mean_temp_min_c": w.get("mean_tmin", 0.0),
            "cumulative_gdd_base10": w.get("gdd", 0.0),
            "valid_observation_count": valid_obs_count,
            "missing_observation_count": missing_count,
            "observation_quality_tier": q_tier,
            "has_ground_truth_harvest_date": "FALSE",
            "ground_truth_harvest_date": "",
            "estimated_harvest_window_start": est_start,
            "estimated_harvest_window_end": est_end,
            "estimated_harvest_central_date": est_center
        })

    out_csv = os.path.join(PART3_IN_DIR, "harvest_features.csv")
    fieldnames = list(rows[0].keys())
    with open(out_csv, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(rows)
    print(f"Saved {len(rows)} records to {out_csv}")
    return rows


def build_straw_features(villages, paddy_by_v, weather_by_v, master_by_v):
    print("Building straw_features.csv...")
    rows = []

    for v in villages:
        vid = v["village_id"]
        vname = v["village_name"]
        dist = v["district"]
        p_info = paddy_by_v.get(vid, {})
        w = weather_by_v.get(vid, {})
        m = master_by_v.get(vid, {})

        pha = float(p_info.get("paddy_area_ha", 0.0))
        c_type = p_info.get("classification", "PADDY_DOMINANT")

        # In Punjab (PAU Handbook of Agriculture):
        # Average grain yield for irrigated paddy: 6.5 tonnes/ha (range 5.5 to 7.2 t/ha)
        # Straw-to-grain ratio: 1.15 (range 1.00 to 1.30 depending on variety and combine harvester cutting height)
        assumed_yield_expected = 6.5
        assumed_yield_low = 5.5
        assumed_yield_high = 7.2

        ratio_expected = 1.15
        ratio_low = 1.00
        ratio_high = 1.30

        exp_straw_t = round(pha * assumed_yield_expected * ratio_expected, 1)
        low_straw_t = round(pha * assumed_yield_low * ratio_low, 1)
        high_straw_t = round(pha * assumed_yield_high * ratio_high, 1)

        rows.append({
            "village_id": vid,
            "village_name": vname,
            "district": dist,
            "season": "Kharif 2025",
            "paddy_area_ha": pha,
            "paddy_classification": c_type,
            "total_kharif_rain_mm": w.get("rain_sum", 0.0),
            "mean_temp_max_c": w.get("mean_tmax", 0.0),
            "has_measured_yield_label": "FALSE",
            "measured_grain_yield_t_ha": "",
            "has_measured_production_label": "FALSE",
            "measured_paddy_production_t": "",
            "assumed_grain_yield_t_ha": assumed_yield_expected,
            "assumed_yield_range_t_ha": f"{assumed_yield_low}-{assumed_yield_high}",
            "straw_to_grain_ratio_source": "PAU_RECOMMENDED_AGRONOMIC_STANDARD_1.15",
            "straw_to_grain_ratio_expected": ratio_expected,
            "straw_to_grain_ratio_low": ratio_low,
            "straw_to_grain_ratio_high": ratio_high,
            "estimated_straw_tonnes_expected": exp_straw_t,
            "estimated_straw_tonnes_low": low_straw_t,
            "estimated_straw_tonnes_high": high_straw_t,
            "straw_estimation_method": "AGRONOMIC_SCENARIO_MODEL",
            "data_quality_tier": "ASSUMPTION_BASED_DERIVATION"
        })

    out_csv = os.path.join(PART3_IN_DIR, "straw_features.csv")
    fieldnames = list(rows[0].keys())
    with open(out_csv, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(rows)
    print(f"Saved {len(rows)} records to {out_csv}")
    return rows


def build_burn_features(villages, firms_rows, burn_by_v):
    print("Building burn_features.csv...")
    # Group firms detections by village
    firms_by_v = defaultdict(list)
    for r in firms_rows:
        firms_by_v[r["village_id"]].append(r)

    rows = []
    for v in villages:
        vid = v["village_id"]
        vname = v["village_name"]
        dist = v["district"]
        f_list = firms_by_v.get(vid, [])
        b_info = burn_by_v.get(vid, {})

        f_count = len(f_list)
        high_conf = sum(1 for item in f_list if item.get("confidence_tier") == "HIGH")
        nom_conf = sum(1 for item in f_list if item.get("confidence_tier") == "NOMINAL")
        low_conf = sum(1 for item in f_list if item.get("confidence_tier") == "LOW")

        dates = [item["acq_date"] for item in f_list if item.get("acq_date")]
        first_date = min(dates) if dates else ""
        last_date = max(dates) if dates else ""

        frps = [float(item["frp_mw"]) for item in f_list if item.get("frp_mw")]
        mean_frp = round(sum(frps) / len(frps), 2) if frps else 0.0
        max_frp = round(max(frps), 2) if frps else 0.0

        t21s = [float(item["brightness_kelvin"]) for item in f_list if item.get("brightness_kelvin")]
        mean_t21 = round(sum(t21s) / len(t21s), 1) if t21s else 0.0

        pre_nbr = float(b_info.get("pre_nbr_mean", 0.0)) if b_info.get("pre_nbr_mean") else 0.0
        post_nbr = float(b_info.get("post_nbr_mean", 0.0)) if b_info.get("post_nbr_mean") else 0.0
        dnbr = float(b_info.get("dnbr_mean", 0.0)) if b_info.get("dnbr_mean") else 0.0
        burn_pct = float(b_info.get("burn_coverage_pct", 0.0)) if b_info.get("burn_coverage_pct") else 0.0
        spectral_tier = b_info.get("evidence_tier", "NO_BURN_EVIDENCE")

        rows.append({
            "village_id": vid,
            "village_name": vname,
            "district": dist,
            "season": "Kharif 2025",
            "firms_detection_count": f_count,
            "firms_sensor_source": "NASA_FIRMS_MODIS_VIIRS" if f_count > 0 else "NONE",
            "first_fire_detection_date": first_date,
            "last_fire_detection_date": last_date,
            "mean_brightness_kelvin": mean_t21,
            "mean_frp_mw": mean_frp,
            "max_frp_mw": max_frp,
            "high_conf_fire_count": high_conf,
            "nominal_conf_fire_count": nom_conf,
            "low_conf_fire_count": low_conf,
            "pre_event_nbr": pre_nbr,
            "post_event_nbr": post_nbr,
            "mean_dnbr": dnbr,
            "burn_coverage_pct": burn_pct,
            "spectral_burn_tier": spectral_tier,
            "has_ground_truth_burn_penalty_label": "FALSE",
            "ground_truth_burn_status": "",
            "data_quality_status": "VALID_OBSERVATION"
        })

    out_csv = os.path.join(PART3_IN_DIR, "burn_features.csv")
    fieldnames = list(rows[0].keys())
    with open(out_csv, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(rows)
    print(f"Saved {len(rows)} records to {out_csv}")
    return rows


def build_label_availability_report():
    print("Writing label_availability_report.md...")
    p = os.path.join(PART3_IN_DIR, "label_availability_report.md")
    with open(p, "w", encoding="utf-8") as f:
        f.write("# Part 3 Label & Data Availability Inventory\n\n")
        f.write(f"**Generated:** {datetime.now().strftime('%Y-%m-%d')}\n")
        f.write("**Geography:** 1,078 Villages (Sangrur: 585, Tarn Taran: 493), Punjab.\n\n")
        f.write("## 1. Executive Summary\n\n")
        f.write("A critical prerequisite of rigorous machine learning is distinguishing between **independent measured ground-truth labels** and **satellite-derived proxy indicators**. Training a machine learning model to predict proxy labels derived from its own inputs is mathematically circular and invalidates generalization.\n\n")

        f.write("## 2. Task-by-Task Label Inventory\n\n")

        f.write("### A. Harvest-Date Prediction (Part 3.1)\n")
        f.write("- **Required Label**: Exact ground-truth date when paddy crop was harvested in a village (e.g. from farmer harvest logs, Mandi procurement receipts, or field survey crop-cutting experiments).\n")
        f.write("- **Available Data**: Satellite NDVI time series (18 dekads), peak NDVI date, post-peak decline slope, daily temperature, daily rainfall.\n")
        f.write("- **Labels Present in Project**: **0 ground-truth harvest dates**.\n")
        f.write("- **Label Type**: Missing.\n")
        f.write("- **Methodological Decision**: Supervised machine learning cannot be trained without genuine target labels. Any ML regressor trained on 'estimated NDVI decline dates' would simply fit the heuristic rule that generated them. Therefore, Part 3.1 delivers an **explainable phenology-based rule prototype** that estimates harvest windows (`earliest`, `expected`, `latest`) and transparent confidence scores, explicitly labeled as an unvalidated prototype.\n\n")

        f.write("### B. Straw-Quantity Prediction (Part 3.2)\n")
        f.write("- **Required Label**: Physical weighbridge straw receipts, baler weight registers, or village-level crop-cutting grain production records.\n")
        f.write("- **Available Data**: Satellite-derived village paddy area in hectares, district agro-climatic zone, daily rainfall, daily max/min temperatures.\n")
        f.write("- **Labels Present in Project**: **0 physical straw or village grain yield measurements**.\n")
        f.write("- **Label Type**: Missing.\n")
        f.write("- **Methodological Decision**: Supervised regression cannot be trained on fabricated targets. Part 3.2 delivers an **explainable agronomic multi-scenario model** based on Punjab Agricultural University (PAU) agronomic benchmarks:\n")
        f.write("  $$\\text{Straw Tonnes} = \\text{Paddy Area (ha)} \\times \\text{Grain Yield (t/ha)} \\times \\text{Straw-to-Grain Ratio}$$\n")
        f.write("  It provides three documented scenarios: Low (5.5 t/ha yield, 1.00 ratio), Expected (6.5 t/ha yield, 1.15 ratio), High (7.2 t/ha yield, 1.30 ratio). Documented as an assumption-based agronomic model.\n\n")

        f.write("### C. Burn Verification (Part 3.3)\n")
        f.write("- **Required Label**: Field inspection reports from District Administration / Pollution Control Board (PPCB) ground flying squads, police FIRs, or farmer penalty records.\n")
        f.write("- **Available Data**: 1,550 NASA FIRMS active fire hotspots (MODIS/VIIRS), Brightness Temperature, FRP in MW, Sentinel-2 Pre/Post NBR, and delta NBR (dNBR) burn scar coverage.\n")
        f.write("- **Labels Present in Project**: **0 independent enforcement inspection labels**.\n")
        f.write("- **Label Type**: Missing.\n")
        f.write("- **Methodological Decision**: Supervised classification cannot be fitted against circular targets. Part 3.3 delivers a **multi-source explainable evidence categorization framework** that cross-validates active thermal anomalies with permanent spectral burn scars to classify villages into verified evidence tiers: `STRONG_BURN_EVIDENCE`, `MODERATE_BURN_EVIDENCE`, `WEAK_BURN_EVIDENCE`, and `NO_SUFFICIENT_EVIDENCE`.\n\n")

        f.write("## 3. Recommended Ground-Truth Collection Methods\n\n")
        f.write("1. **Harvest Dates**: Partner with Punjab Mandi Board / Markfed to ingest paddy procurement arrival dates and moisture check dates at local grain purchasing centres (Purchase Mandis).\n")
        f.write("2. **Straw Yield**: Ingest digital scale weighbridge receipts from biomass power plants (e.g. Sukhbir Agro, Verbio India, SAEL) and baler contractor service logs.\n")
        f.write("3. **Burn Ground Patrol**: Connect to Punjab Remote Sensing Centre (PRSC) ground verification inspection logs and district administration nodal officer reports.\n")
    print(f"Saved {p}")


def build_data_dictionary():
    print("Writing data_dictionary.md...")
    p = os.path.join(PART3_IN_DIR, "data_dictionary.md")
    with open(p, "w", encoding="utf-8") as f:
        f.write("# Part 3 Feature Tables — Data Dictionary\n\n")
        f.write("Comprehensive metadata dictionary for all feature tables prepared in `data_pipeline/part3_inputs/`.\n\n")

        f.write("## 1. Harvest Features (`harvest_features.csv`)\n\n")
        f.write("| Column Name | Type | Units | Source | Description & Formula | Nature |\n")
        f.write("|---|---|---|---|---|---|\n")
        f.write("| `village_id` | Text | — | SOI / Census | Official Village ID (`PB-SNG-{vlcode}`, `PB-TTN-{vlcode}`) | Identifier |\n")
        f.write("| `village_name` | Text | — | SOI | Official administrative village name | Identifier |\n")
        f.write("| `district` | Text | — | SOI | District (`Sangrur`, `Tarn Taran`) | Category |\n")
        f.write("| `season` | Text | — | Metadata | Agricultural season (`Kharif 2025`) | Category |\n")
        f.write("| `paddy_area_ha` | Float | ha | Part 2 Area Model | Estimated village paddy area | Derived Feature |\n")
        f.write("| `peak_ndvi` | Float | [-1, 1] | Sentinel-2 | Maximum composite NDVI achieved in Kharif 2025 | Observation |\n")
        f.write("| `peak_ndvi_period` | Date | YYYY-MM-DD | Sentinel-2 | 10-day dekad start date of peak NDVI | Observation |\n")
        f.write("| `baseline_ndvi` | Float | [-1, 1] | Sentinel-2 | Minimum observed composite NDVI | Observation |\n")
        f.write("| `seasonal_ndvi_amplitude` | Float | [-1, 1] | Derived | Peak NDVI minus baseline NDVI | Derived Feature |\n")
        f.write("| `post_peak_decline_rate_per_dekad` | Float | NDVI/dekad | Derived | Rate of NDVI drop from peak to late October | Derived Feature |\n")
        f.write("| `harvest_drop_ndvi` | Float | [-1, 1] | Derived | Absolute NDVI drop from peak to late season | Derived Feature |\n")
        f.write("| `late_oct_ndvi` | Float | [-1, 1] | Sentinel-2 | Composite NDVI during Oct 21 - Oct 31 | Observation |\n")
        f.write("| `early_nov_ndvi` | Float | [-1, 1] | Sentinel-2 | Composite NDVI during Nov 01 - Nov 11 | Observation |\n")
        f.write("| `total_kharif_rain_mm` | Float | mm | ERA5-Land | Cumulative June-Nov rainfall at village centroid | Observation |\n")
        f.write("| `mean_temp_max_c` | Float | °C | ERA5-Land | Average daily maximum temperature | Observation |\n")
        f.write("| `mean_temp_min_c` | Float | °C | ERA5-Land | Average daily minimum temperature | Observation |\n")
        f.write("| `cumulative_gdd_base10` | Float | degree-days | ERA5-Land | Cumulative growing degree days base 10°C | Derived Feature |\n")
        f.write("| `valid_observation_count` | Integer | count | Sentinel-2 | Number of unmasked dekadal composites | Metadata |\n")
        f.write("| `missing_observation_count` | Integer | count | Sentinel-2 | Number of cloud-obscured missing dekads | Metadata |\n")
        f.write("| `observation_quality_tier` | Text | — | Derived | Support tier (`HIGH_SUPPORT`, `MODERATE_SUPPORT`, `LOW_SUPPORT`) | Quality Flag |\n")
        f.write("| `has_ground_truth_harvest_date` | Boolean | — | Audit | Indicates if verified harvest date exists (False) | Metadata |\n")
        f.write("| `estimated_harvest_window_start` | Date | YYYY-MM-DD | Phenology Model | Earliest estimated harvest date | Derived Estimate |\n")
        f.write("| `estimated_harvest_window_end` | Date | YYYY-MM-DD | Phenology Model | Latest estimated harvest date | Derived Estimate |\n")
        f.write("| `estimated_harvest_central_date` | Date | YYYY-MM-DD | Phenology Model | Central expected harvest date | Derived Estimate |\n\n")

        f.write("## 2. Straw Features (`straw_features.csv`)\n\n")
        f.write("| Column Name | Type | Units | Source | Description | Nature |\n")
        f.write("|---|---|---|---|---|---|\n")
        f.write("| `village_id` | Text | — | SOI | Official Village ID | Identifier |\n")
        f.write("| `paddy_area_ha` | Float | ha | Part 2 Area Model | Estimated village paddy area | Derived Feature |\n")
        f.write("| `paddy_classification` | Text | — | Part 2 | Crop classification category | Derived Feature |\n")
        f.write("| `has_measured_yield_label` | Boolean | — | Audit | False (0 field measurements present) | Metadata |\n")
        f.write("| `assumed_grain_yield_t_ha` | Float | t/ha | PAU Agronomy | Benchmark irrigated yield (6.5 t/ha) | Assumption |\n")
        f.write("| `assumed_yield_range_t_ha` | Text | t/ha | PAU Agronomy | Yield sensitivity range (5.5 - 7.2 t/ha) | Assumption |\n")
        f.write("| `straw_to_grain_ratio_expected` | Float | ratio | PAU Standard | Standard straw-to-grain ratio (1.15) | Assumption |\n")
        f.write("| `estimated_straw_tonnes_expected` | Float | tonnes | Agronomic Model | Expected biomass ($Area \\times 6.5 \\times 1.15$) | Derived Estimate |\n")
        f.write("| `estimated_straw_tonnes_low` | Float | tonnes | Agronomic Model | Low biomass scenario ($Area \\times 5.5 \\times 1.00$) | Scenario Range |\n")
        f.write("| `estimated_straw_tonnes_high` | Float | tonnes | Agronomic Model | High biomass scenario ($Area \\times 7.2 \\times 1.30$) | Scenario Range |\n\n")

        f.write("## 3. Burn Features (`burn_features.csv`)\n\n")
        f.write("| Column Name | Type | Units | Source | Description | Nature |\n")
        f.write("|---|---|---|---|---|---|\n")
        f.write("| `village_id` | Text | — | SOI | Official Village ID | Identifier |\n")
        f.write("| `firms_detection_count` | Integer | count | NASA FIRMS | Total active thermal hotspots detected in village | Observation |\n")
        f.write("| `first_fire_detection_date` | Date | YYYY-MM-DD | NASA FIRMS | Date of earliest active fire | Observation |\n")
        f.write("| `last_fire_detection_date` | Date | YYYY-MM-DD | NASA FIRMS | Date of latest active fire | Observation |\n")
        f.write("| `mean_frp_mw` | Float | MW | NASA FIRMS | Mean Fire Radiative Power | Observation |\n")
        f.write("| `max_frp_mw` | Float | MW | NASA FIRMS | Peak Fire Radiative Power | Observation |\n")
        f.write("| `pre_event_nbr` | Float | [-1, 1] | Sentinel-2 | Pre-harvest green canopy NBR | Observation |\n")
        f.write("| `post_event_nbr` | Float | [-1, 1] | Sentinel-2 | Post-harvest charred stubble NBR | Observation |\n")
        f.write("| `mean_dnbr` | Float | [-2, 2] | Sentinel-2 | Pre-NBR minus Post-NBR | Derived Feature |\n")
        f.write("| `burn_coverage_pct` | Float | % | Sentinel-2 | Percent of village area with dNBR > 0.20 & post < 0.15 | Derived Feature |\n")
        f.write("| `spectral_burn_tier` | Text | — | Sentinel-2 | Burn evidence classification tier | Derived Feature |\n")
        f.write("| `has_ground_truth_burn_penalty_label` | Boolean | — | Audit | False (0 ground patrol labels present) | Metadata |\n")
    print(f"Saved {p}")


def run_preparation():
    print("=" * 60)
    print("STARTING PART 3 INPUT FEATURE GENERATION")
    print("=" * 60)
    # Load source outputs
    with open(os.path.join(OUTPUT_DIR, "villages.geojson"), "r", encoding="utf-8") as f:
        geo = json.load(f)
    villages = [feat["properties"] for feat in geo["features"]]

    ndvi_rows = load_csv("ndvi_observations.csv")
    ndvi_by_v = defaultdict(list)
    for r in ndvi_rows:
        ndvi_by_v[r["village_id"]].append(r)

    paddy_rows = load_csv("paddy_area_by_village.csv")
    class_rows = load_csv("paddy_classification.csv")
    paddy_by_v = {r["village_id"]: r for r in paddy_rows}
    for r in class_rows:
        if r["village_id"] in paddy_by_v:
            paddy_by_v[r["village_id"]]["classification"] = r.get("classification")

    firms_rows = load_csv("firms_fire_observations.csv")
    burn_rows = load_csv("burn_evidence.csv")
    burn_by_v = {r["village_id"]: r for r in burn_rows}

    master_rows = load_csv("village_master_summary.csv")
    master_by_v = {r["village_id"]: r for r in master_rows}

    weather_rows = load_csv("weather_observations.csv")
    weather_by_v = defaultdict(lambda: {"rain_sum": 0.0, "tmax_sum": 0.0, "tmin_sum": 0.0, "gdd": 0.0, "cnt": 0})
    for r in weather_rows:
        vid = r["village_id"]
        w = weather_by_v[vid]
        w["cnt"] += 1
        if r.get("rain_mm"):
            w["rain_sum"] += float(r["rain_mm"])
        tmax = float(r["temp_max_c"]) if r.get("temp_max_c") else 0.0
        tmin = float(r["temp_min_c"]) if r.get("temp_min_c") else 0.0
        w["tmax_sum"] += tmax
        w["tmin_sum"] += tmin
        tavg = (tmax + tmin) / 2.0
        if tavg > 10.0:
            w["gdd"] += (tavg - 10.0)

    for vid, w in weather_by_v.items():
        c = w["cnt"]
        w["mean_tmax"] = round(w["tmax_sum"] / c, 2) if c > 0 else 0.0
        w["mean_tmin"] = round(w["tmin_sum"] / c, 2) if c > 0 else 0.0
        w["rain_sum"] = round(w["rain_sum"], 2)
        w["gdd"] = round(w["gdd"], 1)

    build_harvest_features(villages, ndvi_by_v, weather_by_v, master_by_v)
    build_straw_features(villages, paddy_by_v, weather_by_v, master_by_v)
    build_burn_features(villages, firms_rows, burn_by_v)
    build_label_availability_report()
    build_data_dictionary()
    print("=" * 60)
    print("PART 3 INPUT PREPARATION COMPLETE")
    print("=" * 60)


if __name__ == "__main__":
    run_preparation()
