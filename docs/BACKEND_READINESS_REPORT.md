# Sunehri Backend Production-Readiness Report

> **Project**: Sunehri (formerly Residue Compass Exchange)  
> **Scope**: `backend/`, `ml/`, `src/residue_compass_economics/`, `data_pipeline/` (`frontend/` untouched)  
> **Honesty Rule**: There are no Punjab ground-truth yield/burn labels; all model outputs are satellite-based estimates. Buyers, balers, and trucks are simulated sample data until real logistics partners are onboarded.

---

## Phase 0: Baseline and Hygiene

### Actions Completed
1. **Branch**: Created `backend-production-ready` from `main`.
2. **Legacy Cleanup**:
   - Confirmed no module in `backend/`, `src/`, `ml/`, or `tests/` imports root-level `app/`, `migrations/`, `scripts/`, or `seed/`.
   - Removed legacy duplicate root directories (`app/`, `migrations/`, `scripts/`, `seed/`) and duplicate root `requirements.txt`.
   - Removed all 29 tracked `.pyc` / `__pycache__` files from Git and updated `.gitignore`.
3. **Single UTF-8 Dependency Strategy**:
   - Converted `backend/requirements.txt` from UTF-16 to UTF-8 with pinned versions, including CPU ML dependencies (`numpy==2.5.5`, `scikit-learn==1.9.1`, `xgboost==3.4.1`, `joblib==1.6.0`, `shapely==2.2.0`).
   - Created `backend/requirements-dev.txt` for test, lint, and audit tooling (`pytest`, `pytest-asyncio`, `pytest-cov`, `ruff`, `pip-audit`).
   - Note: Local host runs Python 3.14.8; Docker and CI target Python 3.12-slim.
4. **Packaging & Imports**:
   - Added `ml/__init__.py` and updated `pyproject.toml` so both `residue_compass_economics` and `ml` are installable via `pip install -e . --no-deps` (and in Docker).
5. **Branding**:
   - Updated user-visible backend strings (FastAPI title/description, startup banner in `backend/app/main.py`, notification templates in `backend/app/notifier/templates.py`, `README.md`, `HANDOFF.md`, `PROGRESS.md`) to **Sunehri**. Preserved Python package names, DB names, env var names, and API paths.

### Baseline Verification
- **Root Economics Tests** (`.venv\Scripts\python.exe -m unittest discover -s tests -v`):
  - **24 passed, 0 failed** (0.018s).
- **Backend API Tests without DB** (`Push-Location backend; ..\.venv\Scripts\python.exe -m pytest tests/test_api.py -v`):
  - **22 passed, 19 skipped** (`TEST_DATABASE_URL` not set; Docker Desktop daemon not running on host).
- **Package & ML Smoke Check** (`import ml.predict, residue_compass_economics.service; ml.predict.predict_village('PB-SNG-039755')`):
  - **Passed** (`model_version: xgb-cuda-v2.0`, executed on CPU).

### Environment Blocker Noted for DB-Gated Tests
- Docker Desktop daemon (`dockerDesktopLinuxEngine`) was not running on the host (`failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine`). Once Docker Desktop is started, PostGIS 16 + Redis 7 will be launched to run the 19 DB-gated tests and Phase 1 ingestion.
