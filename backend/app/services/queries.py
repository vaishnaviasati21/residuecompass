"""
Database query service for Sunehri API.
Every function returns plain dicts (no ORM objects) so routers can pass them
directly to Pydantic response_model serialisation.
"""
from __future__ import annotations

import json
from typing import Any, Optional

from sqlalchemy import text

from app.core.db import engine


def _parse_bbox(bbox: Optional[str]) -> Optional[tuple[float, float, float, float]]:
    if not bbox:
        return None
    parts = [float(x.strip()) for x in bbox.split(",")]
    if len(parts) != 4:
        raise ValueError("bbox must be 'min_lon,min_lat,max_lon,max_lat'")
    return parts[0], parts[1], parts[2], parts[3]


# ── Villages ──────────────────────────────────────────────────────────────

def _village_row_to_dict(r: Any) -> dict[str, Any]:
    return {
        "village_id": r["village_id"],
        "village_name": r["village_name"],
        "district": r["district"],
        "centroid": {"type": "Point", "coordinates": [r["lon"], r["lat"]]},
        "paddy_area_ha": float(r["paddy_area_ha"] or 0.0),
        "harvest_status": r["harvest_status"] or "GROWING",
        "expected_harvest_date": r["harvest_expected"],
        "expected_straw_tonnes": float(r["straw_expected"]) if r["straw_expected"] is not None else None,
        "confidence": r["confidence_tag"],
    }


_VILLAGE_SORT_COLS = {
    "village_id": "sub.village_id",
    "village_name": "sub.village_name",
    "paddy_area_ha": "sub.paddy_area_ha",
    "expected_harvest_date": "sub.harvest_expected",
    "expected_straw_tonnes": "sub.straw_expected",
}


def list_villages(
    district: Optional[str] = None,
    status: Optional[str] = None,
    confidence: Optional[str] = None,
    bbox: Optional[str] = None,
    search: Optional[str] = None,
    sort_by: str = "village_id",
    sort_dir: str = "asc",
    limit: int = 100,
    offset: int = 0,
    village_id: Optional[str] = None,
) -> list[dict[str, Any]]:
    box = _parse_bbox(bbox)
    sort_col = _VILLAGE_SORT_COLS.get(sort_by, "sub.village_id")
    direction = "DESC" if sort_dir.lower() == "desc" else "ASC"
    search_pat = f"%{search.strip()}%" if search and search.strip() else None

    sql = text(f"""
        SELECT * FROM (
            SELECT DISTINCT ON (v.id)
                   v.id AS village_id, v.name AS village_name, d.name AS district,
                   ST_X(v.centroid) AS lon, ST_Y(v.centroid) AS lat,
                   v.paddy_area_ha, f.harvest_status, f.harvest_expected,
                   f.straw_expected, f.confidence_tag
            FROM villages v
            JOIN districts d ON d.id = v.district_id
            LEFT JOIN forecasts f ON f.village_id = v.id
            WHERE (CAST(:vid      AS text) IS NULL OR v.id = CAST(:vid AS text))
              AND (CAST(:district AS text) IS NULL OR lower(d.name) = lower(CAST(:district AS text)))
              AND (CAST(:search   AS text) IS NULL OR v.name ILIKE CAST(:search AS text) OR v.id ILIKE CAST(:search AS text))
              AND (:has_bbox IS FALSE OR ST_Intersects(v.geom, ST_MakeEnvelope(:minx, :miny, :maxx, :maxy, 4326)))
            ORDER BY v.id, f.generated_at DESC, f.id DESC NULLS LAST
        ) sub
        WHERE (CAST(:status AS text) IS NULL OR sub.harvest_status = CAST(:status AS text))
          AND (CAST(:conf   AS text) IS NULL OR sub.confidence_tag = CAST(:conf AS text))
        ORDER BY {sort_col} {direction} NULLS LAST
        LIMIT :limit OFFSET :offset
    """)
    params = {
        "vid": village_id,
        "district": district,
        "status": status.upper() if status else None,
        "conf": confidence.upper() if confidence else None,
        "search": search_pat,
        "has_bbox": box is not None,
        "minx": box[0] if box else 0.0,
        "miny": box[1] if box else 0.0,
        "maxx": box[2] if box else 0.0,
        "maxy": box[3] if box else 0.0,
        "limit": limit,
        "offset": offset,
    }
    with engine.connect() as conn:
        rows = conn.execute(sql, params).mappings().all()
    return [_village_row_to_dict(r) for r in rows]


