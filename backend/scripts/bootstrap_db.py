"""
Single-command bootstrap for an empty Sunehri production database:
  1. Run Alembic migrations (`alembic upgrade head`)
  2. Ingest Part 2 satellite & weather pipeline data (1,078 villages, NDVI, weather, FIRMS, burn scars)
  3. Seed simulated reference logistics (buyers, balers, trucks)
  4. Run initial intelligence pipeline (when DEMO_MODE=false and --run-pipeline is not skipped)

Usage:
    python scripts/bootstrap_db.py [--skip-pipeline]
"""
from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

_BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.core.config import settings
from scripts.ingest_pipeline_data import ingest
from scripts.init_db import main as init_db_main
from scripts.seed_reference_logistics import seed_logistics

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("bootstrap_db")


def bootstrap(run_pipeline: bool = True) -> dict:
    if settings.DEMO_MODE:
        logger.warning(
            "DEMO_MODE=true detected during bootstrap_db. "
            "Use scripts/seed_demo.py for isolated demo datasets."
        )

    logger.info("Step 1/4: Applying Alembic migrations...")
    init_db_main()

    logger.info("Step 2/4: Ingesting Part 2 pipeline data...")
    ingest_counts = ingest()

    logger.info("Step 3/4: Seeding simulated reference logistics...")
    logistics_counts = seed_logistics()

    pipeline_result: dict = {"skipped": True}
    if run_pipeline and not settings.DEMO_MODE:
        logger.info("Step 4/4: Running initial intelligence pipeline...")
        from app.workers.task_runner import run_daily_pipeline_sync

        pipeline_result = run_daily_pipeline_sync()
    else:
        logger.info("Step 4/4: Skipping initial pipeline (run_pipeline=%s, DEMO_MODE=%s)", run_pipeline, settings.DEMO_MODE)

    summary = {
        "ingest": ingest_counts,
        "logistics": logistics_counts,
        "pipeline": pipeline_result,
    }
    logger.info("Bootstrap complete: %s", summary)
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Bootstrap an empty Sunehri database.")
    parser.add_argument("--skip-pipeline", action="store_true", help="Skip initial ML/economics pipeline run.")
    args = parser.parse_args()
    bootstrap(run_pipeline=not args.skip_pipeline)


if __name__ == "__main__":
    main()
