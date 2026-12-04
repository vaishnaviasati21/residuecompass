"""
Economics & Matching provider implementations wrapping residue_compass_economics.service.
Provides a single source of truth for break-even pricing, what-if simulation, and matching.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any

from app.adapters.confidence import to_api_confidence, to_engine_confidence
from app.adapters.providers import (
    BoundaryValidationError,
    DecisionProvider,
    MatchingProvider,
    ProviderUnavailableError,
)
from app.core.config import settings


def _import_economics():
    try:
        from residue_compass_economics.config import EconomicsConfig, MatchingConfig
        from residue_compass_economics.exceptions import ValidationError as EngineValidationError
        from residue_compass_economics.schemas import (
            Baler,
            Buyer,
            Truck,
            VillageEconomicInput,
            VillageStrawForecast,
        )
        from residue_compass_economics.service import (
            calculate_decision,
            run_matching,
            run_what_if,
        )
        return (
            EconomicsConfig,
            MatchingConfig,
            EngineValidationError,
            VillageStrawForecast,
            VillageEconomicInput,
            Buyer,
            Baler,
            Truck,
            calculate_decision,
            run_what_if,
            run_matching,
        )
    except Exception as exc:
        raise ProviderUnavailableError(f"Economics engine import failed: {exc}") from exc


def _build_engine_forecast(forecast: dict[str, Any], VillageStrawForecast: Any) -> Any:
    harvest = forecast.get("harvest", {})
    straw = forecast.get("straw", {})
    conf = forecast.get("confidence", {})
    exp_date = str(harvest.get("expected_date"))
    latest_date = str(harvest.get("latest_date") or (date.fromisoformat(exp_date) + timedelta(days=14)).isoformat())
    low_t = float(straw.get("low_tonnes") if straw.get("low_tonnes") is not None else float(straw["expected_tonnes"]) * 0.85)
    exp_t = float(straw["expected_tonnes"])
    high_t = float(straw.get("high_tonnes") if straw.get("high_tonnes") is not None else exp_t * 1.15)
    # Guard ordering in case of rounding edge cases
    low_t = min(low_t, exp_t)
    high_t = max(high_t, exp_t)

    return VillageStrawForecast(
        village_id=str(forecast["village_id"]),
        village_name=str(forecast.get("village_name") or forecast["village_id"]),
        harvest_date=exp_date,
        collection_deadline=latest_date,
        straw_tonnes_low=low_t,
        straw_tonnes_expected=exp_t,
        straw_tonnes_high=high_t,
        confidence=to_engine_confidence(str(conf.get("tag", "MEDIUM"))),
        latitude=float(forecast.get("latitude", 30.25)),
        longitude=float(forecast.get("longitude", 75.84)),
        is_simulated=(forecast.get("data_source") == "sample"),
    )


def _apply_fertilizer_override(cfg: Any, target_fert_value: float) -> Any:
    """Scale nutrient prices proportionally so total nutrient value matches target_fert_value."""
    base_val = (
        cfg.nitrogen_kg_per_tonne * cfg.urea_n_price_inr_per_kg
        + cfg.phosphorus_kg_per_tonne * cfg.dap_p_price_inr_per_kg
        + cfg.potassium_kg_per_tonne * cfg.mop_k_price_inr_per_kg
        + cfg.sulfur_kg_per_tonne * cfg.sulfur_price_inr_per_kg
    )
    if base_val > 0:
        ratio = target_fert_value / base_val
        cfg.urea_n_price_inr_per_kg = round(cfg.urea_n_price_inr_per_kg * ratio, 4)
        cfg.dap_p_price_inr_per_kg = round(cfg.dap_p_price_inr_per_kg * ratio, 4)
        cfg.mop_k_price_inr_per_kg = round(cfg.mop_k_price_inr_per_kg * ratio, 4)
        cfg.sulfur_price_inr_per_kg = round(cfg.sulfur_price_inr_per_kg * ratio, 4)
    return cfg


def _engine_decision_to_api_dict(
    ed: Any,
    cfg: Any,
    offered_price: float,
    distance_km: float,
    baling_cost: float,
    confidence_tag: str,
    confidence_reasons: list[str],
    data_source: str,
) -> dict[str, Any]:
    keep_details = ed.assumptions.get("keep_details", {})
    feed_details = ed.assumptions.get("feed_details", {})
    cost_breakdown = ed.assumptions.get("cost_breakdown", {})

    keep_gain = float(keep_details.get("gross_keep_benefit_inr_per_tonne", 0.0))
    keep_cost = float(keep_details.get("insitu_mulching_cost_inr_per_tonne", cfg.insitu_management_cost_inr_per_tonne))
    feed_gain = float(feed_details.get("gross_fodder_value_inr_per_tonne", cfg.default_fodder_market_value_inr_per_tonne))
    feed_cost = float(feed_details.get("total_feed_costs_inr_per_tonne", 0.0))
    sell_cost = float(cost_breakdown.get("total_seller_collection_costs_inr_per_tonne", 0.0))

    nutrient_val = float(keep_details.get("nutrient_breakdown", {}).get("total_nutrient_val_inr", 640.0))

    return {
        "village_id": ed.village_id,
        "per_tonne_inr": {
            "keep": {"gain": round(keep_gain, 2), "cost": round(keep_cost, 2), "net": round(ed.net_keep_value_inr_per_tonne, 2)},
            "sell": {"gain": round(offered_price, 2), "cost": round(sell_cost, 2), "net": round(ed.net_sell_value_inr_per_tonne, 2)},
            "feed": {"gain": round(feed_gain, 2), "cost": round(feed_cost, 2), "net": round(ed.net_feed_value_inr_per_tonne, 2)},
        },
        "best_option": ed.best_choice,
        "break_even_price_per_tonne_inr": round(ed.break_even_price_inr_per_tonne, 2),
        "price_range_inr": {
            "low": round(ed.recommended_price_low_inr_per_tonne, 2),
            "high": round(ed.recommended_price_high_inr_per_tonne, 2),
        },
        "assumptions": {
            "fertilizer_value_per_tonne": round(nutrient_val, 2),
            "baling_cost_per_tonne": round(baling_cost, 2),
            "transport_cost_per_tonne_per_km": round(cfg.default_transport_cost_per_tonne_km_inr, 2),
            "distance_km": round(distance_km, 2),
            "diesel_price_per_litre": round(cfg.diesel_price_inr_per_litre, 2),
        },
        "confidence": {
            "tag": to_api_confidence(confidence_tag),
            "reasons": confidence_reasons,
        },
        "data_source": data_source,
        "generated_at": datetime.now(timezone.utc),
    }


class RealEconomicsDecisionProvider(DecisionProvider):
    """Delegates decision calculation and what-if simulation to residue_compass_economics."""

    def calculate(self, forecast: dict[str, Any], economic_params: dict[str, Any] | None = None) -> dict[str, Any]:
        (
            EconomicsConfig, _, EngineValidationError,
            VillageStrawForecast, VillageEconomicInput, _, _, _,
            calculate_decision, _, _
        ) = _import_economics()

        params = economic_params or {}
        cfg = EconomicsConfig()
        if "diesel_price_per_litre" in params and params["diesel_price_per_litre"] is not None:
            cfg.diesel_price_inr_per_litre = float(params["diesel_price_per_litre"])
        if "transport_cost_per_tonne_per_km" in params and params["transport_cost_per_tonne_per_km"] is not None:
            cfg.default_transport_cost_per_tonne_km_inr = float(params["transport_cost_per_tonne_per_km"])
        if "fertilizer_value_per_tonne" in params and params["fertilizer_value_per_tonne"] is not None:
            cfg = _apply_fertilizer_override(cfg, float(params["fertilizer_value_per_tonne"]))

        offered_price = float(params.get("offered_price", 1500.0))
        distance_km = float(params.get("distance_km", 25.0))
        baling_cost = float(params.get("baling_cost_per_tonne", cfg.default_baling_cost_inr_per_tonne))
        fodder_val = float(params.get("local_fodder_value_inr_per_tonne", cfg.default_fodder_market_value_inr_per_tonne))

        try:
            vf = _build_engine_forecast(forecast, VillageStrawForecast)
            ei = VillageEconomicInput(
                village_id=vf.village_id,
                offered_straw_price_inr_per_tonne=offered_price,
                buyer_distance_km=distance_km,
                local_fodder_value_inr_per_tonne=fodder_val,
                custom_baling_cost_inr_per_tonne=baling_cost,
            )
            ed = calculate_decision(vf, ei, cfg)
        except EngineValidationError as exc:
            raise BoundaryValidationError(str(exc), field=getattr(exc, "field", None)) from exc
        except ValueError as exc:
            raise BoundaryValidationError(str(exc)) from exc

        conf = forecast.get("confidence", {})
        return _engine_decision_to_api_dict(
            ed=ed,
            cfg=cfg,
            offered_price=offered_price,
            distance_km=distance_km,
            baling_cost=baling_cost,
            confidence_tag=str(conf.get("tag", "MEDIUM")),
            confidence_reasons=list(conf.get("reasons", [])),
            data_source=str(forecast.get("data_source", "model")),
        )

    def simulate(
        self,
        forecast: dict[str, Any],
        base_assumptions: dict[str, Any],
        overrides: dict[str, Any],
        offered_price: float | None = None,
    ) -> dict[str, Any]:
        (
            EconomicsConfig, _, EngineValidationError,
            VillageStrawForecast, VillageEconomicInput, _, _, _,
            _, run_what_if, _
        ) = _import_economics()

        base_diesel = float(base_assumptions.get("diesel_price_per_litre") or 90.0)
        base_transport = float(base_assumptions.get("transport_cost_per_tonne_per_km") or 5.5)
        base_baling = float(base_assumptions.get("baling_cost_per_tonne") or 750.0)
        base_dist = float(base_assumptions.get("distance_km") or 25.0)
        base_fert = base_assumptions.get("fertilizer_value_per_tonne")
        offer = float(offered_price if offered_price is not None else 1500.0)

        cfg = EconomicsConfig(
            diesel_price_inr_per_litre=base_diesel,
            default_transport_cost_per_tonne_km_inr=base_transport,
            default_baling_cost_inr_per_tonne=base_baling,
        )
        if base_fert is not None:
            cfg = _apply_fertilizer_override(cfg, float(base_fert))

        engine_overrides: dict[str, Any] = {}
        if "distance_km" in overrides and overrides["distance_km"] is not None:
            engine_overrides["buyer_distance_km"] = float(overrides["distance_km"])
        if "baling_cost_per_tonne" in overrides and overrides["baling_cost_per_tonne"] is not None:
            engine_overrides["custom_baling_cost_inr_per_tonne"] = float(overrides["baling_cost_per_tonne"])
        if "transport_cost_per_tonne_per_km" in overrides and overrides["transport_cost_per_tonne_per_km"] is not None:
            engine_overrides["default_transport_cost_per_tonne_km_inr"] = float(overrides["transport_cost_per_tonne_per_km"])
        if "diesel_price_per_litre" in overrides and overrides["diesel_price_per_litre"] is not None:
            new_diesel = float(overrides["diesel_price_per_litre"])
            engine_overrides["diesel_price_inr_per_litre"] = new_diesel
            if "transport_cost_per_tonne_per_km" not in overrides or overrides["transport_cost_per_tonne_per_km"] is None:
                engine_overrides["default_transport_cost_per_tonne_km_inr"] = round(base_transport * (new_diesel / base_diesel), 2)
        if "fertilizer_value_per_tonne" in overrides and overrides["fertilizer_value_per_tonne"] is not None:
            cfg = _apply_fertilizer_override(cfg, float(overrides["fertilizer_value_per_tonne"]))
            # Keep the overridden nutrient prices in engine_overrides so run_what_if preserves them
            engine_overrides["urea_n_price_inr_per_kg"] = cfg.urea_n_price_inr_per_kg
            engine_overrides["dap_p_price_inr_per_kg"] = cfg.dap_p_price_inr_per_kg
            engine_overrides["mop_k_price_inr_per_kg"] = cfg.mop_k_price_inr_per_kg
            engine_overrides["sulfur_price_inr_per_kg"] = cfg.sulfur_price_inr_per_kg

        try:
            vf = _build_engine_forecast(forecast, VillageStrawForecast)
            ei = VillageEconomicInput(
                village_id=vf.village_id,
                offered_straw_price_inr_per_tonne=offer,
                buyer_distance_km=base_dist,
                custom_baling_cost_inr_per_tonne=base_baling,
            )
            what_if = run_what_if(vf, ei, engine_overrides, cfg)
        except EngineValidationError as exc:
            raise BoundaryValidationError(str(exc), field=getattr(exc, "field", None)) from exc
        except ValueError as exc:
            raise BoundaryValidationError(str(exc)) from exc

        ed = what_if.updated_decision
        eff_cfg = EconomicsConfig.from_dict(ed.assumptions.get("economics_config", cfg.to_dict()))
        eff_dist = float(engine_overrides.get("buyer_distance_km", base_dist))
        eff_baling = float(engine_overrides.get("custom_baling_cost_inr_per_tonne", base_baling))
        conf = forecast.get("confidence", {})

        return _engine_decision_to_api_dict(
            ed=ed,
            cfg=eff_cfg,
            offered_price=offer,
            distance_km=eff_dist,
            baling_cost=eff_baling,
            confidence_tag=str(conf.get("tag", "MEDIUM")),
            confidence_reasons=list(conf.get("reasons", [])),
            data_source=str(forecast.get("data_source", "model")),
        )


class RealEconomicsMatchingProvider(MatchingProvider):
    """Delegates spatio-temporal matching to residue_compass_economics.service.run_matching."""

    def match(
        self,
        forecasts: list[dict[str, Any]],
        buyers: list[dict[str, Any]],
        balers: list[dict[str, Any]],
        trucks: list[dict[str, Any]],
    ) -> dict[str, Any]:
        (
            EconomicsConfig, MatchingConfig, EngineValidationError,
            VillageStrawForecast, _, Buyer, Baler, Truck,
            _, _, run_matching
        ) = _import_economics()

        try:
            vf_list = [_build_engine_forecast(f, VillageStrawForecast) for f in forecasts]
            buyer_objs = [
                Buyer(
                    buyer_id=str(b["id"]),
                    name=str(b["name"]),
                    latitude=float(b["lat"]),
                    longitude=float(b["lon"]),
                    max_demand_tonnes=float(b["capacity_t_per_day"]),
                    remaining_demand_tonnes=float(b["capacity_t_per_day"]),
                    offered_price_inr_per_tonne=float(b["price_per_tonne_inr"]),
                    valid_from=str(b.get("valid_from", "2025-10-01")),
                    valid_until=str(b.get("valid_until", "2026-12-31")),
                    is_simulated=True,
                )
                for b in buyers
            ]
            baler_objs = [
                Baler(
                    baler_id=str(m["id"]),
                    owner_name=str(m["id"]),
                    latitude=float(m["lat"]),
                    longitude=float(m["lon"]),
                    daily_capacity_tonnes=float(m["capacity_t_per_day"]),
                    cost_per_tonne_inr=float(m["rate_per_tonne_inr"]),
                    available_from=str(m.get("available_from") or "2025-10-01"),
                    available_until=str(m.get("available_until") or "2026-12-31"),
                    is_simulated=True,
                )
                for m in balers
            ]
            truck_objs = [
                Truck(
                    truck_id=str(t["id"]),
                    transporter_name=str(t["id"]),
                    latitude=float(t["lat"]),
                    longitude=float(t["lon"]),
                    daily_capacity_tonnes=float(t["capacity_t"]),
                    cost_per_tonne_km_inr=float(t["rate_per_km_inr"]),
                    fixed_base_cost_inr=float(t.get("fixed_base_cost_inr", 1500.0)),
                    available_from=str(t.get("available_from") or "2025-10-01"),
                    available_until=str(t.get("available_until") or "2026-12-31"),
                    is_simulated=True,
                )
                for t in trucks
            ]
            result = run_matching(
                forecasts=vf_list,
                buyers=buyer_objs,
                balers=baler_objs,
                trucks=truck_objs,
                matching_config=MatchingConfig(max_search_radius_km=120.0),
                economics_config=EconomicsConfig(),
            )
        except EngineValidationError as exc:
            raise BoundaryValidationError(str(exc), field=getattr(exc, "field", None)) from exc
        except Exception as exc:
            raise ProviderUnavailableError(f"Matching engine failed: {exc}") from exc

        return {
            "bookings": [bk.to_dict() for bk in result.bookings],
            "unmatched_villages": result.unmatched_villages,
            "total_tonnes_matched": result.total_matched_tonnes,
            "data_source": "simulated",
        }


def get_decision_provider() -> DecisionProvider:
    return RealEconomicsDecisionProvider()


def get_matching_provider() -> MatchingProvider:
    return RealEconomicsMatchingProvider()
