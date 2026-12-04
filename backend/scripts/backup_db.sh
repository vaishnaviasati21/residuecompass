#!/usr/bin/env bash
set -euo pipefail

# Usage: ./backend/scripts/backup_db.sh [output_file.sql.gz]
OUT_FILE="${1:-sunehri_backup_$(date -u +%Y%m%dT%H%M%SZ).sql.gz}"
: "${DATABASE_URL:?DATABASE_URL must be set}"

echo "Creating compressed PostgreSQL backup at ${OUT_FILE}..."
pg_dump "${DATABASE_URL}" --no-owner --no-privileges | gzip > "${OUT_FILE}"
echo "Backup complete: ${OUT_FILE}"
