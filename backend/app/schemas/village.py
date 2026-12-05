from datetime import date
from typing import Any, Literal, Optional
from pydantic import BaseModel
from app.schemas.common import ConfidenceTag, ObservationWindow, Point


class VillageSummary(BaseModel):
    village_id: str
    village_name: str
    district: str
    centroid: Point
    paddy_area_ha: float
    harvest_status: Literal["GROWING", "READY_SOON", "HARVESTED"]
    expected_harvest_date: Optional[date] = None
    expected_straw_tonnes: Optional[float] = None
    confidence: Optional[ConfidenceTag] = None
    as_of: Optional[date] = None
    days_to_harvest: Optional[int] = None
    days_left_to_sow: Optional[int] = None
    ndvi_mean: Optional[float] = None
    ndvi_obs_date: Optional[date] = None
    observation_window: Optional[ObservationWindow] = None


class NdviPoint(BaseModel):
    obs_date: date
    ndvi_mean: Optional[float] = None
    ndvi_median: Optional[float] = None
    quality_flag: Optional[str] = None


class WeatherPoint(BaseModel):
    obs_date: date
    rain_mm: Optional[float] = None
    temp_max_c: Optional[float] = None
    temp_min_c: Optional[float] = None
    source: Optional[str] = None


class VillageGeoJsonResponse(BaseModel):
    type: Literal["FeatureCollection"] = "FeatureCollection"
    features: list[dict[str, Any]]
    as_of: Optional[date] = None
    observation_window: Optional[ObservationWindow] = None