def get_village(village_id: str) -> Optional[dict[str, Any]]:
    sql = text("""
        SELECT DISTINCT ON (v.id)
               v.id AS village_id, v.name AS village_name, d.name AS district,
               ST_X(v.centroid) AS lon, ST_Y(v.centroid) AS lat,
               v.paddy_area_ha, f.harvest_status, f.harvest_expected,
               f.straw_expected, f.confidence_tag
        FROM villages v
        JOIN districts d ON d.id = v.district_id
        LEFT JOIN forecasts f ON f.village_id = v.id
        WHERE v.id = :vid
        ORDER BY v.id, f.generated_at DESC, f.id DESC NULLS LAST
    """)
    with engine.connect() as conn:
        r = conn.execute(sql, {"vid": village_id}).mappings().first()
    return _village_row_to_dict(r) if r else None


def get_villages_geojson(
    district: Optional[str] = None,
    bbox: Optional[str] = None,
    village_id: Optional[str] = None,
) -> dict[str, Any]:
    box = _parse_bbox(bbox)
    sql = text("""
        SELECT DISTINCT ON (v.id)
               v.id AS village_id, v.name AS village_name, d.name AS district,
               v.paddy_area_ha,
               ST_AsGeoJSON(ST_SimplifyPreserveTopology(v.geom, 0.0005)) AS geom_json,
               f.harvest_status, f.harvest_expected, f.straw_expected, f.confidence_tag
        FROM villages v
        JOIN districts d ON d.id = v.district_id
        LEFT JOIN forecasts f ON f.village_id = v.id
        WHERE (CAST(:vid      AS text) IS NULL OR v.id = CAST(:vid AS text))
          AND (CAST(:district AS text) IS NULL OR lower(d.name) = lower(CAST(:district AS text)))
          AND (:has_bbox IS FALSE OR ST_Intersects(v.geom, ST_MakeEnvelope(:minx, :miny, :maxx, :maxy, 4326)))
        ORDER BY v.id, f.generated_at DESC, f.id DESC NULLS LAST
    """)
    params = {
        "vid": village_id,
        "district": district,
        "has_bbox": box is not None,
        "minx": box[0] if box else 0.0,
        "miny": box[1] if box else 0.0,
        "maxx": box[2] if box else 0.0,
        "maxy": box[3] if box else 0.0,
    }
    with engine.connect() as conn:
        rows = conn.execute(sql, params).mappings().all()

    features = []
    for r in rows:
        geom = json.loads(r["geom_json"]) if r["geom_json"] else None
        features.append({
            "type": "Feature",
            "geometry": geom,
            "properties": {
                "village_id": r["village_id"],
                "village_name": r["village_name"],
                "district": r["district"],
                "paddy_area_ha": float(r["paddy_area_ha"] or 0.0),
                "harvest_status": r["harvest_status"] or "GROWING",
                "expected_harvest_date": str(r["harvest_expected"]) if r["harvest_expected"] else None,
                "expected_straw_tonnes": float(r["straw_expected"]) if r["straw_expected"] is not None else None,
                "confidence": r["confidence_tag"],
            },
        })
    return {"type": "FeatureCollection", "features": features}


def get_ndvi_series(village_id: str) -> list[dict[str, Any]]:
    sql = text("""
        SELECT obs_date, ndvi_mean, ndvi_median, quality_flag
        FROM ndvi_observations
        WHERE village_id = :vid
        ORDER BY obs_date ASC
    """)
    with engine.connect() as conn:
        rows = conn.execute(sql, {"vid": village_id}).mappings().all()
    return [
        {
            "obs_date": r["obs_date"],
            "ndvi_mean": float(r["ndvi_mean"]) if r["ndvi_mean"] is not None else None,
            "ndvi_median": float(r["ndvi_median"]) if r["ndvi_median"] is not None else None,
            "quality_flag": r["quality_flag"],
        }
        for r in rows
    ]


