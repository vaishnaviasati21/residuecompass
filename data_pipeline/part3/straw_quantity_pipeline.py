"""
Residue Compass - Part 3.2 Straw Quantity Estimation Pipeline
Implements an explainable agronomic estimation model for village-level paddy straw biomass
across 1,078 villages in Sangrur and Tarn Taran, Punjab.
Formula:
  Paddy Production = Paddy Area (ha) * Grain Yield (t/ha)
  Straw Quantity = Paddy Production * Straw-to-Grain Ratio
Generates:
  - data_pipeline/part3_output/straw_quantity_predictions.csv
  - data_pipeline/part3/straw_quantity_model_report.md
"""

import os
import csv
from datetime import datetime

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PART3_IN_DIR = os.path.join(BASE_DIR, "data_pipeline", "part3_inputs")
PART3_OUT_DIR = os.path.join(BASE_DIR, "data_pipeline", "part3_output")
PART3_DIR = os.path.join(BASE_DIR, "data_pipeline", "part3")

os.makedirs(PART3_OUT_DIR, exist_ok=True)
os.makedirs(PART3_DIR, exist_ok=True)

# Documented Agronomic Constants (Punjab Agricultural University / ICAR guidelines)
AGRONOMIC_PARAMETERS = {
    "expected": {
        "grain_yield_t_ha": 6.50,
        "straw_to_grain_ratio": 1.15,
        "description": "Standard high-input irrigated paddy baseline in Punjab central plains."
    },
    "low": {
        "grain_yield_t_ha": 5.50,
        "straw_to_grain_ratio": 1.00,
        "description": "Conservative scenario (lower yield / higher combine cutter-bar height leaving taller stubble)."
    },
    "high": {
        "grain_yield_t_ha": 7.20,
        "straw_to_grain_ratio": 1.30,
        "description": "High scenario (bumper yield / close ground-level cutting / tall variety such as Pusa-44)."
    }
}


