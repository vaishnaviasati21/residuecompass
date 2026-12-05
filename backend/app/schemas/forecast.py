from datetime import date, datetime
from typing import Any, List, Literal, Optional
from pydantic import BaseModel
from app.schemas.common import ObservationWindow


class Harvest(BaseModel):
    expected_date: date
    earliest_date: date
    latest_date: date


class Straw(BaseModel):
    paddy_area_ha: float
    expected_tonnes: float
    low_tonnes: float
    high_tonnes: float


class Confidence(BaseModel):
    tag: Literal["LOW", "MEDIUM", "HIGH"]
    reasons: List[str]


class Forecast(BaseModel):
    village_id: str
    village_name: str
    district: str
    season: str
    harvest: Harvest
    straw: Straw
    confidence: Confidence
    model_version: str
    data_source: str = "model"
    generated_at: datetime
    as_of: Optional[date] = None
    harvest_status: Optional[str] = None
    days_to_harvest: Optional[int] = None
    days_left_to_sow: Optional[int] = None
    active_ndvi: Optional[dict[str, Any]] = None
    daily_weather: Optional[dict[str, Any]] = None
    observation_window: Optional[ObservationWindow] = None
