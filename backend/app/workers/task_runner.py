"""
Task runner – single entry point for all background jobs.

When Celery + Redis are available, tasks are dispatched to the queue.
When they're not (demo mode / no Redis), the same logic runs synchronously
in-process so tests and local dev work seamlessly.

Harvest refresh schedule is configurable via HARVEST_REFRESH_CRON (env/settings).
Default: "0 2 * 10,11 *" (2 AM UTC daily during the Oct-Nov Punjab harvest window).
"""
from __future__ import annotations

import json
import logging
from contextlib import contextmanager
from datetime import date, datetime, timezone
from typing import Any, Optional

from sqlalchemy import text

from app.adapters.economics import get_decision_provider, get_matching_provider
from app.adapters.forecast import get_burn_provider, get_forecast_provider
from app.core.config import settings
from app.core.db import engine

logger = logging.getLogger("workers")

BATCH_SIZE = 200

# ── Celery setup ──────────────────────────────────────────────────────────

CELERY_AVAILABLE = False
_celery_app = None

try:
    from celery import Celery as _Celery  # type: ignore
    from celery.schedules import crontab  # type: ignore

    _celery_app = _Celery(
        "rc",
        broker=settings.REDIS_URL,
        backend=settings.REDIS_URL,
    )
    _celery_app.conf.task_serializer = "json"
    _celery_app.conf.result_serializer = "json"
    _celery_app.conf.timezone = "UTC"
    _celery_app.conf.task_acks_late = True
    _celery_app.conf.result_expires = 7 * 86400

    _cron_expr = getattr(settings, "HARVEST_REFRESH_CRON", "0 2 * 10,11 *")
    try:
        _m, _h, _dom, _mo, _dow = _cron_expr.split()
        _schedule = crontab(
            minute=_m,
            hour=_h,
            day_of_month=_dom,
            month_of_year=_mo,
            day_of_week=_dow,
        )
    except Exception:
        logger.warning(
            "HARVEST_REFRESH_CRON '%s' is invalid; falling back to 02:00 UTC Oct-Nov",
            _cron_expr,
        )
        _schedule = crontab(minute=0, hour=2, month_of_year="10,11")

    _celery_app.conf.beat_schedule = {
        "daily-pipeline": {
            "task": "app.workers.task_runner.daily_pipeline",
            "schedule": _schedule,
        },
    }
    CELERY_AVAILABLE = True
except Exception as _ce:
    logger.info("Celery not available (%s); running in sync mode", _ce)
    _celery_app = None
    CELERY_AVAILABLE = False


# ── Redis distributed lock ────────────────────────────────────────────────

@contextmanager
def _job_lock(lock_name: str, ttl_seconds: int = 600):
    """Acquire a non-blocking Redis lock to prevent concurrent duplicate job runs."""
    client = None
    lock = None
    acquired = True
    try:
        import redis  # type: ignore

        client = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True, socket_connect_timeout=1)
        lock = client.lock(f"sunehri:lock:{lock_name}", timeout=ttl_seconds, blocking=False)
        acquired = bool(lock.acquire(blocking=False))
    except Exception:
        # If Redis is not reachable (e.g., unit tests without Redis), proceed without lock
        lock = None
        acquired = True

    if not acquired:
        raise RuntimeError(f"Job '{lock_name}' is already running (lock held).")
    try:
        yield
    finally:
        if lock is not None:
            try:
                lock.release()
            except Exception:
                pass


def _infer_harvest_status(expected_date: date, today: date | None = None) -> str:
    ref = today or date.today()
    if expected_date <= ref:
        return "HARVESTED"
    if (expected_date - ref).days <= 14:
        return "READY_SOON"
    return "GROWING"


# ── Job implementations ───────────────────────────────────────────────────

