from datetime import date
from pydantic import BaseModel


class DashboardSummary(BaseModel):
    villages_monitored: int
    tonnes_expected: float
    tonnes_matched: float
    burn_free_share: float
    high_risk_count: int
    role_scope: str
    data_provenance_note: str


class HarvestTimelineWeek(BaseModel):
    harvest_week: date
    village_count: int
    straw_tonnes_expected: float


class ProvenanceSource(BaseModel):
    name: str
    category: str
    period: str
    is_simulated: bool
    limitations: str


class ProvenanceResponse(BaseModel):
    platform: str = "Sunehri"
    pilot_scope: str = "Sangrur (585 villages) and Tarn Taran (493 villages), Punjab — 1,078 villages"
    ground_truth_warning: str
    sources: list[ProvenanceSource]
