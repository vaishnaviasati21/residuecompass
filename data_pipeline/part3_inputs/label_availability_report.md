# Part 3 Label & Data Availability Inventory

**Generated:** 2026-11-29
**Geography:** 1,078 Villages (Sangrur: 585, Tarn Taran: 493), Punjab.

## 1. Executive Summary

A critical prerequisite of rigorous machine learning is distinguishing between **independent measured ground-truth labels** and **satellite-derived proxy indicators**. Training a machine learning model to predict proxy labels derived from its own inputs is mathematically circular and invalidates generalization.

## 2. Task-by-Task Label Inventory

### A. Harvest-Date Prediction (Part 3.1)
- **Required Label**: Exact ground-truth date when paddy crop was harvested in a village (e.g. from farmer harvest logs, Mandi procurement receipts, or field survey crop-cutting experiments).
- **Available Data**: Satellite NDVI time series (18 dekads), peak NDVI date, post-peak decline slope, daily temperature, daily rainfall.
- **Labels Present in Project**: **0 ground-truth harvest dates**.
- **Label Type**: Missing.
- **Methodological Decision**: Supervised machine learning cannot be trained without genuine target labels. Any ML regressor trained on 'estimated NDVI decline dates' would simply fit the heuristic rule that generated them. Therefore, Part 3.1 delivers an **explainable phenology-based rule prototype** that estimates harvest windows (`earliest`, `expected`, `latest`) and transparent confidence scores, explicitly labeled as an unvalidated prototype.

### B. Straw-Quantity Prediction (Part 3.2)
- **Required Label**: Physical weighbridge straw receipts, baler weight registers, or village-level crop-cutting grain production records.
- **Available Data**: Satellite-derived village paddy area in hectares, district agro-climatic zone, daily rainfall, daily max/min temperatures.
- **Labels Present in Project**: **0 physical straw or village grain yield measurements**.
- **Label Type**: Missing.
- **Methodological Decision**: Supervised regression cannot be trained on fabricated targets. Part 3.2 delivers an **explainable agronomic multi-scenario model** based on Punjab Agricultural University (PAU) agronomic benchmarks:
  $$\text{Straw Tonnes} = \text{Paddy Area (ha)} \times \text{Grain Yield (t/ha)} \times \text{Straw-to-Grain Ratio}$$
  It provides three documented scenarios: Low (5.5 t/ha yield, 1.00 ratio), Expected (6.5 t/ha yield, 1.15 ratio), High (7.2 t/ha yield, 1.30 ratio). Documented as an assumption-based agronomic model.

### C. Burn Verification (Part 3.3)
- **Required Label**: Field inspection reports from District Administration / Pollution Control Board (PPCB) ground flying squads, police FIRs, or farmer penalty records.
- **Available Data**: 1,550 NASA FIRMS active fire hotspots (MODIS/VIIRS), Brightness Temperature, FRP in MW, Sentinel-2 Pre/Post NBR, and delta NBR (dNBR) burn scar coverage.
- **Labels Present in Project**: **0 independent enforcement inspection labels**.
- **Label Type**: Missing.
- **Methodological Decision**: Supervised classification cannot be fitted against circular targets. Part 3.3 delivers a **multi-source explainable evidence categorization framework** that cross-validates active thermal anomalies with permanent spectral burn scars to classify villages into verified evidence tiers: `STRONG_BURN_EVIDENCE`, `MODERATE_BURN_EVIDENCE`, `WEAK_BURN_EVIDENCE`, and `NO_SUFFICIENT_EVIDENCE`.

## 3. Recommended Ground-Truth Collection Methods

1. **Harvest Dates**: Partner with Punjab Mandi Board / Markfed to ingest paddy procurement arrival dates and moisture check dates at local grain purchasing centres (Purchase Mandis).
2. **Straw Yield**: Ingest digital scale weighbridge receipts from biomass power plants (e.g. Sukhbir Agro, Verbio India, SAEL) and baler contractor service logs.
3. **Burn Ground Patrol**: Connect to Punjab Remote Sensing Centre (PRSC) ground verification inspection logs and district administration nodal officer reports.