def _refresh_forecasts(village_id: Optional[str] = None) -> dict[str, Any]:
    """Re-run ML forecast for one village or all villages, upserting without duplicates."""
    if settings.DEMO_MODE:
        logger.info("[DEMO] refresh_forecasts – returning seed data unchanged")
        return {"mode": "demo", "villages_refreshed": 0, "errors": 0}

    provider = get_forecast_provider()
    with _job_lock(f"refresh_forecasts:{village_id or 'all'}"):
        with engine.connect() as conn:
            if village_id:
                vids = [village_id]
            else:
                vids = [
                    r[0]
                    for r in conn.execute(
                        text("SELECT id FROM villages WHERE data_source != 'sample' ORDER BY id")
                    ).all()
                ]

        upserted = 0
        skipped = 0
        errors = 0

        for i in range(0, len(vids), BATCH_SIZE):
            batch_vids = vids[i : i + BATCH_SIZE]
            rows_to_upsert: list[dict[str, Any]] = []
            for vid in batch_vids:
                try:
                    result = provider.get(vid)
                    if result is None:
                        skipped += 1
                        continue
                    exp_d = date.fromisoformat(str(result["harvest"]["expected_date"]))
                    rows_to_upsert.append({
                        "vid": vid,
                        "season": result["season"],
                        "he": exp_d,
                        "hea": date.fromisoformat(str(result["harvest"]["earliest_date"])),
                        "hl": date.fromisoformat(str(result["harvest"]["latest_date"])),
                        "area": result["straw"]["paddy_area_ha"],
                        "se": result["straw"]["expected_tonnes"],
                        "sl": result["straw"]["low_tonnes"],
                        "sh": result["straw"]["high_tonnes"],
                        "tag": result["confidence"]["tag"],
                        "reasons": json.dumps(result["confidence"].get("reasons", [])),
                        "mv": result.get("model_version") or "unknown",
                        "ds": result.get("data_source", "model"),
                        "gen": datetime.fromisoformat(str(result["generated_at"]).replace("Z", "+00:00")),
                        "hs": result.get("harvest_status") or _infer_harvest_status(exp_d),
                    })
                except Exception as exc:
                    errors += 1
                    logger.error("[FORECAST] village %s failed: %s", vid, exc)

            if rows_to_upsert:
                with engine.begin() as conn:
                    conn.execute(
                        text("""
                            INSERT INTO forecasts
                                (village_id, season, harvest_expected, harvest_earliest, harvest_latest,
                                 paddy_area_ha, straw_expected, straw_low, straw_high, confidence_tag,
                                 reasons, model_version, data_source, generated_at, harvest_status)
                            VALUES
                                (:vid, :season, :he, :hea, :hl, :area, :se, :sl, :sh, :tag,
                                 CAST(:reasons AS jsonb), :mv, :ds, :gen, :hs)
                            ON CONFLICT (village_id, season, model_version) DO UPDATE SET
                                harvest_expected = EXCLUDED.harvest_expected,
                                harvest_earliest = EXCLUDED.harvest_earliest,
                                harvest_latest   = EXCLUDED.harvest_latest,
                                paddy_area_ha    = EXCLUDED.paddy_area_ha,
                                straw_expected   = EXCLUDED.straw_expected,
                                straw_low        = EXCLUDED.straw_low,
                                straw_high       = EXCLUDED.straw_high,
                                confidence_tag   = EXCLUDED.confidence_tag,
                                reasons          = EXCLUDED.reasons,
                                data_source      = EXCLUDED.data_source,
                                generated_at     = EXCLUDED.generated_at,
                                harvest_status   = EXCLUDED.harvest_status
                        """),
                        rows_to_upsert,
                    )
                upserted += len(rows_to_upsert)

        logger.info("[FORECAST] refreshed=%d skipped=%d errors=%d", upserted, skipped, errors)
        return {"villages_refreshed": upserted, "skipped": skipped, "errors": errors}


