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

---

## Phase 1: Real Data in the Database

### Actions Completed
1. **Alembic Migration (`0005_pipeline_schema_and_provenance.py`) & ORM Updates**:
   - Added `data_source` provenance columns to `villages`, `forecasts`, `decisions`, `burn_events`, `matches`, `buyers`, `machines`, `trucks`, and `burn_scars`.
   - Added `total_area_ha` on `villages`, `detection_id` on `fire_detections`, and Sentinel-2 dNBR fields on `burn_scars`.
   - Added unique constraints/indexes for idempotent upserts (`forecasts(village_id, season, model_version)`, `decisions(village_id, forecast_id)`, `burn_events(village_id, detected_on, source)`, `burn_scars(village_id, detected_on)`, `fire_detections(detection_id)`) plus time/lookup indexes.
2. **Pipeline Ingestion (`backend/scripts/ingest_pipeline_data.py`)**:
   - Batched, transactional, idempotent loader for `data_pipeline/output/` (`villages.geojson`, `village_master_summary.csv`, `ndvi_observations.csv`, `weather_observations.csv`, `firms_fire_observations.csv`, `burn_evidence.csv`) with `--dry-run` and pilot count assertions.
3. **Simulated Logistics Seeder (`backend/scripts/seed_reference_logistics.py`)**:
   - Idempotently loads `buyers` (3), `machines` (3 balers), and `trucks` (4) from `residue_compass_economics.sample_data` with `data_source='simulated'`.
4. **Single-Command Bootstrap (`backend/scripts/bootstrap_db.py`)**:
   - Runs `migrate -> ingest -> seed logistics -> initial pipeline` (with `--skip-pipeline` option).
   - Isolated `DEMO_MODE=true` seeders (`load_seed.py`, `002_seed.sql`) by tagging demo records with `data_source='sample'`.

### Verification
- **Dry-run (`scripts/ingest_pipeline_data.py --dry-run`)**:
  - `villages_total=1078` (`Sangrur=585`, `Tarn Taran=493`), `ndvi_total=19404` (`ndvi_non_null=17331`), `weather_total=197274`, `firms_linked=1550` (`firms_villages=536`), `burn_scars_total=1078`.
- **Idempotency re-run (`scripts/ingest_pipeline_data.py` + `scripts/seed_reference_logistics.py` run twice against `residue` DB)**:
  - `ndvi=19404 (non-null=17331)`, `weather=197274`, `firms_linked=1550 (villages=536)`, `burn_scars=1078`, `buyers=3`, `machines=3`, `trucks=4` (zero duplicates).
- **Backend API Tests (`pytest tests/test_api.py -v` with `TEST_DATABASE_URL`)**:
  - **41 passed, 0 failed** (including `test_alembic_upgrade_from_existing_db` updated to dynamically verify Alembic `head`).

---

## Phase 2: Wire the Intelligence Layer Correctly

### Actions Completed
1. **ML CPU Portability (`ml/predict.py`)**:
   - Added `_force_cpu` on loaded XGBoost `.joblib` artifacts (`device="cpu"`) and replaced deprecated `datetime.utcnow()` with `datetime.now(timezone.utc)`.
2. **Provider Interfaces & Zero Silent Fallbacks (`backend/app/adapters/`)**:
   - Added `providers.py` (`ForecastProvider`, `BurnVerificationProvider`, `DecisionProvider`, `MatchingProvider`, `ProviderUnavailableError`, `BoundaryValidationError`).
   - Rewrote `forecast.py` to read `settings.DEMO_MODE` exclusively, eliminate all `try/except pass` seed fallbacks, and raise `ProviderUnavailableError` (HTTP 503 `PROVIDER_UNAVAILABLE`) on production failures.
   - Added `confidence.py` (`to_api_confidence` / `to_engine_confidence`) as the single canonical enum mapper between `Low/Medium/High` and `LOW/MEDIUM/HIGH`.
   - Added `economics.py` wrapping `residue_compass_economics.service` (`calculate_decision`, `run_what_if`, `run_matching`).
3. **Single Economics Definition & Provenance**:
   - Updated `POST /decisions/simulate` (`backend/app/api/v1/decisions.py`) to delegate to `run_what_if` (fertilizer + baling + loading + transport).
   - Added `data_source` (`model | simulated | sample | satellite`) to `Forecast`, `Decision`, `BurnEvent`, and `Match` schemas and queries.
   - Registered 503 (`PROVIDER_UNAVAILABLE`) and 422 (`VALIDATION_ERROR`) handlers in `backend/app/main.py`.
