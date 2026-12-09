"""Unit tests for Solar Panel Catalog Ingestion V1 & W16 Entity Reconciliation."""

from __future__ import annotations

from cli_anything.avalia.modules.solar_panel_ingestion import (
    detect_model_brand_conflict,
    detect_power_model_mismatch,
    normalize_panel_row,
    reconcile_entities_against_catalog,
    resolve_solar_panel_template_py,
)


def test_visual_engine_strict_specificity_and_generic_fallback() -> None:
    assert resolve_solar_panel_template_py(modelo="M1", tecnologia="TOPCon, N-type", specs={})["template_key"] == "generic"
    assert resolve_solar_panel_template_py(modelo="M2", tecnologia="HJT, Back Contact", specs={})["template_key"] == "generic"
    assert resolve_solar_panel_template_py(modelo="M3", tecnologia="Bifacial, TOPCon, N-type", specs={"bifacial": True})["template_key"] == "bifacial"
    assert resolve_solar_panel_template_py(modelo="Full Black 440W", tecnologia="TOPCon", specs={})["template_key"] == "full-black"
    assert resolve_solar_panel_template_py(modelo="Flex 200W", tecnologia="Flexible, Bifacial", specs={"form_factors": ["flexible"], "bifacial": True})["template_key"] == "flexible"
    assert resolve_solar_panel_template_py(modelo="BIPV Facade", tecnologia="BIPV", specs={"form_factors": ["bipv"]})["template_key"] == "bipv"


def test_normalize_row_enforces_commercial_policy_and_null_preservation() -> None:
    row = {
        "ID": "67439",
        "Modelo": "ZHU JKL132-C-(700-720)NB",
        "Fabricante": "Lu'an Solar",
        "Potencia_Wp": "710.0",
        "Eficiencia_Pct": "23.18",
        "Tecnologia": "Bifacial, TOPCon, N-type",
        "Spec_Product Warranty": "15 Years",
        "Spec_Power Warranty": "30 Years of 87.4 %",
        "Spec_Temperature": "45±2 °C",
        "Spec_Operating Temperature Range": "-40 - 85 °C",
        "Spec_Temperature Coefficient of Pmax": "-0.3 %/°C",
        "Spec_Temperature Coefficient of Voc": "-0.25 %/°C",
        "Spec_Temperature Coefficient of Isc": "0.046 %/°C",
        "Spec_Maximum System Voltage": "1500 V",
        "Spec_Panel Dimension (H/W/D)": "2384x1303x33 mm",
        "Spec_Weight": "39 kg",
    }
    norm = normalize_panel_row(row)
    assert norm["status"] == "draft"
    assert norm["price"] is None
    assert norm["price_mode"] == "hidden"
    assert norm["featured"] is False
    assert norm["sku"] == "AS-PV-67439"
    assert norm["visual"]["template_key"] == "bifacial"
    assert norm["specs"]["potencia_wp"] == 710.0
    assert norm["specs"]["eficiencia_pct"] == 23.18
    assert norm["specs"]["height_mm"] == 2384.0
    assert norm["specs"]["peso_kg"] == 39.0
    assert norm["eligible_for_draft_import"] is True


def test_detects_distributor_brand_conflict_and_power_mismatch() -> None:
    assert detect_model_brand_conflict("Vertex S+ TSM-NEG9RC.27 425-450W", "Varus Energy") == "Trina Solar"
    assert detect_model_brand_conflict("Vertex S+ TSM-NEG9RC.27 425-450W", "Trina Solar") is None

    mismatch = detect_power_model_mismatch("M12 Series MY-M12/120-575-595W", 565.0)
    assert mismatch is not None
    assert mismatch["type"] == "outside_model_range"
    assert detect_power_model_mismatch("M12 Series MY-M12/120-575-595W", 585.0) is None


def test_w16_reconcile_entities_never_auto_creates_companies() -> None:
    reconciled = reconcile_entities_against_catalog(
        ["Trina Solar", "AESOLAR", "Unknown Foreign Maker"],
        existing_brands=[{"id": 1, "name": "Trina Solar"}],
        existing_companies=[{"id": 10, "name": "Trina Solar Brasil"}, {"id": 20, "name": "AESOLAR"}],
    )
    assert reconciled["Trina Solar"]["resolution_status"] == "matched_brand_and_company"
    assert reconciled["AESOLAR"]["resolution_status"] == "matched_company_brand_pending"
    assert reconciled["Unknown Foreign Maker"]["resolution_status"] == "new_brand_candidate"
    assert all(v["auto_create_company"] is False for v in reconciled.values())

