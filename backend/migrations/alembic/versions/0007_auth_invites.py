"""Add invite_codes table for controlled farmer/buyer onboarding.

Revision ID: 0007_auth_invites
Revises: 0006_burn_review_match_stage
Create Date: 2026-12-04
"""
from alembic import op

revision = "0007_auth_invites"
down_revision = "0006_burn_review_match_stage"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE IF NOT EXISTS invite_codes (
            code        TEXT PRIMARY KEY,
            role        TEXT NOT NULL CHECK (role IN ('farmer', 'buyer')),
            village_id  TEXT REFERENCES villages(id),
            buyer_id    TEXT REFERENCES buyers(id),
            created_by  INTEGER REFERENCES users(id),
            expires_at  TIMESTAMPTZ NOT NULL,
            used_at     TIMESTAMPTZ,
            used_by     INTEGER REFERENCES users(id),
            created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_invite_codes_expires ON invite_codes (expires_at);
    """)


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS invite_codes;")