def _compute_decisions(village_id: Optional[str] = None) -> dict[str, Any]:
    """Compute economic decisions for all villages with forecasts using residue_compass_economics."""
    if settings.DEMO_MODE:
        logger.info("[DEMO] compute_decisions – returning seed decisions unchanged")
        return {"mode": "demo", "decisions_computed": 0, "errors": 0}

    provider = get_decision_provider()
    with _job_lock(f"compute_decisions:{village_id or 'all'}"):
        with engine.connect() as conn:
            sql = text("""
                SELECT DISTINCT ON (f.village_id)
                       f.id AS forecast_id, f.village_id, v.name AS village_name,
                       ST_X(v.centroid) AS lon, ST_Y(v.centroid) AS lat,
                       f.harvest_expected, f.harvest_latest,
                       f.straw_expected, f.straw_low, f.straw_high,
                       f.confidence_tag, f.reasons, f.data_source
                FROM forecasts f
                JOIN villages v ON v.id = f.village_id
                WHERE (CAST(:vid AS text) IS NULL OR f.village_id = CAST(:vid AS text))
                  AND v.data_source != 'sample'
                ORDER BY f.village_id, f.generated_at DESC, f.id DESC
            """)
            forecast_rows = conn.execute(sql, {"vid": village_id}).mappings().all()

            buyer_row = conn.execute(text("""
                SELECT price_per_tonne_inr FROM buyers
                WHERE active = TRUE ORDER BY price_per_tonne_inr DESC LIMIT 1
            """)).first()
            default_offer = float(buyer_row[0]) if buyer_row and buyer_row[0] is not None else 1500.0

        computed = 0
        errors = 0

        for i in range(0, len(forecast_rows), BATCH_SIZE):
            batch = forecast_rows[i : i + BATCH_SIZE]
            to_upsert: list[dict[str, Any]] = []
            for r in batch:
                try:
                    reasons = r["reasons"]
                    if isinstance(reasons, str):
                        reasons = json.loads(reasons)
                    f_dict = {
                        "village_id": r["village_id"],
                        "village_name": r["village_name"],
                        "latitude": float(r["lat"]) if r["lat"] is not None else 30.25,
                        "longitude": float(r["lon"]) if r["lon"] is not None else 75.84,
                        "harvest": {
                            "expected_date": str(r["harvest_expected"]),
                            "latest_date": str(r["harvest_latest"] or r["harvest_expected"]),
                        },
                        "straw": {
                            "expected_tonnes": float(r["straw_expected"]),
                            "low_tonnes": float(r["straw_low"]) if r["straw_low"] is not None else float(r["straw_expected"]) * 0.85,
                            "high_tonnes": float(r["straw_high"]) if r["straw_high"] is not None else float(r["straw_expected"]) * 1.15,
                        },
                        "confidence": {"tag": r["confidence_tag"], "reasons": reasons or []},
                        "data_source": r["data_source"],
                    }
                    dec = provider.calculate(f_dict, {"offered_price": default_offer, "distance_km": 25.0})
                    to_upsert.append({
                        "vid": r["village_id"],
                        "fid": r["forecast_id"],
                        "pt": json.dumps(dec["per_tonne_inr"]),
                        "best": dec["best_option"],
                        "be": dec["break_even_price_per_tonne_inr"],
                        "pl": dec["price_range_inr"]["low"],
                        "ph": dec["price_range_inr"]["high"],
                        "ass": json.dumps(dec["assumptions"]),
                        "tag": dec["confidence"]["tag"],
                        "reasons": json.dumps(dec["confidence"]["reasons"]),
                        "ds": dec["data_source"],
                        "gen": dec["generated_at"],
                    })
                except Exception as exc:
                    errors += 1
                    logger.error("[DECISION] village %s failed: %s", r["village_id"], exc)

            if to_upsert:
                with engine.begin() as conn:
                    conn.execute(
                        text("""
                            INSERT INTO decisions
                                (village_id, forecast_id, per_tonne, best_option, break_even_price,
                                 price_low, price_high, assumptions, confidence_tag,
                                 confidence_reasons, data_source, generated_at)
                            VALUES
                                (:vid, :fid, CAST(:pt AS jsonb), :best, :be, :pl, :ph,
                                 CAST(:ass AS jsonb), :tag, CAST(:reasons AS jsonb), :ds, :gen)
                            ON CONFLICT (village_id, forecast_id) WHERE forecast_id IS NOT NULL DO UPDATE SET
                                per_tonne          = EXCLUDED.per_tonne,
                                best_option        = EXCLUDED.best_option,
                                break_even_price   = EXCLUDED.break_even_price,
                                price_low          = EXCLUDED.price_low,
                                price_high         = EXCLUDED.price_high,
                                assumptions        = EXCLUDED.assumptions,
                                confidence_tag     = EXCLUDED.confidence_tag,
                                confidence_reasons = EXCLUDED.confidence_reasons,
                                data_source        = EXCLUDED.data_source,
                                generated_at       = EXCLUDED.generated_at
                        """),
                        to_upsert,
                    )
                computed += len(to_upsert)

        logger.info("[DECISION] computed=%d errors=%d", computed, errors)
        return {"decisions_computed": computed, "errors": errors}