def get_weather_series(village_id: str) -> list[dict[str, Any]]:
    sql = text("""
        SELECT obs_date, rain_mm, temp_max_c, temp_min_c, source
        FROM weather_observations
        WHERE village_id = :vid
        ORDER BY obs_date ASC
    """)
    with engine.connect() as conn:
        rows = conn.execute(sql, {"vid": village_id}).mappings().all()
    return [
        {
            "obs_date": r["obs_date"],
            "rain_mm": float(r["rain_mm"]) if r["rain_mm"] is not None else None,
            "temp_max_c": float(r["temp_max_c"]) if r["temp_max_c"] is not None else None,
            "temp_min_c": float(r["temp_min_c"]) if r["temp_min_c"] is not None else None,
            "source": r["source"],
        }
        for r in rows
    ]


# ── Forecasts ─────────────────────────────────────────────────────────────

def get_forecast(village_id: str) -> Optional[dict[str, Any]]:
    sql = text("""
        SELECT f.*, v.name AS village_name, d.name AS district
        FROM forecasts f
        JOIN villages v ON v.id = f.village_id
        JOIN districts d ON d.id = v.district_id
        WHERE f.village_id = :vid
        ORDER BY f.generated_at DESC, f.id DESC
        LIMIT 1
    """)
    with engine.connect() as conn:
        r = conn.execute(sql, {"vid": village_id}).mappings().first()
    if r is None:
        return None
    reasons = r["reasons"]
    if isinstance(reasons, str):
        reasons = json.loads(reasons)
    return {
        "village_id": r["village_id"],
        "village_name": r["village_name"],
        "district": r["district"],
        "season": r["season"],
        "harvest": {
            "expected_date": r["harvest_expected"],
            "earliest_date": r["harvest_earliest"],
            "latest_date": r["harvest_latest"],
        },
        "straw": {
            "paddy_area_ha": float(r["paddy_area_ha"] or 0.0),
            "expected_tonnes": float(r["straw_expected"]),
            "low_tonnes": float(r["straw_low"]) if r["straw_low"] is not None else float(r["straw_expected"]),
            "high_tonnes": float(r["straw_high"]) if r["straw_high"] is not None else float(r["straw_expected"]),
        },
        "confidence": {"tag": r["confidence_tag"], "reasons": reasons or []},
        "model_version": r["model_version"],
        "data_source": r.get("data_source", "model"),
        "generated_at": r["generated_at"],
    }


# ── Decisions ─────────────────────────────────────────────────────────────

def get_decision(village_id: str) -> Optional[dict[str, Any]]:
    sql = text("""
        SELECT * FROM decisions
        WHERE village_id = :vid
        ORDER BY generated_at DESC, id DESC
        LIMIT 1
    """)
    with engine.connect() as conn:
        r = conn.execute(sql, {"vid": village_id}).mappings().first()
    if r is None:
        return None

    def _j(v: Any) -> Any:
        return json.loads(v) if isinstance(v, str) else (v or {})

    return {
        "village_id": r["village_id"],
        "per_tonne_inr": _j(r["per_tonne"]),
        "best_option": r["best_option"],
        "break_even_price_per_tonne_inr": float(r["break_even_price"]),
        "price_range_inr": {"low": float(r["price_low"] or 0.0), "high": float(r["price_high"] or 0.0)},
        "assumptions": _j(r["assumptions"]),
        "confidence": {"tag": r["confidence_tag"], "reasons": _j(r["confidence_reasons"]) or []},
        "data_source": r.get("data_source", "model"),
        "generated_at": r["generated_at"],
    }


# ── Matches ───────────────────────────────────────────────────────────────

