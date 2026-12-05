from datetime import date
from typing import List, Literal
from pydantic import BaseModel

ConfidenceTag = Literal["LOW", "MEDIUM", "HIGH"]


class Point(BaseModel):
    type: Literal["Point"]
    coordinates: List[float]


class ObservationWindow(BaseModel):
    window_start: date
    window_end: date
    satellite_pass_date: date
    day_in_window: int
    cadence_days: int = 5
