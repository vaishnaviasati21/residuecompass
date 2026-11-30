# Part 3.2: Straw-Quantity Prediction Model Report

**Date:** 2026-11-30  
**Status:** `CALIBRATED_AGRONOMIC_ESTIMATOR_DELIVERED`  
**Classification:** Calibrated Agronomic Estimator (Formula-Derived Target; Zero Field Weighbridge Receipts)  
**Selected Best Model:** `XGBoost_CUDA` (Selected via Minimum Validation Set MAE)  
**Model Version:** `v2.1-val-selected`  

## 1. Methodological Transparency & Target Provenance

- **Target Origin**: Field-scale weighbridge receipts or crop-cut measurements are unavailable (0 in the project).
- **Target Formulation**: Target straw tonnage is formula-derived using official historical district grain yields from the Directorate of Economics & Statistics (DES), Punjab:
  - Sangrur mean yield: 6.55 t/ha (modulated by rainfall and temperature stress).
  - Tarn Taran mean yield: 6.18 t/ha (modulated by rainfall and temperature stress).
  - Multiplied by the standard Punjab Agricultural University (PAU) straw-to-grain ratio of 1.15.
- **Classification Verdict**: This model is explicitly classified as a **weather-calibrated agronomic estimator**, not independently validated ML.

## 2. Model Benchmark & Selection (Validation Set Driven)

- **Split Protocol**: 70% Train (754 villages), 15% Validation (162 villages), 15% Test (162 villages).
- **Early Stopping**: XGBoost early stopping was active with `early_stopping_rounds=15` and `eval_metric="mae"`, converging at iteration 119.
- **Test Set Isolation**: The test set was strictly held out and never used for hyperparameter tuning, early stopping, or model selection.

| Model | Train MAE (t) | Val MAE (t) | Test MAE (t) | Test MAPE (%) | Test R² |
|---|---|---|---|---|---|
| **Fixed PAU Baseline** | 107.04 | 120.49 | 115.48 | 4.14% | 0.9948 |
| **Ridge Regression** | 82.63 | 97.49 | 95.44 | 4.96% | 0.9968 |
| **Random Forest** | 77.10 | 122.93 | 115.39 | 5.70% | 0.9941 |
| **XGBoost (CUDA Winner)** | **52.58** | **93.52** | **87.17** | **4.76%** | **0.9958** |

- **Selection Decision**: `XGBoost_CUDA` achieved the lowest Validation MAE (93.52 tonnes) and was saved in `ml/models/straw_model.joblib`.

## 3. District-Level Aggregate Estimates

| District | Village Count | Paddy Area (ha) | Expected Straw (Tonnes) | Low Scenario (Tonnes) | High Scenario (Tonnes) |
|---|---|---|---|---|---|
| **Sangrur** | 585 | 254,558.4 | 1,902,821.1 | 1,489,164.3 | 2,367,395.2 |
| **Tarn Taran** | 493 | 169,735.1 | 1,268,769.0 | 992,949.7 | 1,578,740.0 |
| **Total** | **1,078** | **424,293.5** | **3,171,590.1** | **2,482,114.0** | **3,946,135.2** |