def list_matches(
    status: Optional[str] = None,
    village_id: Optional[str] = None,
    buyer_id: Optional[str] = None,
    match_id: Optional[str] = None,
    limit: int = 100,
    offset: int = 0,
) -> list[dict[str, Any]]:
    sql = text("""
        SELECT m.match_id, m.village_id, m.status, m.fulfilment_stage,
               m.tonnes, m.pickup_date,
               m.price_per_tonne_inr, m.net_to_farmers_inr, m.created_at,
               m.baler_id, m.truck_id, m.data_source,
               b.id AS buyer_id, b.name AS buyer_name, b.type AS buyer_type,
               round((ST_Distance(b.geom::geography, v.centroid::geography) / 1000)::numeric, 1)
                 AS distance_km
        FROM matches m
        JOIN buyers b ON b.id = m.buyer_id
        JOIN villages v ON v.id = m.village_id
        WHERE (CAST(:status   AS text) IS NULL OR m.status     = CAST(:status   AS text))
          AND (CAST(:vid      AS text) IS NULL OR m.village_id = CAST(:vid      AS text))
          AND (CAST(:bid      AS text) IS NULL OR m.buyer_id   = CAST(:bid      AS text))
          AND (CAST(:mid      AS text) IS NULL OR m.match_id   = CAST(:mid      AS text))
        ORDER BY m.created_at DESC, m.match_id
        LIMIT :limit OFFSET :offset
    """)
    with engine.connect() as conn:
        rows = conn.execute(sql, {
            "status": status, "vid": village_id,
            "bid": buyer_id, "mid": match_id,
            "limit": limit, "offset": offset,
        }).mappings().all()
    return [
        {
            "match_id": r["match_id"],
            "village_id": r["village_id"],
            "status": r["status"],
            "fulfilment_stage": r.get("fulfilment_stage") or "assigned",
            "tonnes": float(r["tonnes"]),
            "buyer": {
                "id": r["buyer_id"], "name": r["buyer_name"],
                "type": r["buyer_type"], "distance_km": float(r["distance_km"] or 0.0),
            },
            "baler": {"id": r["baler_id"]},
            "truck": {"id": r["truck_id"]},
            "pickup_date": r["pickup_date"],
            "price_per_tonne_inr": float(r["price_per_tonne_inr"]),
            "net_to_farmers_inr": float(r["net_to_farmers_inr"] or 0.0),
            "saving_vs_burning_note": "Estimate, to be measured in the pilot",
            "data_source": r.get("data_source", "simulated"),
            "created_at": r["created_at"],
        }
        for r in rows
    ]


def get_match_summary(village_id: Optional[str] = None, buyer_id: Optional[str] = None) -> dict[str, Any]:
    sql = text("""
        SELECT status, fulfilment_stage, COUNT(*) AS cnt, COALESCE(SUM(tonnes), 0) AS tonnes
        FROM matches
        WHERE (CAST(:vid AS text) IS NULL OR village_id = CAST(:vid AS text))
          AND (CAST(:bid AS text) IS NULL OR buyer_id   = CAST(:bid AS text))
        GROUP BY status, fulfilment_stage
    """)
    with engine.connect() as conn:
        rows = conn.execute(sql, {"vid": village_id, "bid": buyer_id}).mappings().all()
    by_status: dict[str, int] = {}
    by_stage: dict[str, int] = {}
    total_matches = 0
    total_tonnes = 0.0
    for r in rows:
        cnt = int(r["cnt"])
        total_matches += cnt
        total_tonnes += float(r["tonnes"])
        by_status[r["status"]] = by_status.get(r["status"], 0) + cnt
        stg = r["fulfilment_stage"] or "assigned"
        by_stage[stg] = by_stage.get(stg, 0) + cnt
    return {
        "total_matches": total_matches,
        "total_tonnes": round(total_tonnes, 2),
        "by_status": by_status,
        "by_stage": by_stage,
    }


