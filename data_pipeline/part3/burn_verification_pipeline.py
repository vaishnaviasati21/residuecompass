"""
Residue Compass - Part 3.3 Explainable Burn Verification Pipeline
Combines NASA FIRMS active fire observations with Sentinel-2 NBR/dNBR spectral evidence
to classify villages into multi-tiered, auditable burn verification categories.
Generates:
  - data_pipeline/part3_output/burn_verification_results.csv
  - data_pipeline/part3/burn_verification_report.md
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


def calculate_evidence_score(firms_cnt, high_conf, nom_conf, max_frp, dnbr, burn_cov):
    """
    Computes an explainable, bounded evidence score [0, 100].
    Explicitly labeled as an evidence score, NOT a calibrated Bayesian probability.
    Weights:
      - Active thermal anomaly presence & intensity: up to 45 points
      - Post-harvest spectral burn scar (dNBR & coverage): up to 55 points
    """
    # Thermal component (0 - 45)
    thermal_score = 0.0
    if firms_cnt > 0:
        thermal_score += min(20.0, firms_cnt * 5.0)
        thermal_score += min(15.0, high_conf * 5.0 + nom_conf * 2.5)
        thermal_score += min(10.0, max_frp * 0.5)

    # Spectral component (0 - 55)
    spectral_score = 0.0
    if dnbr > 0:
        spectral_score += min(25.0, (dnbr / 0.50) * 25.0)
    if burn_cov > 0:
        spectral_score += min(30.0, (burn_cov / 80.0) * 30.0)

    total_score = min(100.0, max(0.0, thermal_score + spectral_score))
    return round(total_score, 1)


def run_burn_verification():
    print("=" * 60)
    print("STARTING PART 3.3: BURN VERIFICATION PIPELINE")
    print("=" * 60)

    burn_features_path = os.path.join(PART3_IN_DIR, "burn_features.csv")
    if not os.path.exists(burn_features_path):
        raise FileNotFoundError(f"Missing required input: {burn_features_path}")

    with open(burn_features_path, "r", encoding="utf-8") as f:
        features = list(csv.DictReader(f))

    print(f"Loaded {len(features)} village burn feature records.")

    results = []
    category_counts = {}

    for r in features:
        vid = r["village_id"]
        vname = r["village_name"]
        dist = r["district"]
        season = r["season"]

        fcnt = int(r.get("firms_detection_count", 0))
        high_conf = int(r.get("high_conf_fire_count", 0))
        nom_conf = int(r.get("nominal_conf_fire_count", 0))
        max_frp = float(r.get("max_frp_mw", 0.0))

        dnbr = float(r.get("mean_dnbr", 0.0))
        burn_cov = float(r.get("burn_coverage_pct", 0.0))
        spec_tier = r.get("spectral_burn_tier", "NO_BURN_EVIDENCE")

        # 1. FIRMS Evidence Level
        if fcnt >= 3 or (fcnt >= 1 and high_conf >= 1 and max_frp >= 15.0):
            firms_level = "HIGH_THERMAL_ACTIVITY"
        elif fcnt >= 1:
            firms_level = "MODERATE_THERMAL_ACTIVITY"
        else:
            firms_level = "NO_THERMAL_DETECTIONS"

        # 2. Spectral Evidence Level
        if burn_cov >= 20.0 or dnbr >= 0.27:
            spectral_level = "HIGH_BURN_SCAR_COVERAGE"
        elif burn_cov >= 5.0 or dnbr >= 0.15:
            spectral_level = "MODERATE_BURN_SCAR_COVERAGE"
        elif burn_cov > 0.0 or dnbr >= 0.05:
            spectral_level = "LOW_BURN_SCAR_COVERAGE"
        else:
            spectral_level = "NO_BURN_SCAR"

        # 3. Combined Explainable Category
        # Cross-evaluating active fire with spectral charring
        if (firms_level == "HIGH_THERMAL_ACTIVITY" and spectral_level in ["HIGH_BURN_SCAR_COVERAGE", "MODERATE_BURN_SCAR_COVERAGE"]) or \
           (spectral_level == "HIGH_BURN_SCAR_COVERAGE" and fcnt >= 1):
            combined_category = "STRONG_BURN_EVIDENCE"
            explanation = "Co-occurrence of verified active satellite thermal anomalies and substantial permanent post-harvest spectral burn scars (high dNBR)."
        elif (firms_level == "MODERATE_THERMAL_ACTIVITY" and spectral_level != "NO_BURN_SCAR") or \
             (spectral_level == "HIGH_BURN_SCAR_COVERAGE" and fcnt == 0):
            combined_category = "MODERATE_BURN_EVIDENCE"
            if fcnt == 0:
                explanation = "Extensive post-harvest spectral burn scar detected without daytime satellite fire hotspots (consistent with night-time burning or gap between overpasses)."
            else:
                explanation = "Moderate thermal hotspot detected alongside observable surface charring."
        elif (firms_level == "HIGH_THERMAL_ACTIVITY" and spectral_level == "NO_BURN_SCAR") or \
             (firms_level == "MODERATE_THERMAL_ACTIVITY" and spectral_level == "NO_BURN_SCAR") or \
             (spectral_level == "LOW_BURN_SCAR_COVERAGE"):
            combined_category = "WEAK_BURN_EVIDENCE"
            explanation = "Thermal detection without persistent field scar (possible localized pile burning or prompt tillage), or marginal dNBR near noise threshold."
        else:
            combined_category = "NO_SUFFICIENT_EVIDENCE"
            explanation = "Zero active thermal anomalies and zero spectral burn scar indicators."

        category_counts[combined_category] = category_counts.get(combined_category, 0) + 1
        evidence_score = calculate_evidence_score(fcnt, high_conf, nom_conf, max_frp, dnbr, burn_cov)

        results.append({
            "village_id": vid,
            "village_name": vname,
            "district": dist,
            "season": season,
            "firms_detection_count": fcnt,
            "firms_evidence_level": firms_level,
            "mean_dnbr": round(dnbr, 4),
            "burn_coverage_pct": round(burn_cov, 2),
            "spectral_evidence_level": spectral_level,
            "combined_evidence_category": combined_category,
            "evidence_score": evidence_score,
            "observation_quality": "DUAL_SENSOR_CONFIRMED" if fcnt > 0 and dnbr > 0.15 else "SINGLE_DIMENSION_EVIDENCE",
            "evidence_explanation": explanation,
            "limitations": "Remote sensing evidence only; not field-verified ground patrol enforcement citation."
        })

    # Save output CSV
    out_csv = os.path.join(PART3_OUT_DIR, "burn_verification_results.csv")
    fieldnames = [
        "village_id", "village_name", "district", "season",
        "firms_detection_count", "firms_evidence_level",
        "mean_dnbr", "burn_coverage_pct", "spectral_evidence_level",
        "combined_evidence_category", "evidence_score",
        "observation_quality", "evidence_explanation", "limitations"
    ]

    with open(out_csv, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(results)

    print(f"Saved {len(results)} burn verification records to: {out_csv}")
    print("Verification Category Distribution:")
    for cat, count in category_counts.items():
        print(f"  - {cat}: {count} villages ({count/len(results)*100:.1f}%)")

    # Generate Model Report
    report_file = os.path.join(PART3_DIR, "burn_verification_report.md")
    with open(report_file, "w", encoding="utf-8") as f:
        f.write("# Part 3.3: Explainable Burn Verification System Report\n\n")
        f.write(f"**Date:** {datetime.now().strftime('%Y-%m-%d')}\n")
        f.write("**Status:** `EXPLAINABLE_EVIDENCE_SYSTEM_DELIVERED`\n")
        f.write("**Method:** `DUAL_SENSOR_SPECTRAL_THERMAL_FRAMEWORK`\n\n")
        f.write("## 1. Objective & Explainable Architecture\n\n")
        f.write("The objective is to verify agricultural stubble burning across 1,078 villages in Sangrur and Tarn Taran for Kharif 2025. Stubble burning involves two physical manifestations:\n")
        f.write("1. **Active Heat Emission**: Fleeting thermal anomalies captured during satellite overpasses (NASA FIRMS MODIS/VIIRS at 3.9µm / 4µm).\n")
        f.write("2. **Permanent Surface Charring**: Lasting destruction of vegetation chlorophyll and deposition of black carbon/ash, captured by Sentinel-2 Normalized Burn Ratio ($B8$ NIR vs $B12$ SWIR-2).\n\n")

        f.write("## 2. Multi-Source Evidence Categories\n\n")
        f.write("| Category | Village Count | Percentage | Defining Criteria |\n")
        f.write("|---|---|---|---|\n")
        for cat, cnt in category_counts.items():
            f.write(f"| `{cat}` | {cnt} | {cnt/len(results)*100:.1f}% | Multi-source thermal + spectral rule |\n")
        f.write("\n")

        f.write("## 3. Discrepancy Diagnostics & Physical Explanations\n\n")
        f.write("A critical strength of this explainable framework is that disagreements between thermal sensors and spectral sensors are physically explained rather than treated as errors:\n\n")
        f.write("1. **High dNBR with Zero FIRMS Detections**: Occurs in nocturnal burning (farmers burning at night to avoid satellite overpasses or fines) or fast-moving flame fronts that burn and cool between MODIS (10:30 AM/1:30 PM) and VIIRS (1:30 PM/1:30 AM) passes. The permanent ash scar remains visible in Sentinel-2 dNBR.\n")
        f.write("2. **Active FIRMS Hotspots with Zero/Low dNBR**: Occurs when farmers conduct localized roadside or ditch pile burns, or immediately irrigate/rotovate the field right after burning, masking the spectral ash signature before the post-event Sentinel-2 composite.\n\n")

        f.write("## 4. Evidence Score vs Calibrated Probability\n\n")
        f.write("The composite `evidence_score` [0, 100] is explicitly designated as a **transparent multi-criterion evidentiary score**. It is NOT a calibrated statistical probability, because 0 ground patrol citation labels exist to calibrate a logistic probability curve.\n")

    print(f"Saved report to: {report_file}")
    return results


if __name__ == "__main__":
    run_burn_verification()
