"""Add burn event review workflow columns and match fulfilment_stage tracking.

Revision ID: 0006_burn_review_match_stage
Revises: 0005_pipeline_schema
Create Date: 2026-12-04
"""
from alembic import op

revision = "0006_burn_review_match_stage"
down_revision = "0005_pipeline_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        ALTER TABLE burn_events
            ADD COLUMN IF NOT EXISTS review_status TEXT NOT NULL DEFAULT 'pending',
            ADD COLUMN IF NOT EXISTS reviewed_by INTEGER REFERENCES users(id),
            ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS review_notes TEXT;

        ALTER TABLE burn_events
            DROP CONSTRAINT IF EXISTS chk_burn_review_status;
        ALTER TABLE burn_events
            ADD CONSTRAINT chk_burn_review_status
            CHECK (review_status IN ('pending','reviewed_controlled','field_team_dispatched','flagged','false_positive'));

        ALTER TABLE matches
            ADD COLUMN IF NOT EXISTS fulfilment_stage TEXT NOT NULL DEFAULT 'assigned',
            ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

        ALTER TABLE matches
            DROP CONSTRAINT IF EXISTS chk_match_fulfilment_stage;
        ALTER TABLE matches
            ADD CONSTRAINT chk_match_fulfilment_stage
            CHECK (fulfilment_stage IN ('assigned','baled','in_transit','delivered'));
    """)


def downgrade() -> None:
    op.execute("""
        ALTER TABLE matches
            DROP CONSTRAINT IF EXISTS chk_match_fulfilment_stage,
            DROP COLUMN IF EXISTS updated_at,
            DROP COLUMN IF EXISTS fulfilment_stage;

        ALTER TABLE burn_events
            DROP CONSTRAINT IF EXISTS chk_burn_review_status,
            DROP COLUMN IF EXISTS review_notes,
            DROP COLUMN IF EXISTS reviewed_at,
            DROP COLUMN IF EXISTS reviewed_by,
            DROP COLUMN IF EXISTS review_status;
    """)