4. **Workers & Chained Pipeline (`backend/app/workers/task_runner.py`)**:
   - Fixed imports to use installed `ml.predict` and `residue_compass_economics.service`.
   - Implemented idempotent, batched, Redis-locked, retry-with-backoff tasks: `refresh_forecasts`, `compute_decisions`, `run_matching`, `run_burn_check`, and `daily_pipeline` (plus `daily_refresh` alias), with Beat schedule defaulting to `"0 2 * 10,11 *"` (Oct–Nov harvest window).

### Verification
- **Backend Tests (`pytest tests/ -v`)**: **46 passed, 0 failed**.
- **End-to-End `daily_pipeline` (run twice in a row with `DEMO_MODE=false`)**:
  - Run 1 & Run 2: `forecasts=1081 refreshed (0 errors)`, `decisions=1081 computed (0 errors)`, `matching=27 matches / 770.0 t (0 errors)`, `burn_check=1081 upserted (0 errors)`. Zero duplicate rows on second run.

---

## Phase 3: API Completeness (Backend Only)

### Actions Completed
1. **Alembic Migration (`0006_burn_review_and_match_stage.py`) & ORM Updates**:
   - Added `burn_events.review_status`, `reviewed_by`, `reviewed_at`, `review_notes`.
   - Added `matches.fulfilment_stage` (`assigned | baled | in_transit | delivered`) and `updated_at`.
2. **Pagination, Filtering, Sorting & Map GeoJSON (`backend/app/api/v1/villages.py`, `matches.py`, `burns.py`)**:
   - Added bounded `limit`/`offset` (default 100, max 500), `district`, `status`, `confidence`, `bbox`, `search`, `sort_by`, `sort_dir`.
   - Added `GET /villages/geojson` (PostGIS `ST_SimplifyPreserveTopology`, ETag + `Cache-Control` + `304 Not Modified`, role-scoped).
   - Added `GET /villages/{id}/ndvi-series` and `GET /villages/{id}/weather-series` (role-scoped).
3. **Dashboard, Burn Review, Match Stages, Buyer Capacity & Provenance**:
   - Added `GET /dashboard/summary` and `GET /dashboard/harvest-timeline` (role-scoped).
   - Added `GET /burn-events/summary` and officer-only `POST /burn-events/{id}/review` (audit-logged).
   - Added `GET /matches/summary`, `GET /buyers/capacity`, and `POST /matches/{id}/stage` (`assigned -> baled -> in_transit -> delivered`, auto-completing `status='COMPLETED'` on `delivered`, audit-logged).
   - Added `GET /meta/provenance` disclosing satellite/weather/model/economics sources, periods, simulated logistics, and known limitations.

### Verification
- **Backend Tests (`pytest tests/ -v`)**: **53 passed, 0 failed**.

---

## Phase 4: Security Hardening

### Actions Completed
1. **Controlled Onboarding (`backend/app/api/v1/auth.py`, `0007_auth_invites.py`, `backend/app/core/otp.py`)**:
   - Kept `POST /auth/register` officer-only and added `POST /auth/invites` (officer-issued invite codes bound to `village_id` or `buyer_id`) + `POST /auth/register-invite` (single-use redemption; callers cannot self-claim `village_id`/`buyer_id`).
   - Added pluggable `OTPProvider` (`LogOTPProvider` masking phone numbers) with `POST /auth/otp/request` and `POST /auth/otp/verify`.
2. **PyJWT, Refresh Tokens, Revocation & Rate Limiting (`backend/app/core/security.py`, `rate_limit.py`)**:
   - Replaced `python-jose` with `PyJWT==2.15.1` (`iss`, `aud`, `jti`, `iat`, `exp`, `token_type`).
   - Shortened access token default to 60 minutes, added 7-day refresh tokens (`POST /auth/refresh` with rotation), and Redis-backed JTI revocation denylist (`POST /auth/logout`).
   - Added Redis-backed rate limiting (HTTP 429 + `Retry-After`) on login, invite registration, and OTP endpoints; constant-time dummy bcrypt verify for unknown users; password strength policy (min 8 chars, letter + digit).