def _run_matching() -> dict[str, Any]:
    """Re-run the economics matcher for all forecasted villages against DB logistics."""
    if settings.DEMO_MODE:
        logger.info("[DEMO] run_matching – returning seed matches unchanged")
        return {"mode": "demo", "matches_created": 0, "errors": 0}

    provider = get_matching_provider()
    with _job_lock("run_matching"):
        with engine.connect() as conn:
            f_rows = conn.execute(text("""
                SELECT DISTINCT ON (f.village_id)
                       f.village_id, v.name AS village_name,
                       ST_X(v.centroid) AS lon, ST_Y(v.centroid) AS lat,
                       f.harvest_expected, f.harvest_latest,
                       f.straw_expected, f.straw_low, f.straw_high,
                       f.confidence_tag, f.data_source
                FROM forecasts f
                JOIN villages v ON v.id = f.village_id
                WHERE v.data_source != 'sample'
                ORDER BY f.village_id, f.generated_at DESC, f.id DESC
            """)).mappings().all()

            buyers = conn.execute(text("""
                SELECT id, name, ST_X(geom) AS lon, ST_Y(geom) AS lat,
                       capacity_t_per_day, price_per_tonne_inr
                FROM buyers WHERE active = TRUE
            """)).mappings().all()

            balers = conn.execute(text("""
                SELECT id, ST_X(base_geom) AS lon, ST_Y(base_geom) AS lat,
                       capacity_t_per_day, rate_per_tonne_inr, available_from
                FROM machines WHERE kind = 'baler'
            """)).mappings().all()

            trucks = conn.execute(text("""
                SELECT id, ST_X(base_geom) AS lon, ST_Y(base_geom) AS lat,
                       capacity_t, rate_per_km_inr, available_from
                FROM trucks
            """)).mappings().all()

        if not f_rows or not buyers or not balers or not trucks:
            return {"matches_created": 0, "unmatched": len(f_rows), "errors": 0}

        forecasts_in = [
            {
                "village_id": r["village_id"],
                "village_name": r["village_name"],
                "latitude": float(r["lat"]) if r["lat"] is not None else 30.25,
                "longitude": float(r["lon"]) if r["lon"] is not None else 75.84,
                "harvest": {
                    "expected_date": str(r["harvest_expected"]),
                    "latest_date": str(r["harvest_latest"] or r["harvest_expected"]),
                },
                "straw": {
                    "expected_tonnes": float(r["straw_expected"]),
                    "low_tonnes": float(r["straw_low"]) if r["straw_low"] is not None else float(r["straw_expected"]) * 0.85,
                    "high_tonnes": float(r["straw_high"]) if r["straw_high"] is not None else float(r["straw_expected"]) * 1.15,
                },
                "confidence": {"tag": r["confidence_tag"]},
                "data_source": r["data_source"],
            }
            for r in f_rows
        ]
        buyers_in = [
            {
                "id": b["id"],
                "name": b["name"],
                "lat": float(b["lat"]),
                "lon": float(b["lon"]),
                "capacity_t_per_day": float(b["capacity_t_per_day"] or 100.0),
                "price_per_tonne_inr": float(b["price_per_tonne_inr"] or 1500.0),
            }
            for b in buyers
        ]
        balers_in = [
            {
                "id": m["id"],
                "lat": float(m["lat"]) if m["lat"] is not None else 30.25,
                "lon": float(m["lon"]) if m["lon"] is not None else 75.84,
                "capacity_t_per_day": float(m["capacity_t_per_day"] or 50.0),
                "rate_per_tonne_inr": float(m["rate_per_tonne_inr"] or 750.0),
                "available_from": str(m["available_from"] or "2025-10-01"),
            }
            for m in balers
        ]
        trucks_in = [
            {
                "id": t["id"],
                "lat": float(t["lat"]) if t["lat"] is not None else 30.25,
                "lon": float(t["lon"]) if t["lon"] is not None else 75.84,
                "capacity_t": float(t["capacity_t"] or 25.0),
                "rate_per_km_inr": float(t["rate_per_km_inr"] or 5.5),
                "available_from": str(t["available_from"] or "2025-10-01"),
            }
            for t in trucks
        ]

        res = provider.match(forecasts_in, buyers_in, balers_in, trucks_in)
        bookings = res.get("bookings", [])

        if bookings:
            rows_to_upsert = [
                {
                    "id": bk["match_id"],
                    "vid": bk["village_id"],
                    "bid": bk["buyer_id"],
                    "bal": bk["baler_id"],
                    "trk": bk["truck_id"],
                    "t": bk["matched_tonnes"],
                    "pd": date.fromisoformat(str(bk["pickup_date"])),
                    "price": bk["price_inr_per_tonne"],
                    "st": "PROPOSED",
                    "ds": res.get("data_source", "simulated"),
                    "ca": datetime.now(timezone.utc),
                    "net": bk.get("estimated_farmer_net_revenue_inr"),
                }
                for bk in bookings
            ]
            with engine.begin() as conn:
                conn.execute(
                    text("""
                        INSERT INTO matches
                            (match_id, village_id, buyer_id, baler_id, truck_id, tonnes,
                             pickup_date, price_per_tonne_inr, status, data_source, created_at, net_to_farmers_inr)
                        VALUES
                            (:id, :vid, :bid, :bal, :trk, :t, :pd, :price, :st, :ds, :ca, :net)
                        ON CONFLICT (match_id) DO UPDATE SET
                            tonnes              = EXCLUDED.tonnes,
                            pickup_date         = EXCLUDED.pickup_date,
                            price_per_tonne_inr = EXCLUDED.price_per_tonne_inr,
                            net_to_farmers_inr  = EXCLUDED.net_to_farmers_inr,
                            data_source         = EXCLUDED.data_source
                    """),
                    rows_to_upsert,
                )

        logger.info("[MATCHING] bookings=%d unmatched=%d", len(bookings), len(res.get("unmatched_villages", [])))
        return {
            "matches_created": len(bookings),
            "unmatched": len(res.get("unmatched_villages", [])),
            "total_tonnes_matched": res.get("total_tonnes_matched", 0.0),
            "errors": 0,
        }


