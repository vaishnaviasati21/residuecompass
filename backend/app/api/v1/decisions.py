"""
Decision endpoints.
  GET  /villages/{village_id}/decision  – latest recommendation
  POST /decisions/simulate              – what-if calculator delegated to residue_compass_economics
"""
from fastapi import APIRouter, Body

from app.adapters.economics import get_decision_provider
from app.core.deps import FarmerUser
from app.core.errors import forbidden, not_found
from app.schemas.decision import Decision, SimulateAssumptions
from app.services import queries

router = APIRouter(tags=["decision"])


@router.get("/villages/{village_id}/decision", response_model=Decision)
def get_decision(
    village_id: str,
    _user: FarmerUser,
):
    """Return the latest saved decision for a village (farmer scoped)."""
    if _user.get("role") == "farmer" and _user.get("village_id") != village_id:
        raise forbidden()
    data = queries.get_decision(village_id)
    if data is None:
        raise not_found("decision", "village_id")
    return data


@router.post("/decisions/simulate", response_model=Decision, tags=["decision"])
def simulate_decision(
    village_id: str,
    _user: FarmerUser,
    assumptions: SimulateAssumptions = Body(
        ...,
        examples=[{
            "fertilizer_value_per_tonne": 640,
            "baling_cost_per_tonne": 750,
            "transport_cost_per_tonne_per_km": 5.5,
            "distance_km": 25,
            "diesel_price_per_litre": 90,
        }],
    ),
):
    """
    What-if calculator. Delegates to residue_compass_economics.service.run_what_if
    so there is a single economics definition across the entire platform.
    NOT saved to the database.
    """
    if _user.get("role") == "farmer" and _user.get("village_id") != village_id:
        raise forbidden()

    base = queries.get_decision(village_id)
    if base is None:
        raise not_found("decision", "village_id")

    forecast = queries.get_forecast(village_id)
    if forecast is None:
        forecast = {
            "village_id": village_id,
            "village_name": village_id,
            "harvest": {"expected_date": "2025-10-28", "latest_date": "2025-11-12"},
            "straw": {"expected_tonnes": 100.0, "low_tonnes": 85.0, "high_tonnes": 115.0},
            "confidence": base.get("confidence", {"tag": "MEDIUM", "reasons": []}),
            "data_source": base.get("data_source", "model"),
        }

    offered_price = float(base["per_tonne_inr"]["sell"]["gain"])
    provider = get_decision_provider()
    return provider.simulate(
        forecast=forecast,
        base_assumptions=base.get("assumptions", {}),
        overrides=assumptions.model_dump(exclude_none=True),
        offered_price=offered_price,
    )