def get_buyer_capacity(buyer_id: Optional[str] = None) -> list[dict[str, Any]]:
    sql = text("""
        SELECT b.id AS buyer_id, b.name, b.type,
               COALESCE(b.capacity_t_per_day, 0) AS capacity_t_per_day,
               b.data_source,
               COALESCE(SUM(CASE WHEN m.status != 'CANCELLED' THEN m.tonnes ELSE 0 END), 0) AS matched_tonnes,
               COALESCE(SUM(CASE WHEN m.status IN ('CONFIRMED', 'COMPLETED') THEN m.tonnes ELSE 0 END), 0) AS confirmed_tonnes
        FROM buyers b
        LEFT JOIN matches m ON m.buyer_id = b.id
        WHERE (CAST(:bid AS text) IS NULL OR b.id = CAST(:bid AS text))
        GROUP BY b.id, b.name, b.type, b.capacity_t_per_day, b.data_source
        ORDER BY b.name
    """)
    with engine.connect() as conn:
        rows = conn.execute(sql, {"bid": buyer_id}).mappings().all()
    out = []
    for r in rows:
        cap = float(r["capacity_t_per_day"])
        matched = float(r["matched_tonnes"])
        util = round((matched / cap) * 100.0, 1) if cap > 0 else 0.0
        out.append({
            "buyer_id": r["buyer_id"],
            "name": r["name"],
            "type": r["type"],
            "capacity_t_per_day": cap,
            "matched_tonnes": round(matched, 2),
            "confirmed_tonnes": round(float(r["confirmed_tonnes"]), 2),
            "utilisation_pct": util,
            "data_source": r.get("data_source", "simulated"),
        })
    return out


# ── Burn events ───────────────────────────────────────────────────────────

def list_burn_events(
    village_id: Optional[str] = None,
    confidence: Optional[str] = None,
    review_status: Optional[str] = None,
    limit: int = 100,
    offset: int = 0,
) -> list[dict[str, Any]]:
    sql = text("""
        SELECT event_id, village_id, ST_X(geom) AS lon, ST_Y(geom) AS lat,
               detected_on, confidence_tag, evidence, source, data_source,
               review_status, reviewed_by, reviewed_at, review_notes
        FROM burn_events
        WHERE (CAST(:vid  AS text) IS NULL OR village_id     = CAST(:vid  AS text))
          AND (CAST(:conf AS text) IS NULL OR confidence_tag = CAST(:conf AS text))
          AND (CAST(:rst  AS text) IS NULL OR review_status  = CAST(:rst  AS text))
        ORDER BY detected_on DESC, event_id
        LIMIT :limit OFFSET :offset
    """)
    with engine.connect() as conn:
        rows = conn.execute(sql, {
            "vid": village_id,
            "conf": confidence,
            "rst": review_status,
            "limit": limit,
            "offset": offset,
        }).mappings().all()
    return [
        {
            "event_id": r["event_id"],
            "village_id": r["village_id"],
            "location": {"type": "Point", "coordinates": [r["lon"], r["lat"]]},
            "detected_on": r["detected_on"],
            "confidence": r["confidence_tag"],
            "evidence": json.loads(r["evidence"]) if isinstance(r["evidence"], str) else (r["evidence"] or {}),
            "source": r["source"],
            "data_source": r.get("data_source", "satellite"),
            "review_status": r.get("review_status") or "pending",
            "reviewed_by": r.get("reviewed_by"),
            "reviewed_at": r.get("reviewed_at"),
            "review_notes": r.get("review_notes"),
        }
        for r in rows
    ]


def get_burn_summary(village_id: Optional[str] = None) -> dict[str, Any]:
    sql = text("""
        SELECT confidence_tag, review_status, COUNT(*) AS cnt
        FROM burn_events
        WHERE (CAST(:vid AS text) IS NULL OR village_id = CAST(:vid AS text))
        GROUP BY confidence_tag, review_status
    """)
    with engine.connect() as conn:
        rows = conn.execute(sql, {"vid": village_id}).mappings().all()
    by_conf: dict[str, int] = {}
    by_rev: dict[str, int] = {}
    total = 0
    for r in rows:
        cnt = int(r["cnt"])
        total += cnt
        by_conf[r["confidence_tag"]] = by_conf.get(r["confidence_tag"], 0) + cnt
        rs = r["review_status"] or "pending"
        by_rev[rs] = by_rev.get(rs, 0) + cnt
    return {"total_events": total, "by_confidence": by_conf, "by_review_status": by_rev}