def _run_burn_check(village_id: Optional[str] = None) -> dict[str, Any]:
    """Run FIRMS + Sentinel-2 burn verification and upsert burn_events idempotently."""
    if settings.DEMO_MODE:
        logger.info("[DEMO] run_burn_check – returning seed burn events unchanged")
        return {"mode": "demo", "burn_events_upserted": 0, "errors": 0}

    provider = get_burn_provider()
    with _job_lock(f"run_burn_check:{village_id or 'all'}"):
        with engine.connect() as conn:
            if village_id:
                vids = [village_id]
            else:
                vids = [
                    r[0]
                    for r in conn.execute(
                        text("SELECT id FROM villages WHERE data_source != 'sample' ORDER BY id")
                    ).all()
                ]

        upserted = 0
        errors = 0

        for i in range(0, len(vids), BATCH_SIZE):
            batch_vids = vids[i : i + BATCH_SIZE]
            to_upsert: list[dict[str, Any]] = []
            for vid in batch_vids:
                try:
                    events = provider.verify(vid)
                    for ev in events:
                        lon, lat = ev["location"]["coordinates"]
                        to_upsert.append({
                            "eid": ev["event_id"],
                            "vid": vid,
                            "lon": lon,
                            "lat": lat,
                            "dt": date.fromisoformat(str(ev["detected_on"])),
                            "tag": ev["confidence"],
                            "ev": json.dumps(ev["evidence"]),
                            "src": ev.get("source") or "FIRMS+Sentinel-2",
                            "ds": ev.get("data_source", "satellite"),
                        })
                except Exception as exc:
                    errors += 1
                    logger.error("[BURN_CHECK] village %s failed: %s", vid, exc)

            if to_upsert:
                with engine.begin() as conn:
                    conn.execute(
                        text("""
                            INSERT INTO burn_events
                                (event_id, village_id, geom, detected_on, confidence_tag, evidence, source, data_source)
                            VALUES
                                (:eid, :vid, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326), :dt, :tag,
                                 CAST(:ev AS jsonb), :src, :ds)
                            ON CONFLICT (event_id) DO UPDATE SET
                                village_id     = EXCLUDED.village_id,
                                geom           = EXCLUDED.geom,
                                detected_on    = EXCLUDED.detected_on,
                                confidence_tag = EXCLUDED.confidence_tag,
                                evidence       = EXCLUDED.evidence,
                                source         = EXCLUDED.source,
                                data_source    = EXCLUDED.data_source
                        """),
                        to_upsert,
                    )
                upserted += len(to_upsert)

        logger.info("[BURN_CHECK] upserted=%d errors=%d", upserted, errors)
        return {"burn_events_upserted": upserted, "errors": errors}


