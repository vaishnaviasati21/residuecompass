"""Burn events router – listing, summary counts, and officer review workflow."""
from __future__ import annotations

from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import CurrentUser, OfficerUser
from app.core.errors import forbidden, not_found
from app.schemas.burn import BurnEvent, BurnReviewRequest, BurnSummary
from app.services import queries
from app.services.audit import log_action

router = APIRouter(tags=["burn-events"])


@router.get("/burn-events", response_model=List[BurnEvent])
def list_burn_events(
    _user: CurrentUser,
    village_id: Optional[str] = None,
    confidence: Optional[str] = None,
    review_status: Optional[str] = None,
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    as_of: Optional[date] = None,
):
    if _user.get("role") == "farmer":
        own_village = _user.get("village_id")
        if village_id and village_id != own_village:
            raise forbidden("Farmers can only view burn events for their own village.")
        village_id = own_village
    return queries.list_burn_events(
        village_id=village_id,
        confidence=confidence.upper() if confidence else None,
        review_status=review_status,
        limit=limit,
        offset=offset,
        as_of=as_of,
    )


@router.get("/burn-events/summary", response_model=BurnSummary)
def burn_events_summary(
    _user: CurrentUser,
    village_id: Optional[str] = None,
    as_of: Optional[date] = None,
):
    if _user.get("role") == "farmer":
        own_village = _user.get("village_id")
        if village_id and village_id != own_village:
            raise forbidden("Farmers can only view burn summary for their own village.")
        village_id = own_village
    return queries.get_burn_summary(village_id=village_id, as_of=as_of)


@router.post("/burn-events/{event_id}/review", response_model=BurnEvent)
def review_burn_event(
    event_id: str,
    body: BurnReviewRequest,
    _user: OfficerUser,
    db: Session = Depends(get_db),
):
    with db.connection() as conn:
        row = conn.execute(
            text("""
                UPDATE burn_events
                   SET review_status = :status,
                       reviewed_by   = :uid,
                       reviewed_at   = NOW(),
                       review_notes  = :notes
                 WHERE event_id = :eid
                RETURNING event_id, village_id, ST_X(geom) AS lon, ST_Y(geom) AS lat,
                          detected_on, confidence_tag, evidence, source, data_source,
                          review_status, reviewed_by, reviewed_at, review_notes
            """),
            {
                "status": body.review_status,
                "uid": int(_user["sub"]),
                "notes": body.review_notes,
                "eid": event_id,
            },
        ).mappings().first()
        if row is None:
            raise not_found("burn_event", "event_id")
        conn.commit()
    log_action(
        user_id=int(_user["sub"]),
        action=f"burn_event.{body.review_status}",
        entity="burn_event",
        entity_id=event_id,
        details={"review_notes": body.review_notes},
    )

    import json
    ev = row["evidence"]
    if isinstance(ev, str):
        ev = json.loads(ev)
    return {
        "event_id": row["event_id"],
        "village_id": row["village_id"],
        "location": {"type": "Point", "coordinates": [row["lon"], row["lat"]]},
        "detected_on": row["detected_on"],
        "confidence": row["confidence_tag"],
        "evidence": ev or {},
        "source": row["source"],
        "data_source": row.get("data_source", "satellite"),
        "review_status": row["review_status"],
        "reviewed_by": row["reviewed_by"],
        "reviewed_at": row["reviewed_at"],
        "review_notes": row["review_notes"],
    }
