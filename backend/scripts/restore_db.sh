#!/usr/bin/env bash
set -euo pipefail

# Usage: ./backend/scripts/restore_db.sh <backup_file.sql.gz>
IN_FILE="${1:?Usage: restore_db.sh <backup_file.sql.gz>}"
: "${DATABASE_URL:?DATABASE_URL must be set}"

echo "Restoring PostgreSQL backup from ${IN_FILE}..."
gunzip -c "${IN_FILE}" | psql "${DATABASE_URL}" -v ON_ERROR_STOP=1
echo "Restore complete."