def _notify_confirmed_matches() -> int:
    from app.notifier.sender import send_notification_for_match

    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT m.match_id FROM matches m
            WHERE m.status = 'CONFIRMED'
              AND NOT EXISTS (
                  SELECT 1 FROM notifications n
                  WHERE n.match_id = m.match_id AND n.status = 'sent'
              )
        """)).all()
    return sum(send_notification_for_match(mid) for (mid,) in rows)


def _daily_pipeline() -> dict[str, Any]:
    """Chained daily pipeline: forecasts -> decisions -> matching -> burn check -> notifications."""
    logger.info("[PIPELINE] Starting daily pipeline")
    r_fc = _refresh_forecasts()
    r_dec = _compute_decisions()
    r_match = _run_matching()
    r_burn = _run_burn_check()
    notif_count = _notify_confirmed_matches()
    result = {
        "forecasts": r_fc,
        "decisions": r_dec,
        "matching": r_match,
        "burn_check": r_burn,
        "notifications_sent": notif_count,
    }
    logger.info("[PIPELINE] Completed: %s", result)
    return result


def run_daily_pipeline_sync() -> dict[str, Any]:
    """Public synchronous entry point for bootstrap_db.py."""
    return _daily_pipeline()


# ── Celery task wrappers ───────────────────────────────────────────────────

if CELERY_AVAILABLE and _celery_app:
    _TASK_OPTS = dict(
        bind=True,
        autoretry_for=(Exception,),
        retry_backoff=True,
        max_retries=3,
        time_limit=600,
        soft_time_limit=540,
    )

    @_celery_app.task(name="app.workers.task_runner.refresh_forecasts", **_TASK_OPTS)
    def celery_refresh_forecasts(self, village_id=None):  # type: ignore
        return _refresh_forecasts(village_id)

    @_celery_app.task(name="app.workers.task_runner.compute_decisions", **_TASK_OPTS)
    def celery_compute_decisions(self, village_id=None):  # type: ignore
        return _compute_decisions(village_id)

    @_celery_app.task(name="app.workers.task_runner.run_matching", **_TASK_OPTS)
    def celery_run_matching(self):  # type: ignore
        return _run_matching()

    @_celery_app.task(name="app.workers.task_runner.run_burn_check", **_TASK_OPTS)
    def celery_run_burn_check(self, village_id=None):  # type: ignore
        return _run_burn_check(village_id)

    @_celery_app.task(name="app.workers.task_runner.daily_pipeline", **_TASK_OPTS)
    def celery_daily_pipeline(self):  # type: ignore
        return _daily_pipeline()

    @_celery_app.task(name="app.workers.task_runner.daily_refresh", **_TASK_OPTS)
    def celery_daily_refresh(self):  # type: ignore
        return _daily_pipeline()


# ── Public dispatch ────────────────────────────────────────────────────────

_JOB_MAP = {
    "refresh_forecasts": _refresh_forecasts,
    "compute_decisions": _compute_decisions,
    "run_matching": _run_matching,
    "run_burn_check": _run_burn_check,
    "daily_pipeline": _daily_pipeline,
    "daily_refresh": _daily_pipeline,
}


def dispatch_async(job: str, village_id: Optional[str] = None):
    if not (CELERY_AVAILABLE and _celery_app):
        return None
    if job == "refresh_forecasts":
        return celery_refresh_forecasts.delay(village_id)  # type: ignore
    if job == "compute_decisions":
        return celery_compute_decisions.delay(village_id)  # type: ignore
    if job == "run_matching":
        return celery_run_matching.delay()  # type: ignore
    if job == "run_burn_check":
        return celery_run_burn_check.delay(village_id)  # type: ignore
    if job in ("daily_pipeline", "daily_refresh"):
        return celery_daily_pipeline.delay()  # type: ignore
    return None


def run(job: str, village_id: Optional[str] = None) -> tuple[dict | None, str | None]:
    fn = _JOB_MAP.get(job)
    if fn is None:
        return None, f"Unknown job: {job}"
    try:
        kwargs = {"village_id": village_id} if job in ("refresh_forecasts", "compute_decisions", "run_burn_check") else {}
        return fn(**kwargs), None
    except Exception as exc:
        logger.exception("Job %s failed: %s", job, exc)
        return None, str(exc)