# ── Dashboard ─────────────────────────────────────────────────────────────

def get_dashboard_summary(
    role: str,
    village_id: Optional[str] = None,
    buyer_id: Optional[str] = None,
) -> dict[str, Any]:
    vid_filter = village_id if role == "farmer" else None
    bid_filter = buyer_id if role == "buyer" else None

    with engine.connect() as conn:
        v_count = conn.execute(
            text("""
                SELECT COUNT(*) FROM villages
                WHERE (CAST(:vid AS text) IS NULL OR id = CAST(:vid AS text))
            """),
            {"vid": vid_filter},
        ).scalar_one()

        tonnes_expected = conn.execute(
            text("""
                SELECT COALESCE(SUM(sub.straw_expected), 0) FROM (
                    SELECT DISTINCT ON (village_id) straw_expected
                    FROM forecasts
                    WHERE (CAST(:vid AS text) IS NULL OR village_id = CAST(:vid AS text))
                    ORDER BY village_id, generated_at DESC, id DESC
                ) sub
            """),
            {"vid": vid_filter},
        ).scalar_one()

        tonnes_matched = conn.execute(
            text("""
                SELECT COALESCE(SUM(tonnes), 0) FROM matches
                WHERE status != 'CANCELLED'
                  AND (CAST(:vid AS text) IS NULL OR village_id = CAST(:vid AS text))
                  AND (CAST(:bid AS text) IS NULL OR buyer_id   = CAST(:bid AS text))
            """),
            {"vid": vid_filter, "bid": bid_filter},
        ).scalar_one()

        burn_stats = conn.execute(
            text("""
                SELECT
                    COUNT(DISTINCT CASE WHEN confidence_tag = 'HIGH' THEN village_id END) AS high_risk,
                    COUNT(DISTINCT village_id) AS any_burn
                FROM burn_events
                WHERE (CAST(:vid AS text) IS NULL OR village_id = CAST(:vid AS text))
            """),
            {"vid": vid_filter},
        ).mappings().first()

    v_cnt = int(v_count)
    any_burn = int(burn_stats["any_burn"]) if burn_stats else 0
    high_risk = int(burn_stats["high_risk"]) if burn_stats else 0
    burn_free_share = round(max(0.0, (v_cnt - any_burn) / v_cnt), 4) if v_cnt > 0 else 1.0

    return {
        "villages_monitored": v_cnt,
        "tonnes_expected": round(float(tonnes_expected), 2),
        "tonnes_matched": round(float(tonnes_matched), 2),
        "burn_free_share": burn_free_share,
        "high_risk_count": high_risk,
        "role_scope": role,
        "data_provenance_note": (
            "Forecasts and burn events are satellite-based estimates (no Punjab ground-truth labels); "
            "matches and buyer capacities use simulated logistics data."
        ),
    }


def get_harvest_timeline(role: str, village_id: Optional[str] = None) -> list[dict[str, Any]]:
    vid_filter = village_id if role == "farmer" else None
    sql = text("""
        SELECT DATE_TRUNC('week', sub.harvest_expected)::date AS harvest_week,
               COUNT(*) AS village_count,
               COALESCE(SUM(sub.straw_expected), 0) AS straw_tonnes_expected
        FROM (
            SELECT DISTINCT ON (village_id) village_id, harvest_expected, straw_expected
            FROM forecasts
            WHERE (CAST(:vid AS text) IS NULL OR village_id = CAST(:vid AS text))
            ORDER BY village_id, generated_at DESC, id DESC
        ) sub
        GROUP BY harvest_week
        ORDER BY harvest_week ASC
    """)
    with engine.connect() as conn:
        rows = conn.execute(sql, {"vid": vid_filter}).mappings().all()
    return [
        {
            "harvest_week": r["harvest_week"],
            "village_count": int(r["village_count"]),
            "straw_tonnes_expected": round(float(r["straw_tonnes_expected"]), 2),
        }
        for r in rows
    ]
