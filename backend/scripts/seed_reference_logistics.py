"""
Idempotent seeder for simulated reference logistics (buyers, balers/machines, trucks)
from residue_compass_economics.sample_data.

All records are explicitly labelled data_source='simulated' in accordance with
Sunehri transparency rules.
"""
from __future__ import annotations

import logging
import sys
from datetime import date
from pathlib import Path

_BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from residue_compass_economics.sample_data import (
    get_sample_balers,
    get_sample_buyers,
    get_sample_trucks,
)
from sqlalchemy import text

from app.core.db import engine

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("seed_logistics")


def _infer_buyer_type(name: str) -> str:
    upper = name.upper()
    if "POWER" in upper:
        return "POWER"
    if "PELLET" in upper:
        return "PELLET"
    if "BIOGAS" in upper or "CBG" in upper or "BIO-ENERGY" in upper:
        return "BIOGAS"
    return "OTHER"


def seed_logistics() -> dict[str, int]:
    buyers = get_sample_buyers()
    balers = get_sample_balers()
    trucks = get_sample_trucks()

    with engine.begin() as conn:
        for b in buyers:
            conn.execute(
                text("""
                    INSERT INTO buyers (
                        id, name, type, geom, capacity_t_per_day,
                        price_per_tonne_inr, active, data_source
                    )
                    VALUES (
                        :id, :name, :type,
                        ST_SetSRID(ST_MakePoint(:lon, :lat), 4326),
                        :capacity, :price, TRUE, 'simulated'
                    )
                    ON CONFLICT (id) DO UPDATE SET
                        name = EXCLUDED.name,
                        type = EXCLUDED.type,
                        geom = EXCLUDED.geom,
                        capacity_t_per_day = EXCLUDED.capacity_t_per_day,
                        price_per_tonne_inr = EXCLUDED.price_per_tonne_inr,
                        active = EXCLUDED.active,
                        data_source = 'simulated'
                """),
                {
                    "id": b.buyer_id,
                    "name": b.name,
                    "type": _infer_buyer_type(b.name),
                    "lon": b.longitude,
                    "lat": b.latitude,
                    "capacity": b.max_demand_tonnes,
                    "price": b.offered_price_inr_per_tonne,
                },
            )

        for m in balers:
            conn.execute(
                text("""
                    INSERT INTO machines (
                        id, kind, base_geom, capacity_t_per_day,
                        rate_per_tonne_inr, available_from, data_source
                    )
                    VALUES (
                        :id, 'baler',
                        ST_SetSRID(ST_MakePoint(:lon, :lat), 4326),
                        :capacity, :rate, :available_from, 'simulated'
                    )
                    ON CONFLICT (id) DO UPDATE SET
                        kind = EXCLUDED.kind,
                        base_geom = EXCLUDED.base_geom,
                        capacity_t_per_day = EXCLUDED.capacity_t_per_day,
                        rate_per_tonne_inr = EXCLUDED.rate_per_tonne_inr,
                        available_from = EXCLUDED.available_from,
                        data_source = 'simulated'
                """),
                {
                    "id": m.baler_id,
                    "lon": m.longitude,
                    "lat": m.latitude,
                    "capacity": m.daily_capacity_tonnes,
                    "rate": m.cost_per_tonne_inr,
                    "available_from": date.fromisoformat(m.available_from),
                },
            )

        for t in trucks:
            conn.execute(
                text("""
                    INSERT INTO trucks (
                        id, base_geom, capacity_t,
                        rate_per_km_inr, available_from, data_source
                    )
                    VALUES (
                        :id,
                        ST_SetSRID(ST_MakePoint(:lon, :lat), 4326),
                        :capacity, :rate, :available_from, 'simulated'
                    )
                    ON CONFLICT (id) DO UPDATE SET
                        base_geom = EXCLUDED.base_geom,
                        capacity_t = EXCLUDED.capacity_t,
                        rate_per_km_inr = EXCLUDED.rate_per_km_inr,
                        available_from = EXCLUDED.available_from,
                        data_source = 'simulated'
                """),
                {
                    "id": t.truck_id,
                    "lon": t.longitude,
                    "lat": t.latitude,
                    "capacity": t.daily_capacity_tonnes,
                    "rate": t.cost_per_tonne_km_inr,
                    "available_from": date.fromisoformat(t.available_from),
                },
            )

    counts = {"buyers": len(buyers), "machines": len(balers), "trucks": len(trucks)}
    logger.info("Seeded simulated reference logistics: %s", counts)
    return counts


def main() -> None:
    seed_logistics()


if __name__ == "__main__":
    main()