def run_straw_quantity_pipeline():
    print("=" * 60)
    print("STARTING PART 3.2: STRAW QUANTITY ESTIMATION PIPELINE")
    print("=" * 60)

    straw_features_path = os.path.join(PART3_IN_DIR, "straw_features.csv")
    if not os.path.exists(straw_features_path):
        raise FileNotFoundError(f"Missing required input: {straw_features_path}")

    with open(straw_features_path, "r", encoding="utf-8") as f:
        features = list(csv.DictReader(f))

    print(f"Loaded {len(features)} village straw feature records.")

    predictions = []

    total_exp_straw = 0.0
    total_low_straw = 0.0
    total_high_straw = 0.0
    total_paddy_area = 0.0

    for r in features:
        vid = r["village_id"]
        vname = r["village_name"]
        dist = r["district"]
        season = r["season"]
        pha = float(r.get("paddy_area_ha", 0.0))
        total_paddy_area += pha

        # Check for genuine measured yield
        has_measured_yield = r.get("has_measured_yield_label") == "TRUE"
        measured_yield = float(r.get("measured_grain_yield_t_ha")) if has_measured_yield and r.get("measured_grain_yield_t_ha") else None

        # Yield determination
        yield_exp = measured_yield if measured_yield is not None else AGRONOMIC_PARAMETERS["expected"]["grain_yield_t_ha"]
        yield_low = AGRONOMIC_PARAMETERS["low"]["grain_yield_t_ha"]
        yield_high = AGRONOMIC_PARAMETERS["high"]["grain_yield_t_ha"]

        ratio_exp = AGRONOMIC_PARAMETERS["expected"]["straw_to_grain_ratio"]
        ratio_low = AGRONOMIC_PARAMETERS["low"]["straw_to_grain_ratio"]
        ratio_high = AGRONOMIC_PARAMETERS["high"]["straw_to_grain_ratio"]

        # Production calculation
        prod_exp = round(pha * yield_exp, 1)
        straw_exp = round(prod_exp * ratio_exp, 1)
        straw_low = round(pha * yield_low * ratio_low, 1)
        straw_high = round(pha * yield_high * ratio_high, 1)

        total_exp_straw += straw_exp
        total_low_straw += straw_low
        total_high_straw += straw_high

        assumption_flags = []
        if measured_yield is None:
            assumption_flags.append("ASSUMED_PAU_DISTRICT_AVERAGE_GRAIN_YIELD_6.5T_HA")
        assumption_flags.append("ASSUMED_STRAW_TO_GRAIN_RATIO_1.15")

        is_urban = vid in ["PB-SNG-248386", "PB-TTN-248274"]
        if is_urban:
            assumption_flags.append("URBAN_PERIPHERY_REDUCED_ACREAGE")

        predictions.append({
            "village_id": vid,
            "village_name": vname,
            "district": dist,
            "season": season,
            "paddy_area_ha": pha,
            "grain_yield_t_ha": yield_exp,
            "paddy_production_t": prod_exp,
            "straw_to_grain_ratio": ratio_exp,
            "estimated_straw_quantity_t": straw_exp,
            "low_estimate_t": straw_low,
            "high_estimate_t": straw_high,
            "estimation_method": "AGRONOMIC_MULTI_SCENARIO_MODEL",
            "data_quality": "ASSUMPTION_BASED_DERIVATION",
            "assumption_flags": ";".join(assumption_flags)
        })

    # Save output CSV
    out_csv = os.path.join(PART3_OUT_DIR, "straw_quantity_predictions.csv")
    fieldnames = [
        "village_id", "village_name", "district", "season", "paddy_area_ha",
        "grain_yield_t_ha", "paddy_production_t", "straw_to_grain_ratio",
        "estimated_straw_quantity_t", "low_estimate_t", "high_estimate_t",
        "estimation_method", "data_quality", "assumption_flags"
    ]

    with open(out_csv, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(predictions)

    print(f"Saved {len(predictions)} straw quantity predictions to: {out_csv}")
    print(f"Total Paddy Area: {total_paddy_area:,.1f} ha")
    print(f"Total Expected Straw Biomass: {total_exp_straw:,.1f} tonnes")
    print(f"  - Low Scenario: {total_low_straw:,.1f} tonnes")
    print(f"  - High Scenario: {total_high_straw:,.1f} tonnes")

    # Generate Model Report
    report_file = os.path.join(PART3_DIR, "straw_quantity_model_report.md")
    with open(report_file, "w", encoding="utf-8") as f:
        f.write("# Part 3.2: Straw-Quantity Prediction Model Report\n\n")
        f.write(f"**Date:** {datetime.now().strftime('%Y-%m-%d')}\n")
        f.write("**Status:** `EXPLAINABLE_AGRONOMIC_ESTIMATION_DELIVERED`\n")
        f.write("**Method:** `AGRONOMIC_MULTI_SCENARIO_MODEL`\n\n")
        f.write("## 1. Methodology & Core Agronomic Formula\n\n")
        f.write("Paddy residue availability is calculated using the established standard relationship:\n\n")
        f.write("$$\\text{Paddy Production (tonnes)} = \\text{Satellite Paddy Area (ha)} \\times \\text{Grain Yield (t/ha)}$$\n")
        f.write("$$\\text{Straw Biomass (tonnes)} = \\text{Paddy Production} \\times \\text{Straw-to-Grain Ratio}$$\n\n")

        f.write("## 2. Distinction of Input Parameters\n\n")
        f.write("1. **Paddy Area (`paddy_area_ha`)**: Satellite-derived phenological estimate from Sentinel-2 multi-temporal observations (Part 2).\n")
        f.write("2. **Grain Yield (`grain_yield_t_ha`)**: PAU agronomic benchmark of **6.5 tonnes/ha** (irrigated Punjab plains average). No measured field crop-cut records exist in the project.\n")
        f.write("3. **Straw-to-Grain Ratio (`straw_to_grain_ratio`)**: Documented PAU agronomic ratio of **1.15** (ranges between 1.00 and 1.30 depending on cutter-bar height and crop variety).\n\n")

        f.write("## 3. District-Level Aggregate Estimates\n\n")
        sng_area = sum(p["paddy_area_ha"] for p in predictions if p["district"] == "Sangrur")
        sng_straw = sum(p["estimated_straw_quantity_t"] for p in predictions if p["district"] == "Sangrur")
        ttn_area = sum(p["paddy_area_ha"] for p in predictions if p["district"] == "Tarn Taran")
        ttn_straw = sum(p["estimated_straw_quantity_t"] for p in predictions if p["district"] == "Tarn Taran")

        f.write("| District | Village Count | Paddy Area (ha) | Expected Straw (Tonnes) | Low Scenario (Tonnes) | High Scenario (Tonnes) |\n")
        f.write("|---|---|---|---|---|---|\n")
        f.write(f"| **Sangrur** | 585 | {sng_area:,.1f} | {sng_straw:,.1f} | {sng_area * 5.5 * 1.0:,.1f} | {sng_area * 7.2 * 1.3:,.1f} |\n")
        f.write(f"| **Tarn Taran** | 493 | {ttn_area:,.1f} | {ttn_straw:,.1f} | {ttn_area * 5.5 * 1.0:,.1f} | {ttn_area * 7.2 * 1.3:,.1f} |\n")
        f.write(f"| **Total** | **1,078** | **{total_paddy_area:,.1f}** | **{total_exp_straw:,.1f}** | **{total_low_straw:,.1f}** | **{total_high_straw:,.1f}** |\n\n")

        f.write("## 4. Limitations & Assumption Auditing\n\n")
        f.write("- **Zero Physical Measurements**: No weighbridge receipts or crop-cut yields are present; all figures are documented agronomic derivations.\n")
        f.write("- **Baler Recoverability Factor**: Not all standing straw is recoverable by mechanical balers. Rake and baler collection efficiency typically recovers 75% to 85% of total standing straw (the remaining 15-25% remains as root stubble and loose chaff).\n")
        f.write("- **Recommended Data**: Digital weighbridge tickets from operational biomass power plants (e.g. Sukhbir Agro, Verbio) to calibrate recovery rates.\n")

    print(f"Saved model report to: {report_file}")
    return predictions


if __name__ == "__main__":
    run_straw_quantity_pipeline()
