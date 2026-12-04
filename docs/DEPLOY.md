# Sunehri Backend Deployment Guide (Single VM)

## 1. Prerequisites
- Docker Engine 24+ and Docker Compose v2+
- A DNS A-record pointing your `DOMAIN` (e.g. `api.sunehri.example.org`) to the VM's public IP (for automatic Let's Encrypt TLS via Caddy)

## 2. Environment Setup
1. Copy `.env.example` to `.env` and fill in all required secrets (never commit `.env`):
   ```bash
   cp .env.example .env
   python3 -c "import secrets; print(secrets.token_hex(32))"  # paste into SECRET_KEY
   ```
2. Set `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL` (`postgresql://<user>:<pass>@db:5432/<db>`), `DOMAIN`, `ALLOWED_HOSTS`, `CORS_ORIGINS`, and `DEMO_MODE=false`.

## 3. Initial Bootstrap (Empty Machine)
1. Build and start the stack:
   ```bash
   docker compose up -d --build
   ```
2. Run the single-command database bootstrap inside the `api` container (applies Alembic migrations, ingests all 1,078 villages + NDVI/weather/FIRMS/burn scars, seeds simulated logistics, and runs the initial `daily_pipeline`):
   ```bash
   docker compose exec api python scripts/bootstrap_db.py
   ```
3. **Creating the first officer** (works with `DEMO_MODE=false`):
   ```bash
   docker compose exec api python scripts/create_officer.py --name "Block Officer" --email "officer@punjab.gov.in" --phone "+919800000001" --language en
   ```
   (Or run `python scripts/create_officer.py` locally with `DATABASE_URL` set; password is entered twice securely via `getpass`.)
   > **Production security note**: Disable or delete any seeded demo users (such as `officer@residuecompass.in` / `officer123`) before going live, and always keep `DEMO_MODE=false` in production.
4. Verify readiness:
   ```bash
   curl -fsS https://${DOMAIN}/api/v1/ready
   ```

## 4. Backups & Restore
- **Backup**:
  ```bash
  docker compose exec -T db pg_dump -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" -Fc > backup_$(date -u +%Y%m%dT%H%M%SZ).dump
  ```
- **Restore**:
  ```bash
  docker compose exec -T db pg_restore -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" --clean --if-exists --no-owner --no-privileges < backup_file.dump
  ```

## 5. Upgrade & Rollback
- **Upgrade**:
  ```bash
  git pull --ff-only
  docker compose build
  docker compose up -d
  ```
  `api` automatically runs `python scripts/init_db.py` (`alembic upgrade head`) before starting Uvicorn.
- **Rollback**:
  ```bash
  git checkout <previous-commit>
  docker compose exec api alembic downgrade <previous-revision>
  docker compose up -d --build
  ```
