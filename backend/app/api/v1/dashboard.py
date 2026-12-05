"""Dashboard analytics router – role-scoped KPI summary and harvest timeline."""
from __future__ import annotations

from datetime import date
from typing import Optional

from fastapi import APIRouter

from app.core.deps import CurrentUser
from app.schemas.dashboard import DashboardSummary, HarvestTimelineWeek
from app.services import queries

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummary)
def dashboard_summary(_user: CurrentUser, as_of: Optional[date] = None):
    return queries.get_dashboard_summary(
        role=_user.get("role", "farmer"),
        village_id=_user.get("village_id"),
        buyer_id=_user.get("buyer_id"),
        as_of=as_of,
    )


@router.get("/harvest-timeline", response_model=list[HarvestTimelineWeek])
def dashboard_harvest_timeline(_user: CurrentUser):
    return queries.get_harvest_timeline(
        role=_user.get("role", "farmer"),
        village_id=_user.get("village_id"),
    )
