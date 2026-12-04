"""Background job request / status shapes."""
from datetime import datetime
from typing import Literal
from pydantic import BaseModel


class JobTriggerRequest(BaseModel):
    job: Literal[
        "refresh_forecasts",
        "compute_decisions",
        "run_matching",
        "run_burn_check",
        "daily_pipeline",
        "daily_refresh",
    ]
    village_id: str | None = None   # scope to one village (optional)


class JobStatusResponse(BaseModel):
    run_id: str
    job: str
    status: Literal["queued", "running", "done", "failed", "cancelled"]
    started_at: datetime | None
    finished_at: datetime | None
    result: dict | None
    error: str | None
