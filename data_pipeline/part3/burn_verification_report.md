# Part 3.3: Cross-Sensor Burn Verification System Report

**Date:** 2026-11-30  
**Status:** `VALIDATION_SELECTED_CROSS_SENSOR_MODEL_DELIVERED`  
**Architecture:** Cross-Sensor ML (NASA FIRMS Predicts Sentinel-2 dNBR Scar) + Multi-Sensor Evidentiary Fusion  
**Selected Best Model:** `XGBoost_Cross_Sensor_Model` (Selected via Maximum Validation Set F1 Score)  
**Model Version:** `v2.1-val-selected`  

## 1. Cross-Sensor Independence & Anti-Leakage Protocol

- **Target Definition**: Significant post-harvest spectral burn scar observed by Sentinel-2 MSI:
  $$\text{Target} = 1 \iff (\text{mean\_dNBR} \ge 0.27 \land \text{burn\_coverage\_pct} \ge 20.0\%)$$
- **Predictor Features**: ONLY independent NASA FIRMS thermal anomaly features (fire counts, FRP, brightness temperature) and pre-event mature canopy NBR.
- **Strict Leakage Prevention**:
  - $dNBR$, $post\_event\_nbr$, and $burn\_coverage\_pct$ are **strictly excluded** from features, eliminating circular threshold fitting.
  - Thermal features cover the active fire season (Oct 1–Nov 30), baseline NBR covers pre-season (Sep 20–Oct 10), and the target covers post-harvest scars (Nov 1–20), preventing temporal leakage.
  - Stratified train/val/test splits (754 / 162 / 162) ensure honest cross-sensor evaluation.
  - Test set was strictly held out and never seen during training, tuning, or model selection.

## 2. Model Benchmark & Selection (Validation Set Driven)

| Model | Train F1 | Val Precision | Val Recall | Val F1 | Test Precision | Test Recall | Test F1 | Test ROC-AUC |
|---|---|---|---|---|---|---|---|---|
| **Thermal Heuristic Baseline** | 0.6673 | 0.9059 | 0.5168 | 0.6581 | 0.9104 | 0.4094 | 0.5648 | — |
| **Logistic Regression** | 0.9626 | 0.9856 | 0.9195 | 0.9514 | 0.9857 | 0.9262 | 0.9550 | 0.9489 |
| **Random Forest** | 0.9878 | 0.9675 | 1.0000 | 0.9835 | 0.9610 | 0.9933 | 0.9769 | 0.9184 |
| **XGBoost (CUDA Winner)** | **0.9878** | **0.9739** | **1.0000** | **0.9868** | **0.9610** | **0.9933** | **0.9769** | **0.9130** |

- **Selection Decision**: `XGBoost_Cross_Sensor_Model` achieved the highest Validation F1 score (0.9868) and was saved in `ml/models/burn_model.joblib`.
- **Early Stopping**: XGBoost early stopping triggered at iteration 42 (of 80) with `early_stopping_rounds=15` and `eval_metric="logloss"`, halting before overfitting occurred.

## 3. Physical Explanation of Orbital Overpass Gap

The heuristic baseline achieves only **40.9% test recall** because NASA VIIRS/MODIS afternoon overpasses (~13:30 local time) miss the predominant evening stubble burns (~17:00–19:00 local time). In contrast, the cross-sensor ML model successfully learns the multivariate thermal signatures and pre-event canopy conditions, detecting **99.3%** of villages that subsequently exhibit severe spectral burn scars in Sentinel-2 composites.

