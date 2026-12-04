"""Add data_source provenance columns, upsert unique constraints, and time/spatial indexes.

Revision ID: 0005_pipeline_schema
Revises: 0004_notification_idempotency
Create Date: 2026-12-04
"""
from alembic import op

revision = "0005_pipeline_schema"
down_revision = "0004_notification_idempotency"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 1. Provenance columns (data_source) and pipeline metadata columns
    op.execute("""
        ALTER TABLE villages
            ADD COLUMN IF NOT EXISTS data_source TEXT NOT NULL DEFAULT 'satellite',
            ADD COLUMN IF NOT EXISTS total_area_ha NUMERIC;

        ALTER TABLE forecasts
            ADD COLUMN IF NOT EXISTS data_source TEXT NOT NULL DEFAULT 'model';
        UPDATE forecasts SET model_version = 'unknown' WHERE model_version IS NULL;
        ALTER TABLE forecasts
            ALTER COLUMN model_version SET DEFAULT 'unknown',
            ALTER COLUMN model_version SET NOT NULL;

        ALTER TABLE decisions
            ADD COLUMN IF NOT EXISTS data_source TEXT NOT NULL DEFAULT 'model';

        ALTER TABLE burn_events
            ADD COLUMN IF NOT EXISTS data_source TEXT NOT NULL DEFAULT 'satellite';

        ALTER TABLE matches
            ADD COLUMN IF NOT EXISTS data_source TEXT NOT NULL DEFAULT 'simulated';

        ALTER TABLE buyers
            ADD COLUMN IF NOT EXISTS data_source TEXT NOT NULL DEFAULT 'simulated';

        ALTER TABLE machines
            ADD COLUMN IF NOT EXISTS data_source TEXT NOT NULL DEFAULT 'simulated';

        ALTER TABLE trucks
            ADD COLUMN IF NOT EXISTS data_source TEXT NOT NULL DEFAULT 'simulated';

        ALTER TABLE fire_detections
            ADD COLUMN IF NOT EXISTS detection_id TEXT;

        ALTER TABLE burn_scars
            ADD COLUMN IF NOT EXISTS pre_nbr_mean NUMERIC,
            ADD COLUMN IF NOT EXISTS post_nbr_mean NUMERIC,
            ADD COLUMN IF NOT EXISTS dnbr_mean NUMERIC,
            ADD COLUMN IF NOT EXISTS burn_coverage_pct NUMERIC,
            ADD COLUMN IF NOT EXISTS evidence_tier TEXT,
            ADD COLUMN IF NOT EXISTS observation_type TEXT,
            ADD COLUMN IF NOT EXISTS data_source TEXT NOT NULL DEFAULT 'satellite';
    """)

    # 2. Unique constraints / indexes for idempotent upserts
    op.execute("""
        CREATE UNIQUE INDEX IF NOT EXISTS uq_forecasts_village_season_model
            ON forecasts (village_id, season, model_version);

        CREATE UNIQUE INDEX IF NOT EXISTS uq_decisions_village_forecast
            ON decisions (village_id, forecast_id)
            WHERE forecast_id IS NOT NULL;

        CREATE UNIQUE INDEX IF NOT EXISTS uq_burn_events_natural
            ON burn_events (village_id, detected_on, COALESCE(source, 'unknown'));

        CREATE UNIQUE INDEX IF NOT EXISTS uq_burn_scars_village_date
            ON burn_scars (village_id, detected_on);

        CREATE UNIQUE INDEX IF NOT EXISTS uq_fire_detections_detection_id
            ON fire_detections (detection_id)
            WHERE detection_id IS NOT NULL;
    """)

    # 3. Time and lookup indexes
    op.execute("""
        CREATE INDEX IF NOT EXISTS idx_ndvi_village_date
            ON ndvi_observations (village_id, obs_date);

        CREATE INDEX IF NOT EXISTS idx_weather_village_date
            ON weather_observations (village_id, obs_date);

        CREATE INDEX IF NOT EXISTS idx_fire_village_time
            ON fire_detections (village_id, acq_datetime);

        CREATE INDEX IF NOT EXISTS idx_burn_village_date
            ON burn_events (village_id, detected_on);

        CREATE INDEX IF NOT EXISTS idx_burn_scars_village_date
            ON burn_scars (village_id, detected_on);

        CREATE INDEX IF NOT EXISTS idx_forecasts_village_season
            ON forecasts (village_id, season, generated_at DESC);
    """)


def downgrade() -> None:
    op.execute("""
        DROP INDEX IF EXISTS idx_forecasts_village_season;
        DROP INDEX IF EXISTS idx_burn_scars_village_date;
        DROP INDEX IF EXISTS idx_burn_village_date;
        DROP INDEX IF EXISTS idx_fire_village_time;
        DROP INDEX IF EXISTS idx_weather_village_date;
        DROP INDEX IF EXISTS idx_ndvi_village_date;

        DROP INDEX IF EXISTS uq_fire_detections_detection_id;
        DROP INDEX IF EXISTS uq_burn_scars_village_date;
        DROP INDEX IF EXISTS uq_burn_events_natural;
        DROP INDEX IF EXISTS uq_decisions_village_forecast;
        DROP INDEX IF EXISTS uq_forecasts_village_season_model;

        ALTER TABLE burn_scars
            DROP COLUMN IF EXISTS data_source,
            DROP COLUMN IF EXISTS observation_type,
            DROP COLUMN IF EXISTS evidence_tier,
            DROP COLUMN IF EXISTS burn_coverage_pct,
            DROP COLUMN IF EXISTS dnbr_mean,
            DROP COLUMN IF EXISTS post_nbr_mean,
            DROP COLUMN IF EXISTS pre_nbr_mean;

        ALTER TABLE fire_detections DROP COLUMN IF EXISTS detection_id;
        ALTER TABLE trucks DROP COLUMN IF EXISTS data_source;
        ALTER TABLE machines DROP COLUMN IF EXISTS data_source;
        ALTER TABLE buyers DROP COLUMN IF EXISTS data_source;
        ALTER TABLE matches DROP COLUMN IF EXISTS data_source;
        ALTER TABLE burn_events DROP COLUMN IF EXISTS data_source;
        ALTER TABLE decisions DROP COLUMN IF EXISTS data_source;
        ALTER TABLE forecasts ALTER COLUMN model_version DROP NOT NULL;
        ALTER TABLE forecasts DROP COLUMN IF EXISTS data_source;
        ALTER TABLE villages
            DROP COLUMN IF EXISTS total_area_ha,
            DROP COLUMN IF EXISTS data_source;
    """)
