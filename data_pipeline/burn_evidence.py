"""
Sentinel-2 Normalized Burn Ratio (NBR) and Burn Evidence Pipeline (Part 2, Section 8)
Calculates pre-event NBR, post-event NBR, and delta NBR (dNBR) for Sangrur & Tarn Taran villages.
Formula: NBR = (B8 - B12) / (B8 + B12)
Delta NBR: dNBR = pre_NBR - post_NBR
"""

import os
import json
import csv
import sys
import ee

PROJECT_ID = "my-project-agriloop-76016"
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
GEOJSON_PATH = os.path.join(BASE_DIR, "data_pipeline", "output", "villages.geojson")
OUTPUT_CSV = os.path.join(BASE_DIR, "data_pipeline", "output", "burn_evidence.csv")

# Baseline pre-harvest mature canopy window vs post-harvest stubble burning window
PRE_EVENT_START = "2025-09-20"
PRE_EVENT_END = "2025-10-10"
POST_EVENT_START = "2025-11-01"
POST_EVENT_END = "2025-11-20"

BATCH_SIZE = 50


def mask_s2_nbr(image):
    scl = image.select("SCL")
    valid = (
        scl.neq(0)
        .And(scl.neq(1))
        .And(scl.neq(3))
        .And(scl.neq(8))
        .And(scl.neq(9))
        .And(scl.neq(10))
        .And(scl.neq(11))
    )
    nbr = image.normalizedDifference(["B8", "B12"]).rename("nbr")
    return image.addBands(nbr).updateMask(valid)


def run_burn_evidence():
    print(f"Initializing Earth Engine with project: {PROJECT_ID}")
    ee.Initialize(project=PROJECT_ID)

    print(f"Loading village geometries from: {GEOJSON_PATH}")
    with open(GEOJSON_PATH, "r", encoding="utf-8") as f:
        geo = json.load(f)

    all_features = geo["features"]
    print(f"Processing burn evidence for {len(all_features)} villages...")

    # Build Pre-event composite and Post-event composite
    study_bbox = ee.Geometry.BBox(74.45, 29.65, 76.25, 31.65)

    print(f"Building Pre-event composite ({PRE_EVENT_START} to {PRE_EVENT_END})...")
    s2_pre = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(study_bbox)
        .filterDate(PRE_EVENT_START, PRE_EVENT_END)
        .select(["B8", "B12", "SCL"])
        .map(mask_s2_nbr)
    )
    pre_nbr = s2_pre.select("nbr").median().rename("pre_nbr")

    print(f"Building Post-event composite ({POST_EVENT_START} to {POST_EVENT_END})...")
    s2_post = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(study_bbox)
        .filterDate(POST_EVENT_START, POST_EVENT_END)
        .select(["B8", "B12", "SCL"])
        .map(mask_s2_nbr)
    )
    post_nbr = s2_post.select("nbr").median().rename("post_nbr")

    dnbr = pre_nbr.subtract(post_nbr).rename("dnbr")

    # Burn criteria: dNBR > 0.20 and post_NBR < 0.15 (burned field signature)
    burn_mask = dnbr.gt(0.20).And(post_nbr.lt(0.15)).rename("is_burn")
    analysis_img = pre_nbr.addBands(post_nbr).addBands(dnbr).addBands(burn_mask)

    # Combined Reducer
    reducer = (
        ee.Reducer.mean().setOutputs(["mean"])
        .combine(ee.Reducer.count().setOutputs(["count"]), sharedInputs=True)
    )

    batches = [all_features[i:i + BATCH_SIZE] for i in range(0, len(all_features), BATCH_SIZE)]
    print(f"Processing {len(batches)} batches of up to {BATCH_SIZE} villages...")

    results = []

    for b_idx, batch_feats in enumerate(batches, 1):
        ee_feats = [
            ee.Feature(f["geometry"], {
                "village_id": f["properties"]["village_id"],
                "village_name": f["properties"]["village_name"],
                "district": f["properties"]["district"]
            })
            for f in batch_feats
        ]
        fc = ee.FeatureCollection(ee_feats)

        reduced = analysis_img.reduceRegions(
            collection=fc,
            reducer=ee.Reducer.mean(),
            scale=30,  # 30m resolution for regional burn evidence
            crs="EPSG:32643"
        ).getInfo()["features"]

        for feat_res in reduced:
            p = feat_res["properties"]
            vid = p["village_id"]
            pre_val = p.get("pre_nbr")
            post_val = p.get("post_nbr")
            dnbr_val = p.get("dnbr")
            burn_pct_val = p.get("is_burn")

            if dnbr_val is None or pre_val is None or post_val is None:
                results.append({
                    "village_id": vid,
                    "village_name": p["village_name"],
                    "district": p["district"],
                    "pre_event_period": f"{PRE_EVENT_START} to {PRE_EVENT_END}",
                    "post_event_period": f"{POST_EVENT_START} to {POST_EVENT_END}",
                    "pre_nbr_mean": "",
                    "post_nbr_mean": "",
                    "dnbr_mean": "",
                    "burn_coverage_pct": "0.0",
                    "evidence_tier": "INSUFFICIENT_OBSERVATIONS",
                    "observation_type": "SPECTRAL_BURN_EVIDENCE_ONLY"
                })
                continue

            burn_coverage = round(burn_pct_val * 100.0, 2) if burn_pct_val else 0.0

            if burn_coverage >= 20.0 or dnbr_val >= 0.27:
                evidence_tier = "HIGH_BURN_EVIDENCE"
            elif burn_coverage >= 5.0 or dnbr_val >= 0.15:
                evidence_tier = "MODERATE_BURN_EVIDENCE"
            elif burn_coverage > 0.0 or dnbr_val >= 0.05:
                evidence_tier = "LOW_BURN_EVIDENCE"
            else:
                evidence_tier = "NO_BURN_EVIDENCE"

            results.append({
                "village_id": vid,
                "village_name": p["village_name"],
                "district": p["district"],
                "pre_event_period": f"{PRE_EVENT_START} to {PRE_EVENT_END}",
                "post_event_period": f"{POST_EVENT_START} to {POST_EVENT_END}",
                "pre_nbr_mean": f"{pre_val:.4f}",
                "post_nbr_mean": f"{post_val:.4f}",
                "dnbr_mean": f"{dnbr_val:.4f}",
                "burn_coverage_pct": f"{burn_coverage:.2f}",
                "evidence_tier": evidence_tier,
                "observation_type": "SPECTRAL_BURN_EVIDENCE_ONLY"
            })

        print(f"  Batch {b_idx}/{len(batches)} ({len(batch_feats)} villages) processed.")

    # Save to CSV
    os.makedirs(os.path.dirname(OUTPUT_CSV), exist_ok=True)
    fieldnames = [
        "village_id",
        "village_name",
        "district",
        "pre_event_period",
        "post_event_period",
        "pre_nbr_mean",
        "post_nbr_mean",
        "dnbr_mean",
        "burn_coverage_pct",
        "evidence_tier",
        "observation_type"
    ]

    with open(OUTPUT_CSV, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(results)

    print(f"\nSaved Sentinel-2 burn evidence for {len(results)} villages to: {OUTPUT_CSV}")
    return results


if __name__ == "__main__":
    run_burn_evidence()
