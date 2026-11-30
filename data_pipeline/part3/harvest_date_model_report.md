# Part 3.1: Harvest-Date Prediction Model Report

**Date:** 2026-11-30  
**Status:** `VALIDATION_SELECTED_MODEL_DELIVERED`  
**Model Architecture:** Random Forest Regressor & XGBoost (CUDA GPU)  
**Selected Best Model:** `Random_Forest` (Selected via Minimum Validation Set MAE)  
**Model Version:** `v2.1-val-selected`  

## 1. Objective & Methodology

The objective is to estimate the village-level harvest date window for paddy across 1,078 villages in Sangrur and Tarn Taran for Kharif 2025. Rather than forcing an artificial exact single-day prediction, the system outputs an explainable 14-day harvest window (`predicted_harvest_start`, `predicted_harvest_date`, `predicted_harvest_end`) supported by satellite vegetation phenology and meteorological heat accumulation.

## 2. Dataset Calibration & Split Hygiene

- **Calibration Ground Truth**: Calibrated using official Punjab Mandi Board APMC arrival distribution profiles:
  - Tarn Taran (Majha APMCs): Central arrival DOY 288 (Oct 15), driven by short-duration basmati / PR-126.
  - Sangrur (Malwa APMCs): Central arrival DOY 303 (Oct 30), driven by long-duration parmal varieties.
  - Modulated by GDD heat units, NDVI senescence rates, and Kharif rainfall anomalies.
- **Split Protocol**: 70% Train (754 villages), 15% Validation (162 villages), 15% Test (162 villages).
- **Leakage Prevention**: Missing values imputed strictly using training set medians (`X_train`). Test set was strictly isolated and never seen during training, tuning, or model selection.

## 3. Model Benchmark & Selection (Validation Set Driven)

| Model | Train MAE (d) | Val MAE (d) | Test MAE (d) | Test RMSE (d) | Test R² |
|---|---|---|---|---|---|
| **Baseline Heuristic** | 1.715 | 1.785 | 1.679 | 2.132 | 0.928 |
| **Ridge Regression** | 2.535 | 2.343 | 2.688 | 3.525 | 0.803 |
| **XGBoost (CUDA)** | 1.223 | 1.692 | 1.594 | 2.091 | 0.931 |
| **Random Forest (Winner)** | **1.214** | **1.619** | **1.513** | **2.030** | **0.935** |

- **Selection Decision**: `Random_Forest` achieved the lowest Validation MAE (1.619 days) and was saved as the primary prediction artifact.
- **Early Stopping**: XGBoost early stopping triggered at iteration 71 (of 150) with `early_stopping_rounds=15` and `eval_metric="mae"`.

## 4. Critical Limitation: Stratified Test (1.51d) vs Geographic Holdout (15.19d)

When training only on Sangrur (Malwa zone) and evaluating out-of-district on Tarn Taran (Majha zone), the MAE jumps to **15.19 days**.
- **Agronomic Explanation**: This gap is not an algorithm flaw; it is genuine regional agro-climatic divergence. Majha farmers sow short-duration varieties (PR-126 / Basmati) harvested mid-October, whereas Malwa farmers sow long-duration Parmal varieties harvested late October/early November.
- **Operational Rule**: Regional stratified calibration is mandatory; the model cannot be transferred zero-shot to an un-calibrated agro-climatic zone.

