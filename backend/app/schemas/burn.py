from datetime import date, datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field
from app.schemas.common import ConfidenceTag, ObservationWindow, Point


class Evidence(BaseModel):
    fire_points: int
    burn_scar_detected: bool
    burn_area_ha: float


ReviewStatus = Literal[
    "pending",
    "reviewed_controlled",
    "field_team_dispatched",
    "flagged",
    "false_positive",
]


class BurnEvent(BaseModel):
    event_id: str
    village_id: str
    location: Point
    detected_on: date
    confidence: ConfidenceTag
    evidence: Evidence
    source: str
    data_source: str = "satellite"
    review_status: ReviewStatus = "pending"
    reviewed_by: Optional[int] = None
    reviewed_at: Optional[datetime] = None
    review_notes: Optional[str] = None
    in_active_window: Optional[bool] = None


class BurnReviewRequest(BaseModel):
    review_status: Literal[
        "reviewed_controlled",
        "field_team_dispatched",
        "flagged",
        "false_positive",
    ]
    review_notes: Optional[str] = Field(None, max_length=1000)


class BurnSummary(BaseModel):
    total_events: int
    by_confidence: dict[str, int]
    by_review_status: dict[str, int]
    as_of: Optional[date] = None
    active_window_events: int = 0
    earlier_season_events: int = 0
    observation_window: Optional[ObservationWindow] = None
