# Part 3 Input Readiness & Task Feasibility Assessment

**Date:** 2026-11-29

## 1. Readiness Decision Matrix

| Part 3 Task | Status | Available Data Support | Critical Missing Labels | Feasible Delivery |
|---|---|---|---|---|
| **Harvest-Date Prediction (Part 3.1)** | `READY_FOR_PROTOTYPE` | 18-dekad Sentinel-2 NDVI time series, peak NDVI, rate of decline, seasonal amplitude, daily temperature/rainfall. | Ground-truth crop-cutting dates or official farmer harvest logbook dates. | **Explainable Phenology-Based Rule Prototype** estimating harvest window (earliest, expected, latest) and confidence score. (Not a black-box ML model trained on its own estimates). |
| **Straw-Quantity Prediction (Part 3.2)** | `READY_FOR_PROTOTYPE` | Village-level paddy area estimates, historical agro-climatic zones, seasonal rainfall totals. | Village-level crop-cut grain yields or physical baler scale weighbridge receipts. | **Explainable Agronomic Multi-Scenario Model** (`Area * Yield * Straw-to-Grain Ratio`) with low, expected, and high scenarios and explicit assumption flags. |
| **Burn Verification (Part 3.3)** | `READY_FOR_PROTOTYPE` | NASA FIRMS active fire hotspots, FRP, confidence tier, Sentinel-2 pre/post NBR, dNBR, burn coverage pct. | Ground-truth ground patrol or remote sensing enforcement penalty inspection logs. | **Multi-Source Explainable Evidence Categorization Framework** combining active thermal anomalies and post-harvest spectral burn scars into verifiable tiers. |

## 2. Distinction: Prototype vs Trained Model

- **Supervised ML Training**: Without independent multi-year ground-truth labels for harvest date, grain yield, and confirmed burn penalties, fitting a regression or gradient boosting algorithm would lead to circular data leakage (model predicting arbitrary proxy labels).
- **Deliverable**: Robust, auditable, explainable rule-based prototypes with transparent confidence scores, documented limitations, and explicit integration contracts.