3. **HTTP Hardening & PII Masking (`backend/app/core/middleware.py`, `main.py`, `notifier/sender.py`)**:
   - Added `RequestIDMiddleware` (`X-Request-ID`), `SecurityHeadersMiddleware` (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `CSP frame-ancestors 'none'`, `HSTS`), `MaxBodySizeMiddleware` (413 over 2 MiB), `TrustedHostMiddleware` (when `ALLOWED_HOSTS` set), and tightened CORS methods/headers.
   - Masked phone numbers in auth and Twilio logs via `mask_phone()`.

### Verification
- **Backend Tests (`pytest tests/ -v`)**: **74 passed, 0 failed** (including full RBAC/IDOR matrix, invite-code single-use, refresh rotation, logout revocation, rate limiting, security headers, and 413 body limit).
- **Dependency Audit (`pip-audit -r backend/requirements.txt`)**: **No known vulnerabilities found**.
- **Lint (`ruff check backend/app`)**: **0 errors**.

---

## Phase 5: Reliability and Observability

### Actions Completed
1. **Structured JSON Logging (`backend/app/core/logging_config.py`)**:
   - Added `JsonFormatter` injecting `timestamp`, `level`, `logger`, `request_id` (`X-Request-ID`), and `message` (controlled by `LOG_FORMAT=json|text`).
2. **Readiness, Metrics & Error Tracking (`backend/app/main.py`)**:
   - Kept `/api/v1/health` liveness probe and added `/api/v1/ready` deep readiness probe checking DB, minimum village count (`>= 1078` in production), Redis `PING`, and ML model artifacts loaded.
   - Added env-flagged `/metrics` (`ENABLE_METRICS=true`) and optional Sentry initialization (`SENTRY_DSN`).
3. **DB Pool, Timeouts & Graceful Shutdown (`backend/app/core/db.py`, `main.py`)**:
   - Configured `pool_size`, `max_overflow`, `pool_timeout`, `pool_recycle=1800`, `connect_timeout=5`, and `statement_timeout`, plus `engine.dispose()` on shutdown.
   - Configured Celery `task_acks_late=True` and `result_expires=7d` in `task_runner.py`.
4. **Backup & Restore (`backend/scripts/backup_db.sh`, `restore_db.sh`)**:
   - Added `pg_dump` compressed backup and `psql` restore scripts.

### Verification
- **Backend Tests (`pytest tests/ -v`)**: **77 passed, 0 failed**.
- **Backup & Restore Test**: `pg_dump -Fc` from `residue_test` restored into fresh `residue_restore_check` database (`SELECT COUNT(*) FROM villages` -> `3`).

---

## Phase 6: Deployment and CI

### Actions Completed
1. **Multi-Stage Docker Image (`backend/Dockerfile`, `.dockerignore`)**:
   - `python:3.12-slim` multi-stage build with repo-root build context, non-root `sunehri` user (`uid 10001`), installed `ml` + `residue_compass_economics` packages, required `data_pipeline/{output,part3_inputs,part3_output}` data, and no dev dependencies.
   - Added `SUNEHRI_BASE_DIR` resolution in `ml/predict.py` so installed `ml` locates `ml/models` and `data_pipeline/` inside the container.
2. **Compose & Caddy (`docker-compose.yml`, `docker-compose.dev.yml`, `Caddyfile`, `.env.example`)**:
   - Production `docker-compose.yml`: internal `db` (PostGIS 16) + `redis` (AOF persistence, no host ports), `api`, `worker` + `beat` healthchecks, Caddy TLS proxy.
   - Added `docker-compose.dev.yml` for local port exposure (`5432`, `6379`, `8000`).
   - Updated `Caddyfile` with `{$DOMAIN:localhost}` automatic HTTPS, `encode gzip zstd`, and security headers.
   - Completed `.env.example` and documented single-VM deployment, bootstrap, backups, upgrade, and rollback in `docs/DEPLOY.md`.
3. **GitHub Actions CI (`.github/workflows/ci.yml`)**:
   - Runs `ruff check`, root economics tests, `alembic upgrade head`, `pytest tests/ -v` against PostGIS 16 + Redis 7 services, `pip-audit`, and `docker build`.

### Verification
- **Docker Build & Non-Root Container Smoke Test**:
  - `docker build -f backend/Dockerfile -t sunehri-backend:test .`: **exit code 0**.
  - `docker run --rm sunehri-backend:test python -c "..."`: **`uid: 10001 model: xgb-cuda-v2.0`**.
