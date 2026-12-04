from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel


class BuyerRef(BaseModel):
    id: str
    name: str
    type: Literal["POWER", "PELLET", "BIOGAS", "OTHER"]
    distance_km: float


class IdRef(BaseModel):
    id: str


FulfilmentStage = Literal["assigned", "baled", "in_transit", "delivered"]


class Match(BaseModel):
    match_id: str
    village_id: str
    status: Literal["PROPOSED", "CONFIRMED", "COMPLETED", "CANCELLED"]
    fulfilment_stage: FulfilmentStage = "assigned"
    tonnes: float
    buyer: BuyerRef
    baler: IdRef
    truck: IdRef
    pickup_date: date
    price_per_tonne_inr: float
    net_to_farmers_inr: float
    saving_vs_burning_note: str
    data_source: str = "simulated"
    created_at: datetime


class MatchStageUpdateRequest(BaseModel):
    fulfilment_stage: FulfilmentStage


class MatchSummary(BaseModel):
    total_matches: int
    total_tonnes: float
    by_status: dict[str, int]
    by_stage: dict[str, int]


class BuyerCapacityItem(BaseModel):
    buyer_id: str
    name: str
    type: str
    capacity_t_per_day: float
    matched_tonnes: float
    confirmed_tonnes: float
    utilisation_pct: float
    data_source: str = "simulated"
