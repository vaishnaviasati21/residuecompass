"""Villages router – list, GeoJSON map layer, detail, NDVI & weather time series."""
from __future__ import annotations

import hashlib
import json
from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Query, Request, Response

from app.core.deps import CurrentUser
from app.core.errors import bad_request, forbidden, not_found
from app.schemas.village import NdviPoint, VillageGeoJsonResponse, VillageSummary, WeatherPoint
from app.services import queries

router = APIRouter(tags=["villages"])


@router.get("/villages", response_model=List[VillageSummary])
def list_villages(
    _user: CurrentUser,
    district: Optional[str] = None,
    status: Optional[str] = None,
    confidence: Optional[str] = None,
    bbox: Optional[str] = None,
    search: Optional[str] = None,
    sort_by: str = Query("village_id", pattern="^(village_id|village_name|paddy_area_ha|expected_harvest_date|expected_straw_tonnes)$"),
    sort_dir: str = Query("asc", pattern="^(asc|desc)$"),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    as_of: Optional[date] = None,
):
    own_village = _user.get("village_id") if _user.get("role") == "farmer" else None
    try:
        return queries.list_villages(
            district=district,
            status=status,
            confidence=confidence,
            bbox=bbox,
            search=search,
            sort_by=sort_by,
            sort_dir=sort_dir,
            limit=limit,
            offset=offset,
            village_id=own_village,
            as_of=as_of,
        )
    except ValueError as exc:
        raise bad_request("INVALID_BBOX", str(exc), "bbox")


@router.get("/villages/geojson", response_model=VillageGeoJsonResponse)
def villages_geojson(
    request: Request,
    response: Response,
    _user: CurrentUser,
    district: Optional[str] = None,
    bbox: Optional[str] = None,
    as_of: Optional[date] = None,
):
    own_village = _user.get("village_id") if _user.get("role") == "farmer" else None
    try:
        payload = queries.get_villages_geojson(district=district, bbox=bbox, village_id=own_village, as_of=as_of)
    except ValueError as exc:
        raise bad_request("INVALID_BBOX", str(exc), "bbox")

    etag = f'"{hashlib.sha256(json.dumps(payload, sort_keys=True, default=str).encode()).hexdigest()[:16]}"'
    response.headers["ETag"] = etag
    response.headers["Cache-Control"] = "public, max-age=300"
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers={"ETag": etag, "Cache-Control": "public, max-age=300"})
    return payload


@router.get("/villages/{village_id}", response_model=VillageSummary)
def get_village(
    village_id: str,
    _user: CurrentUser,
    as_of: Optional[date] = None,
):
    if _user.get("role") == "farmer" and _user.get("village_id") != village_id:
        raise forbidden("Farmers can only access their own village.")
    v = queries.get_village(village_id, as_of=as_of)
    if v is None:
        raise not_found("village", "village_id")
    return v


@router.get("/villages/{village_id}/ndvi-series", response_model=List[NdviPoint])
def get_village_ndvi_series(
    village_id: str,
    _user: CurrentUser,
):
    if _user.get("role") == "farmer" and _user.get("village_id") != village_id:
        raise forbidden("Farmers can only access their own village.")
    if queries.get_village(village_id) is None:
        raise not_found("village", "village_id")
    return queries.get_ndvi_series(village_id)


@router.get("/villages/{village_id}/weather-series", response_model=List[WeatherPoint])
def get_village_weather_series(
    village_id: str,
    _user: CurrentUser,
):
    if _user.get("role") == "farmer" and _user.get("village_id") != village_id:
        raise forbidden("Farmers can only access their own village.")
    if queries.get_village(village_id) is None:
        raise not_found("village", "village_id")
    return queries.get_weather_series(village_id)
