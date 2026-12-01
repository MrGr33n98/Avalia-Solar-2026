"""Unit and CLI contract tests for cli-anything-avalia (Phase 5)."""

from __future__ import annotations

import json
import os
import tempfile
from typing import Any
from click.testing import CliRunner
import pytest

from cli_anything.avalia.avalia_cli import cli
from cli_anything.avalia.utils.avalia_backend import (
    AvaliaBackend,
    AvaliaBackendError,
    AvaliaValidationError,
    build_envelope,
    compute_image_dhash,
    sql_literal,
    transform_image_pillow,
    validate_reason,
)


def test_validate_reason_enforces_minimum_length() -> None:
    with pytest.raises(AvaliaValidationError):
        validate_reason("")
    with pytest.raises(AvaliaValidationError):
        validate_reason("abc")
    assert validate_reason("  Auditoria F0 validada  ") == "Auditoria F0 validada"


def test_sql_literal_escapes_strings_and_handles_types() -> None:
    assert sql_literal(None) == "NULL"
    assert sql_literal(True) == "TRUE"
    assert sql_literal(False) == "FALSE"
    assert sql_literal(42) == "42"
    assert sql_literal("O'Reilly") == "'O''Reilly'"


def test_build_envelope_structure() -> None:
    env = build_envelope("founder.briefing", "local", "R0", {"queues": {}}, dry_run=False, duration_ms=12)
    assert env["ok"] is True
    assert env["command"] == "founder.briefing"
    assert env["env"] == "local"
    assert env["risk_tier"] == "R0"
    assert env["dry_run"] is False
    assert env["meta"]["duration_ms"] == 12
    assert "timestamp" in env["meta"]


def test_founder_briefing_generates_recommendations() -> None:
    mock_payload = {
        "queues": {"pending_claims": 2, "pending_reviews": 5, "pending_changes": 0, "leads_last_24h": 3, "leads_total": 100},
        "companies": {"total": 585, "active": 580, "verified": 12, "with_paid_plan": 3},
        "plans_distribution": [],
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_payload))
    res = backend.founder_briefing()
    assert res["queues"]["pending_claims"] == 2
    assert len(res["recommended_founder_actions"]) == 2


def test_billing_drift_audit_healthy_when_prices_distinct() -> None:
    mock_payload = {
        "plans": [
            {"id": 1, "name": "Free", "price": 0.0, "is_public": True, "stripe_price_id_monthly": None, "stripe_price_id_yearly": None},
            {"id": 2, "name": "Essential", "price": 590.0, "is_public": True, "stripe_price_id_monthly": "price_ess_6m", "stripe_price_id_yearly": "price_ess_12m"},
            {"id": 3, "name": "Pro", "price": 1500.0, "is_public": True, "stripe_price_id_monthly": "price_pro_6m", "stripe_price_id_yearly": "price_pro_12m"},
            {"id": 4, "name": "Legacy 6m", "price": 330.0, "is_public": False, "stripe_price_id_monthly": None, "stripe_price_id_yearly": None},
        ],
        "paid_companies_without_stripe_sub": [{"id": 372, "name": "WEG", "plan_id": 3, "plan_name": "Pro"}],
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_payload))
    audit = backend.billing_drift_audit()
    assert audit["status"] == "healthy"
    assert audit["issues_count"] == 0
    assert audit["public_plans_count"] == 3


def test_billing_drift_audit_detects_identical_and_duplicate_prices() -> None:
    mock_payload = {
        "plans": [
            {"id": 2, "name": "Essential", "price": 590.0, "is_public": True, "stripe_price_id_monthly": "price_dup", "stripe_price_id_yearly": "price_dup"},
            {"id": 3, "name": "Pro", "price": 1500.0, "is_public": True, "stripe_price_id_monthly": "price_dup", "stripe_price_id_yearly": "price_pro_12m"},
        ],
        "paid_companies_without_stripe_sub": [],
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_payload))
    audit = backend.billing_drift_audit()
    assert audit["status"] == "drift_detected"
    codes = {i["code"] for i in audit["issues"]}
    assert "IDENTICAL_6M_12M_PRICE_ID" in codes
    assert "DUPLICATE_STRIPE_PRICE_ACROSS_PLANS" in codes


def test_company_health_calculates_5_dimensions_and_actions() -> None:
    mock_company = {
        "id": 944,
        "name": "GoodWe Brasil",
        "city": "Florianópolis",
        "state": "SC",
        "verified": True,
        "description": "Fabricante global de inversores solares e armazenamento de energia fotovoltaica.",
        "website": "https://goodwe.com.br",
        "phone": "+5511999999999",
        "whatsapp": "+5511999999999",
        "email_public": "contato@goodwe.com.br",
        "cnpj": "12345678000199",
        "latitude": -27.59,
        "longitude": -48.54,
        "working_hours": "08h-18h",
        "cta_whatsapp_enabled": True,
        "ga4_property_id": None,
        "plan_id": 3,
        "plan_name": "Plano Pro",
        "reviews_count": 2,
        "rating_avg": 4.8,
        "categories_count": 3,
        "unreplied_reviews_count": 1,
        "has_logo": 1,
        "has_banner": 0,
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_company))
    health = backend.company_health(944, with_actions=True)
    assert health["company_id"] == 944
    assert 60 <= health["score"] <= 95
    assert set(health["dimensions"].keys()) == {"profile", "reputation", "content", "discoverability", "integration"}
    action_ids = [a["id"] for a in health["next_best_actions"]]
    assert "reply_to_reviews" in action_ids
    assert "invite_reviews" in action_ids


def test_billing_grant_plan_dry_run_does_not_mutate() -> None:
    calls = []

    def fake_runner(_env: str, sql: str) -> str:
        calls.append(sql)
        return json.dumps({
            "company": {"id": 1137, "name": "Kaju Solar", "plan_id": 1, "status": "active"},
            "target_plan": {"id": 3, "name": "Plano Pro", "price": 1500.0},
        })

    backend = AvaliaBackend(env="local", runner=fake_runner)
    res = backend.billing_grant_plan(1137, 3, reason="Piloto comercial Founder", dry_run=True)
    assert res["applied"] is False
    assert res["before"]["plan_id"] == 1
    assert res["after"]["plan_id"] == 3
    assert len(calls) == 1
    assert "UPDATE" not in calls[0]


def test_reputation_moderate_validates_action_and_reason() -> None:
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: "{}")
    with pytest.raises(AvaliaValidationError):
        backend.reputation_moderate(10, "invalid_action", "Motivo válido", dry_run=True)
    with pytest.raises(AvaliaValidationError):
        backend.reputation_moderate(10, "approve", "curt", dry_run=True)


def test_cli_help_and_version() -> None:
    runner = CliRunner()
    res_help = runner.invoke(cli, ["--help"])
    assert res_help.exit_code == 0
    assert "founder" in res_help.output
    assert "billing" in res_help.output
    assert "company" in res_help.output

    res_ver = runner.invoke(cli, ["--version"])
    assert res_ver.exit_code == 0
    assert "0.15.0" in res_ver.output


def test_category_curate_faqs_fixes_broken_start_and_duplicates() -> None:
    mock_rows = [
        {"id": 1, "category_id": 90, "category_name": "Mercado Livre", "question": "O que é ACL?", "answer": "     o ambiente em que empresas compram energia.", "position": 0, "status": "published", "dup_rn": 1},
        {"id": 31, "category_id": 78, "category_name": "Painéis Solares", "question": "Quais são os tipos?", "answer": "Monocristalino.", "position": 2, "status": "published", "dup_rn": 2},
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_rows))
    res = backend.category_curate_faqs(reason="Curadoria category_faqs", dry_run=True)
    assert res["applied"] is False
    assert res["text_fixes_count"] == 1
    assert res["duplicates_to_remove_count"] == 1
    assert res["text_fixes"][0]["after_answer_start"].startswith("É o ambiente")


def test_category_generate_faqs_uses_bespoke_solar_bank() -> None:
    mock_cats = [
        {"id": 73, "name": "Energia Solar Comercial e Industrial", "seo_url": "energia-solar-comercial-industrial", "active_companies": 242}
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_cats))
    res = backend.category_generate_faqs(reason="Popular FAQs comerciais", category_id=73, dry_run=True)
    assert res["applied"] is False
    assert res["categories_to_populate_count"] == 1
    assert res["total_faqs_to_insert"] == 4
    assert "Média Tensão" in " ".join(res["categories"][0]["questions"])


def test_content_curate_company_faqs_detects_duplicates_and_short_questions() -> None:
    mock_faqs = [
        {"id": 17, "company_id": 944, "company_name": "GoodWe Brasil", "question": " O que é a GoodWe?", "answer": "Fabricante.", "status": "published", "dup_rn": 2},
        {"id": 29, "company_id": 530, "company_name": "Topsun", "question": "Financiamento", "answer": "Sim, em 60x.", "status": "published", "dup_rn": 1},
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_faqs))
    res = backend.content_curate_company_faqs(reason="Curadoria de FAQs", dry_run=True)
    assert res["applied"] is False
    assert res["untrimmed_faqs_count"] == 1
    assert res["duplicate_faqs_to_archive_count"] == 1
    assert res["malformed_short_questions_to_expand_count"] == 1
    assert "Topsun?" in res["malformed_short_questions"][0]["after_question"]


def test_category_merge_dry_run_rejects_same_id() -> None:
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: "{}")
    with pytest.raises(AvaliaValidationError):
        backend.category_merge(keep_id=70, drop_id=70, reason="Mesmo ID", dry_run=True)


def test_financing_seed_aneel_tariffs_dry_run() -> None:
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(["88"]))
    res = backend.financing_seed_aneel_tariffs(reason="Popular tarifas ANEEL", dry_run=True)
    assert res["applied"] is False
    assert res["existing_cached_prefixes_count"] == 1
    assert res["tariffs_to_seed_count"] == 13


def test_revenue_generate_roi_pitch_formats_message() -> None:
    mock_info = {
        "company": {"id": 530, "name": "Topsun", "city": "Joinville", "state": "SC", "verified": False, "plan_name": "Free", "plan_price": 0.0},
        "traffic": {"profile_views": 120, "whatsapp_clicks": 15, "cta_clicks": 8, "quote_clicks": 5},
        "intent": {"sessions_tracked": 4, "max_intent_score": 85, "total_hot_signals": 9},
        "regional_leads_open": 12,
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_info))
    res = backend.revenue_generate_roi_pitch(company_id=530, days=30)
    assert "Topsun" in res["outbound_whatsapp_pitch"]
    assert "120 visualizações" in res["outbound_whatsapp_pitch"]


def test_curation_infer_uf_from_ddd_recovers_state_and_city() -> None:
    mock_rows = [
        {"id": 336, "name": "Flexmatic Solar", "city": None, "state": None, "phone": "554836241514", "whatsapp": None, "digits": "554836241514"},
        {"id": 359, "name": "J3 Energia", "city": None, "state": None, "phone": None, "whatsapp": None, "digits": ""},
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_rows))
    res = backend.curation_infer_uf_from_ddd(reason="Recuperar UF via DDD ANATEL", fill_regional_city=True, dry_run=True)
    assert res["applied"] is False
    assert res["inferred_count"] == 1
    assert res["unresolved_count"] == 1
    assert res["inferred_companies"][0]["inferred_state"] == "SC"
    assert res["inferred_companies"][0]["inferred_city"] == "Florianópolis"


def test_company_fix_corrupted_coords_swaps_and_quarantines() -> None:
    mock_anomalies = [
        {"id": 989, "name": "Grupo Lethan", "city": "Cuiabá", "state": "MT", "latitude": -56.115, "longitude": -15.575, "status": "active"},
        {"id": 366, "name": "NeoCharge", "city": "Florianópolis", "state": "SC", "latitude": -23.561, "longitude": -23.561, "status": "active"},
        {"id": 23, "name": "Ionity", "city": "", "state": "AL", "latitude": 49.779, "longitude": 10.246, "status": "active"},
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_anomalies))
    res = backend.company_fix_corrupted_coords(reason="Corrigir coords corrompidas", quarantine_outside_brazil=True, dry_run=True)
    assert res["applied"] is False
    assert res["coords_fixed_count"] == 2
    assert res["foreign_quarantined_count"] == 0
    assert res["international_preserved_count"] == 1
    assert res["coord_fixes"][0]["after"]["latitude"] == -15.575


def test_curation_batch_deduplicate_dry_run() -> None:
    mock_groups = [
        {"norm_name": "duo soluções", "state": "SP", "keep_id": 485, "keep_name": "Duo Soluções", "drop_ids": [491, 508]}
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_groups))
    res = backend.curation_batch_deduplicate(reason="Deduplicar SP em lote", state="SP", dry_run=True)
    assert res["applied"] is False
    assert res["duplicate_groups_count"] == 1
    assert res["companies_to_deactivate_count"] == 2


def test_reputation_sync_ratings_dry_run() -> None:
    mock_drifted = [
        {"id": 1190, "name": "Trends Solar", "cached_count": -1, "cached_avg": 0.0, "actual_count": 0, "actual_avg": 0.0}
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_drifted))
    res = backend.reputation_sync_ratings(reason="Corrigir contador negativo", dry_run=True)
    assert res["applied"] is False
    assert res["drifted_companies_count"] == 1


def test_company_autofill_coords_uses_city_centroid_and_dict() -> None:
    mock_rows = [
        {"id": 1137, "name": "Kaju Energia Solar", "city": "Florianópolis", "state": "SC", "resolved_lat": None, "resolved_lng": None, "resolution_source": None},
        {"id": 1190, "name": "Trends Solar", "city": "São José", "state": "SC", "resolved_lat": -27.61, "resolved_lng": -48.63, "resolution_source": "city_centroid"},
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_rows))
    res = backend.company_autofill_coords(reason="Geocodificar SC", state="SC", dry_run=True)
    assert res["applied"] is False
    assert res["resolvable_companies_count"] == 2


def test_curation_normalize_whatsapp_links_generates_wa_me() -> None:
    mock_candidates = [
        {"id": 372, "name": "WEG", "city": "Jaraguá do Sul", "state": "SC", "whatsapp": "(47) 99999-8888", "phone": None, "whatsapp_url": None, "cta_whatsapp_enabled": True, "digits": "47999998888"}
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_candidates))
    res = backend.curation_normalize_whatsapp_links(reason="Gerar links wa.me", dry_run=True)
    assert res["applied"] is False
    assert res["companies_to_update_count"] == 1
    assert res["sample_updates"][0]["generated_whatsapp_url"] == "https://wa.me/5547999998888"


def test_founder_launch_readiness_calculates_10_pillars() -> None:
    mock_metrics = {
        "public_plans_count": 3,
        "paid_plans_valid_stripe": 2,
        "pro_companies_missing_flags": 0,
        "drifted_category_counters": 0,
        "active_companies_total": 100,
        "active_with_trust_score": 90,
        "active_with_coords": 95,
        "active_invalid_ufs": 0,
        "active_brands_count": 14,
        "placeholder_brands_count": 0,
        "active_with_seo_title": 95,
        "seo_landing_pages_count": 20,
        "expired_active_banners": 0,
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_metrics))
    res = backend.founder_launch_readiness()
    assert res["readiness_score_pct"] == 100
    assert res["passed_pillars_count"] == 10
    assert res["status"] == "ready"


def test_catalog_seed_solar_brands_identifies_placeholders_and_missing() -> None:
    mock_brands = [
        {"id": 1, "name": "WEG", "slug": "weg", "status": "active"},
        {"id": 2, "name": "Placeholder Brand A", "slug": "brand-a", "status": "active"},
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_brands))
    res = backend.catalog_seed_solar_brands(reason="Popular marcas oficiais", remove_placeholders=True, dry_run=True)
    assert res["applied"] is False
    assert len(res["placeholder_brands_found"]) == 1
    assert "GoodWe" in res["missing_canonical_brands_to_seed"]


def test_curation_normalize_locations_dry_run() -> None:
    mock_audit = {
        "invalid_uf_companies": [{"id": 32, "name": "GreenFlux", "city": "", "state": "HO"}],
        "unaccented_leads_count": 2,
        "unaccented_companies_count": 1,
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_audit))
    res = backend.curation_normalize_locations(reason="Normalizar cidades e UFs", fix_accents=True, dry_run=True)
    assert res["applied"] is False
    assert res["unaccented_leads_to_fix"] == 2
    assert res["invalid_uf_active_companies_count"] == 1


def test_financing_sanitize_options_dry_run() -> None:
    mock_opts = [
        {"id": 1, "institution_name": "BB", "credit_line": "Bradesco", "target_audience": "PF", "interest_rate_percent": 0.99, "active": True},
        {"id": 3, "institution_name": None, "credit_line": "MCMV", "target_audience": "PJ", "interest_rate_percent": 1.0, "active": True},
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_opts))
    res = backend.financing_sanitize_options(reason="Higienizar opções mockadas", dry_run=True)
    assert res["applied"] is False
    assert res["anomalous_active_options_count"] == 2


def test_company_grant_member_dry_run() -> None:
    mock_info = {
        "company": {"id": 944, "name": "GoodWe Brasil"},
        "user": {"id": 21, "email": "felipehhenriquee@gmail.com", "name": "Felipe", "company_id": None},
        "existing_member": None,
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_info))
    res = backend.company_grant_member(944, "felipehhenriquee@gmail.com", reason="Acesso B2B Founder", role="owner", dry_run=True)
    assert res["applied"] is False
    assert res["user_id"] == 21
    assert res["after"]["status"] == "active"


def test_company_sync_pro_flags_dry_run() -> None:
    mock_paid = [
        {"id": 372, "name": "WEG", "plan_id": 3, "plan_name": "Plano Pro", "plan_price": 1500.0, "verified": False, "social_proof_enabled": False, "cta_whatsapp_enabled": False, "p2p_chat_enabled": True}
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_paid))
    res = backend.company_sync_pro_flags(reason="Sincronizar flags T004 Spec 027", verify_companies=True, dry_run=True)
    assert res["applied"] is False
    assert res["companies_needing_sync_count"] == 1
    assert res["companies"][0]["after"]["social_proof_enabled"] is True
    assert res["companies"][0]["after"]["verified"] is True


def test_financing_simulate_calculates_kwp_and_payback() -> None:
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: "{}")
    sim = backend.financing_simulate(monthly_consumption_kwh=500, tariff_brl_per_kwh=1.0, peak_sun_hours=5.0)
    assert sim["engineering_estimate"]["system_kwp"] > 0
    assert sim["financial_estimate"]["monthly_savings_brl"] == 500.0
    assert "60m" in sim["financial_estimate"]["financing_simulations"]


def test_badge_grant_dry_run() -> None:
    mock_info = {
        "company": {"id": 944, "name": "GoodWe Brasil"},
        "badge": {"id": 1, "name": "Empresa Verificada 2026", "public_slug": "verificada-2026"},
        "already_granted": False,
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_info))
    res = backend.badge_grant(944, 1, reason="Concessão Founder", dry_run=True)
    assert res["applied"] is False
    assert res["after"]["granted"] is True


def test_leads_assign_dry_run() -> None:
    mock_info = {
        "lead": {"id": 50, "name": "João Silva", "city": "Florianópolis", "state": "SC", "company_id": None, "wizard_status": "verified"},
        "company": {"id": 944, "name": "GoodWe Brasil", "city": "Florianópolis", "state": "SC", "status": "active"},
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_info))
    res = backend.leads_assign(50, 944, reason="Match regional SC", dry_run=True)
    assert res["applied"] is False
    assert res["after"]["company_id"] == 944


def test_curation_merge_duplicates_dry_run_transfers_relations() -> None:
    mock_info = {
        "master": {"id": 485, "name": "Duo Soluções", "city": "Mococa", "state": "SP", "status": "active"},
        "duplicate": {"id": 508, "name": "Duo Soluções", "city": "Mococa", "state": "SP", "status": "active"},
        "relations_to_transfer": {"reviews": 3, "leads": 2, "categories": 1, "projects": 1},
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_info))
    res = backend.curation_merge_duplicates(keep_id=485, merge_id=508, reason="Fusão segura Mococa", dry_run=True)
    assert res["applied"] is False
    assert res["relations_to_transfer"]["reviews"] == 3
    assert res["after"]["duplicate_status"] == "inactive"


def test_curation_clean_stale_changes_dry_run() -> None:
    mock_stale = [
        {"id": 12, "company_id": 372, "change_type": "categories", "data": {"action": "remove"}, "created_at": "2026-03-11", "kept_newest_id": 17},
        {"id": 13, "company_id": 372, "change_type": "categories", "data": {"action": "remove"}, "created_at": "2026-03-12", "kept_newest_id": 17},
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_stale))
    res = backend.curation_clean_stale_changes(reason="Limpar duplicatas WEG", company_id=372, dry_run=True)
    assert res["applied"] is False
    assert res["stale_duplicates_count"] == 2
    assert res["stale_change_ids"] == [12, 13]


def test_billing_backfill_free_plan_dry_run() -> None:
    mock_info = {
        "free_plan": {"id": 1, "name": "Plano Free", "price": 0.0},
        "total_null_plan_companies": 582,
        "sample_ids": [10, 11, 12],
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_info))
    res = backend.billing_backfill_free_plan(reason="Backfill Spec 027 D5", batch_size=200, dry_run=True)
    assert res["applied"] is False
    assert res["free_plan_id"] == 1
    assert res["total_null_plan_companies"] == 582
    assert res["companies_to_update_in_batch"] == 3


def test_billing_check_entitlements_warns_on_missing_company_flags() -> None:
    mock_comp = {
        "id": 372,
        "name": "WEG",
        "status": "active",
        "verified": True,
        "social_proof_enabled": False,
        "cta_whatsapp_enabled": True,
        "financing_enabled": True,
        "p2p_chat_enabled": True,
        "plan_id": 3,
        "plan_status": "active",
        "plan_name": "Plano Pro",
        "plan_price": 1500.0,
        "plan_features_raw": None,
        "plan_features_json": {"verified_product": True, "social_proof": True, "projects_showcase": True},
        "published_projects_count": 0,
        "approved_reviews_count": 4,
        "active_stripe_subs_count": 0,
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_comp))
    res = backend.billing_check_entitlements(372)
    assert res["company_id"] == 372
    assert "social_proof" in res["enabled_plan_features"]
    assert len(res["entitlement_warnings"]) == 3


def test_storefront_approve_asset_dry_run() -> None:
    mock_asset = {"id": 5, "company_id": 372, "company_name": "WEG", "title": "Usina Solar 1MW", "status": "pending"}
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_asset))
    res = backend.storefront_approve_asset("project", 5, "approve", reason="Projeto validado", dry_run=True)
    assert res["applied"] is False
    assert res["after"]["status"] == "published"


def test_system_sync_all_counters_dry_run() -> None:
    mock_counts = {"categories_drifted": 12, "companies_reviews_drifted": 2, "companies_leads_drifted": 0}
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_counts))
    res = backend.system_sync_all_counters(reason="Sincronizar contadores globais", dry_run=True)
    assert res["applied"] is False
    assert res["total_drifted_records"] == 14


def test_seo_autofill_metadata_dry_run() -> None:
    mock_rows = [
        {"id": 100, "name": "Solar Sul", "city": "Curitiba", "state": "PR", "generated_seo_title": "Solar Sul - Energia Solar em Curitiba, PR | Avalia Solar", "generated_meta_description": "Confira..."}
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_rows))
    res = backend.seo_autofill_metadata("companies", reason="Preencher SEO faltante", state="PR", dry_run=True)
    assert res["applied"] is False
    assert res["records_to_update_count"] == 1


def test_cli_json_validation_error_returns_exit_code_2() -> None:
    runner = CliRunner()
    res = runner.invoke(
        cli,
        ["--json", "billing", "grant-plan", "--company", "372", "--plan", "3", "--reason", "no"],
    )
    assert res.exit_code == 2
    payload: Any = json.loads(res.output)
    assert payload["ok"] is False
    assert payload["risk_tier"] == "R3"
    assert payload["data"]["error"] == "validation_error"


def test_category_list_detects_counter_cache_drift() -> None:
    mock_cats = [
        {"id": 70, "name": "Instaladores Solares", "seo_url": "instaladores-solares", "parent_id": None, "kind": "service", "status": "active", "featured": True, "cached_companies_count": 10, "actual_companies_count": 15, "primary_companies_count": 12, "has_seo_title": True},
        {"id": 71, "name": "Categoria Vazia", "seo_url": "vazia", "parent_id": 70, "kind": "service", "status": "active", "featured": False, "cached_companies_count": 0, "actual_companies_count": 0, "primary_companies_count": 0, "has_seo_title": False},
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_cats))
    res = backend.category_list(empty_only=False)
    assert res["count"] == 2
    assert res["counter_cache_drift_count"] == 1

    res_empty = backend.category_list(empty_only=True)
    assert res_empty["count"] == 1
    assert res_empty["categories"][0]["id"] == 71


def test_category_assign_dry_run_preview() -> None:
    mock_info = {
        "company": {"id": 372, "name": "WEG", "city": "Jaraguá do Sul", "state": "SC", "primary_category_id": None},
        "category": {"id": 70, "name": "Instaladores Solares", "seo_url": "instaladores-solares", "status": "active"},
        "already_linked": False,
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_info))
    res = backend.category_assign(372, 70, reason="Categorização oficial de integrador", set_primary=True, dry_run=True)
    assert res["applied"] is False
    assert res["before"]["already_linked"] is False
    assert res["after"]["primary_category_id"] == 70


def test_curation_deactivate_duplicate_rejects_same_id() -> None:
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: "{}")
    with pytest.raises(AvaliaValidationError):
        backend.curation_deactivate_duplicate(485, 485, reason="Duplicata Mococa", dry_run=True)




# -------------------------------------------------------------------------
# ACTIVEADMIN PARITY UNIT TESTS (WAVE 10)
# -------------------------------------------------------------------------

def test_admin_companies_moderation_queue() -> None:
    mock_data = {
        "pending_count": 2,
        "companies": [
            {"id": 1198, "name": "AGIL SOLAR", "state": "SP", "city": "São José do Rio Preto", "moderation_status": "pending_review", "pending_claims_count": 1},
            {"id": 1200, "name": "SOUL ENERGY", "state": "SC", "city": "Joinville", "moderation_status": "pending_review", "pending_claims_count": 0},
        ],
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_data))
    res = backend.admin_companies_moderation_queue(limit=10, state="SP")
    assert res["pending_count"] == 2
    assert len(res["companies"]) == 2
    assert res["companies"][0]["id"] == 1198


def test_admin_companies_moderate_actions_and_validation() -> None:
    mock_company = {"id": 1198, "name": "AGIL SOLAR", "moderation_status": "pending_review", "status": "pending_review", "rejected_reason": None}
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_company))

    # Reject without reason must fail
    with pytest.raises(AvaliaBackendError):
        backend.admin_companies_moderate(1198, action="reject", reason=None, dry_run=True)

    # Reject with short reason (< 10 chars) must fail
    with pytest.raises(AvaliaBackendError):
        backend.admin_companies_moderate(1198, action="reject", reason="curto", dry_run=True)

    # Approve preview
    preview = backend.admin_companies_moderate(1198, action="approve", reason="Empresa analisada e aprovada", dry_run=True)
    assert preview["company_id"] == 1198
    assert preview["action"] == "approve"
    assert preview["applied"] is False


def test_admin_companies_show_inspector() -> None:
    mock_360 = {
        "identity": {"id": 372, "name": "WEG", "slug": "weg", "cnpj": "84.429.695/0001-11", "status": "active", "trust_score": 85},
        "operations": {"email": "contato@weg.net", "state": "SC", "city": "Jaraguá do Sul"},
        "comparator_profile": {"warranty_years": 25, "warranty_confirmed": True, "minimum_ticket": 15000},
        "seo_and_flags": {"seo_title": "WEG Solar", "verified": True},
        "scores": {"read_model_trust_score": 85.5, "read_model_ranking_score": 92.0},
        "categories": [{"id": 70, "name": "Instaladores Solares"}],
        "buttons": [{"id": 1, "label": "Falar no WhatsApp", "button_type": "whatsapp"}],
        "products": [],
        "faqs_count": 5,
        "members_count": 2,
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_360))
    res = backend.admin_companies_show(company_id=372)
    assert res["identity"]["name"] == "WEG"
    assert res["comparator_profile"]["warranty_years"] == 25
    assert len(res["categories"]) == 1


def test_admin_companies_update_validates_fields_and_reason() -> None:
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps({"id": 372, "name": "WEG"}))

    # Short reason fails
    with pytest.raises(AvaliaValidationError):
        backend.admin_companies_update(372, fields={"name": "WEG Solar"}, reason="abc", dry_run=True)

    # Empty/invalid fields fails
    with pytest.raises(AvaliaBackendError):
        backend.admin_companies_update(372, fields={"campo_invalido": 123}, reason="Atualização válida de teste", dry_run=True)

    # Valid update preview
    res = backend.admin_companies_update(372, fields={"city": "Blumenau", "state": "SC"}, reason="Atualização cadastral de filial", dry_run=True)
    assert res["applied"] is False
    assert res["fields_to_update"]["city"] == "Blumenau"


def test_admin_companies_sync_primary_category_dry_run() -> None:
    mock_analysis = {
        "candidates_count": 464,
        "sample": [{"id": 1, "name": "Solar A", "assigned_category_id": 70}],
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_analysis))
    res = backend.admin_companies_sync_primary_category(dry_run=True)
    assert res["candidates_count"] == 464
    assert res["applied"] is False
    assert len(res["sample_mappings"]) == 1


def test_admin_companies_sync_score_tables_dry_run() -> None:
    mock_res = {
        "drift_count": 18,
        "sample": [{"id": 372, "name": "WEG", "current_trust_score": 0, "target_trust_score": 85}],
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_res))
    res = backend.admin_companies_sync_score_tables(dry_run=True)
    assert res["drift_count"] == 18
    assert res["applied"] is False


def test_admin_categories_show_evaluates_indexability() -> None:
    mock_cat = {
        "details": {"id": 70, "name": "Instaladores Solares", "slug": "instaladores-solares", "companies_count": 10},
        "seo_advisory": {
            "description": "Texto curto",
            "word_count": 2,
            "published_faqs_count": 0,
            "active_solution_types_count": 0,
            "eligible_companies_count": 5,
        },
        "lead_wizard": {"versions_count": 1},
        "faqs": [],
        "solution_types": [],
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_cat))
    res = backend.admin_categories_show(category_id=70)
    assert res["details"]["id"] == 70
    seo = res["seo_advisory"]
    assert seo["indexable"] is False
    assert "LOW_DESCRIPTION_WORD_COUNT" in seo["reason_codes"]
    assert "INSUFFICIENT_PUBLISHED_FAQS" in seo["reason_codes"]
    assert "NO_ACTIVE_SOLUTION_TYPES" in seo["reason_codes"]


def test_admin_categories_solution_types_seed_defaults_preview() -> None:
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps({"id": 70, "name": "Instaladores Solares"}))
    res = backend.admin_categories_solution_types(category_id=70, action="seed_defaults", dry_run=True)
    assert res["applied"] is False
    assert res["action"] == "seed_defaults"
    assert len(res["solutions_to_seed"]) == 4


def test_admin_products_list_and_overview_360() -> None:
    mock_list = {
        "total_count": 1,
        "products": [
            {"id": 10, "name": "Inversor GoodWe 5kW", "sku": "GW5000-DNS-30", "price": 4500.0, "status": "active", "brand_name": "GoodWe"}
        ],
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_list))
    res = backend.admin_products_list()
    assert res["total_count"] == 1
    assert res["products"][0]["sku"] == "GW5000-DNS-30"

    mock_360 = {
        "product": {"id": 10, "name": "Inversor GoodWe 5kW", "sku": "GW5000-DNS-30", "price": 4500.0},
        "linked_companies": [{"company_id": 372, "company_name": "WEG", "relationship_type": "distributor"}],
        "offers": [{"id": 1, "company_name": "WEG", "price": 4400.0, "stock": 10, "installation_available": True}],
        "price_history": [],
    }
    backend_360 = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_360))
    res_360 = backend_360.admin_products_overview_360(product_id=10)
    assert res_360["product"]["name"] == "Inversor GoodWe 5kW"
    assert len(res_360["linked_companies"]) == 1
    assert len(res_360["offers"]) == 1


def test_admin_products_create_and_archive_dry_run() -> None:
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps({"id": 10, "name": "Inversor GoodWe 5kW", "status": "active"}))

    create_res = backend.admin_products_create(
        data={"name": "Módulo Canadian 550W", "sku": "CS6W-550MS", "price": 850.0, "stock": 50},
        reason="Novo módulo Tier 1 no catálogo",
        dry_run=True,
    )
    assert create_res["applied"] is False
    assert create_res["sku"] == "CS6W-550MS"

    archive_res = backend.admin_products_archive(10, reason="Produto descontinuado pelo fabricante", dry_run=True)
    assert archive_res["applied"] is False
    assert archive_res["new_status"] == "archived"


# -------------------------------------------------------------------------
# ENTERPRISE MEDIA & ACTIVESTORAGE TESTS (Phase 5)
# -------------------------------------------------------------------------

def test_admin_products_media_list_and_get() -> None:
    mock_list = [
        {
            "attachment_id": 465,
            "product_id": 6,
            "product_name": "Bateria Lynx",
            "product_sku": "LYNX-AG3",
            "product_image_url": "https://avalia-backups.nyc3.digitaloceanspaces.com/l686yyzh3rn3atvwlpdnpnzeeknk",
            "blob_id": 957,
            "blob_key": "l686yyzh3rn3atvwlpdnpnzeeknk",
            "filename": "LynxAG3.png",
            "content_type": "image/png",
            "byte_size": 165485,
            "service_name": "spaces",
            "created_at": "2026-07-20T20:08:31",
            "is_primary": True,
        }
    ]
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_list))
    res = backend.admin_products_media_list(product_id=6)
    assert res["total_attachments"] == 1
    assert res["attachments"][0]["formatted_size"] == "161.6 KB"
    assert res["attachments"][0]["is_primary"] is True
    assert "https://" in res["attachments"][0]["direct_url"]

    mock_get = {
        "attachment_id": 465,
        "attachment_name": "images",
        "record_type": "Product",
        "product_id": 6,
        "product_name": "Bateria Lynx",
        "product_sku": "LYNX-AG3",
        "product_status": "active",
        "current_product_image_url": "https://avalia-backups.nyc3.digitaloceanspaces.com/l686yyzh3rn3atvwlpdnpnzeeknk",
        "blob_id": 957,
        "blob_key": "l686yyzh3rn3atvwlpdnpnzeeknk",
        "filename": "LynxAG3.png",
        "content_type": "image/png",
        "byte_size": 165485,
        "checksum": "8f3f89ede53a9a58dc7562d006384b51",
        "service_name": "spaces",
        "metadata": '{"identified":true}',
        "blob_created_at": "2026-07-20T20:08:31",
        "attached_at": "2026-07-20T20:08:31",
    }
    backend_get = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_get))
    get_res = backend_get.admin_products_media_get(attachment_id=465)
    assert get_res["product_id"] == 6
    assert get_res["blob_key"] == "l686yyzh3rn3atvwlpdnpnzeeknk"
    assert get_res["is_primary"] is True


def test_admin_products_media_upload_validation_and_dry_run() -> None:
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: "{}")

    # 1. Non-existent file
    with pytest.raises(AvaliaValidationError) as exc:
        backend.admin_products_media_upload(product_id=6, file_path="/tmp/non_existent_file.png", dry_run=True)
    assert "não encontrado" in str(exc.value)

    # Create dummy temp file
    with tempfile.NamedTemporaryFile(suffix=".txt", delete=False) as tf:
        tf.write(b"invalid format content")
        txt_path = tf.name

    try:
        # 2. Invalid mime type
        with pytest.raises(AvaliaValidationError) as exc_mime:
            backend.admin_products_media_upload(product_id=6, file_path=txt_path, dry_run=True)
        assert "Tipo MIME" in str(exc_mime.value)
    finally:
        if os.path.exists(txt_path):
            os.remove(txt_path)

    # 3. Plan limit exceeded
    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as pf:
        pf.write(b"\x89PNG\r\n\x1a\n" + b"\x00" * 1024)
        png_path = pf.name

    try:
        mock_prod_full = {
            "id": 6,
            "name": "Bateria Lynx",
            "sku": "LYNX-AG3",
            "company_id": 372,
            "plan_name": "Plano Free",
            "plan_tier": "free",
            "current_image_count": 1,  # Free plan allows 1
        }
        backend_limit = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_prod_full))
        with pytest.raises(AvaliaValidationError) as exc_limit:
            backend_limit.admin_products_media_upload(product_id=6, file_path=png_path, dry_run=True)
        assert "limite de 1 imagens" in str(exc_limit.value)

        # 4. Valid upload dry-run
        mock_prod_ok = {
            "id": 6,
            "name": "Bateria Lynx",
            "sku": "LYNX-AG3",
            "company_id": 372,
            "plan_name": "Plano Pro",
            "plan_tier": "pro",
            "current_image_count": 1,  # Pro allows 5
        }
        backend_ok = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_prod_ok))
        upload_res = backend_ok.admin_products_media_upload(
            product_id=6,
            file_path=png_path,
            set_primary=True,
            reason="Adicionar foto em perspectiva do inversor",
            dry_run=True,
        )
        assert upload_res["applied"] is False
        assert len(upload_res["key"]) == 28
        assert upload_res["content_type"] == "image/png"
        assert upload_res["slots_remaining"] == 3
        assert upload_res["set_primary"] is True
    finally:
        if os.path.exists(png_path):
            os.remove(png_path)


def test_admin_products_media_import_url_dry_run() -> None:
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: "{}")

    # Invalid URL syntax
    with pytest.raises(AvaliaValidationError):
        backend.admin_products_media_import_url(product_id=6, url="ftp://invalid.com/img.jpg", dry_run=True)

    # Valid URL dry run
    mock_prod = {
        "id": 6,
        "name": "Bateria Lynx",
        "sku": "LYNX-AG3",
        "company_id": None,
        "plan_tier": "canonical",
        "current_image_count": 2,
    }
    backend_import = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_prod))
    import_res = backend_import.admin_products_media_import_url(
        product_id=6,
        url="https://fabricante.com.br/inversores/lynx-high-res.webp",
        set_primary=True,
        reason="Importar foto oficial do portal técnico do fabricante",
        dry_run=True,
    )
    assert import_res["applied"] is False
    assert import_res["inferred_filename"] == "lynx-high-res.webp"
    assert import_res["content_type"] == "image/webp"
    assert import_res["set_primary"] is True


def test_admin_products_media_bulk_upload_matching() -> None:
    with tempfile.TemporaryDirectory() as tmp_dir:
        f1 = os.path.join(tmp_dir, "GW5000-DNS-30_frontal.png")
        f2 = os.path.join(tmp_dir, "UNKNOWN-SKU-999.webp")
        with open(f1, "wb") as fh1:
            fh1.write(b"dummy")
        with open(f2, "wb") as fh2:
            fh2.write(b"dummy")

        mock_prods = [
            {
                "id": 10,
                "sku": "GW5000-DNS-30",
                "name": "Inversor GoodWe 5kW",
                "company_id": None,
                "plan_tier": "canonical",
                "current_count": 0,
            }
        ]
        backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_prods))
        res = backend.admin_products_media_bulk_upload(dir_path=tmp_dir, match_by="sku", dry_run=True)

        assert res["total_files_found"] == 2
        assert res["matched_files"] == 1
        assert res["unmatched_files"] == 1
        assert res["eligible_for_upload"] == 1
        assert res["applied"] is False
        assert res["matches"][0]["product_sku"] == "GW5000-DNS-30"


def test_admin_products_media_remove_and_primary_dry_run() -> None:
    mock_remove = {
        "attachment_id": 465,
        "product_id": 6,
        "blob_id": 957,
        "blob_key": "l686yyzh3rn3atvwlpdnpnzeeknk",
        "filename": "LynxAG3.png",
        "product_name": "Bateria Lynx",
        "product_sku": "LYNX-AG3",
        "image_url": "https://avalia-backups.nyc3.digitaloceanspaces.com/l686yyzh3rn3atvwlpdnpnzeeknk",
        "total_blob_references": 1,
    }
    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_remove))
    rem_res = backend.admin_products_media_remove(attachment_id=465, reason="Substituição por nova foto 4K", dry_run=True)
    assert rem_res["applied"] is False
    assert rem_res["is_orphan_after_delete"] is True
    assert rem_res["blob_key"] == "l686yyzh3rn3atvwlpdnpnzeeknk"

    mock_primary = {
        "id": 465,
        "key": "l686yyzh3rn3atvwlpdnpnzeeknk",
        "filename": "LynxAG3.png",
        "product_name": "Bateria Lynx",
        "product_sku": "LYNX-AG3",
        "current_image_url": "https://example.com/old.jpg",
    }
    backend_primary = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_primary))
    prim_res = backend_primary.admin_products_media_primary(
        product_id=6,
        attachment_id=465,
        reason="Definir foto master oficial no catálogo",
        dry_run=True,
    )
    assert prim_res["applied"] is False
    assert prim_res["product_id"] == 6
    assert "https://" in prim_res["new_image_url"]


def test_admin_products_media_optimize_duplicates_missing_and_doctor() -> None:
    # 1. Optimize
    mock_opt_items = [
        {
            "attachment_id": 1,
            "product_id": 5,
            "product_name": "Inversor WEG",
            "product_sku": "WEG-5K",
            "blob_id": 827,
            "blob_key": "hw5rng8w1y40w2clv6fprwyxa9nc",
            "filename": "inversor weg com espaco.PNG",
            "content_type": "image/png",
            "byte_size": 350000,
        }
    ]
    backend_opt = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_opt_items))
    opt_res = backend_opt.admin_products_media_optimize()
    assert opt_res["total_images_scanned"] == 1
    assert opt_res["optimization_candidates_count"] == 1
    assert opt_res["candidates"][0]["estimated_savings_kb"] == 239.3

    # 2. Duplicates
    mock_dups = [
        {
            "checksum": "8f3f89ede53a9a58dc7562d006384b51",
            "byte_size": 200000,
            "filename": "painel.jpg",
            "attachment_count": 3,
            "product_count": 2,
            "appearances": [{"attachment_id": 1, "product_id": 5}, {"attachment_id": 2, "product_id": 6}],
        }
    ]
    backend_dup = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_dups))
    dup_res = backend_dup.admin_products_media_duplicates()
    assert dup_res["duplicate_clusters_count"] == 1
    assert dup_res["wasted_storage_mb"] == 0.38

    # 3. Missing
    mock_prods_missing = [
        {"id": 5, "name": "Inversor WEG", "sku": "WEG-5K", "status": "active", "company_id": None, "image_url": "https://img.com/a.jpg", "attachment_count": 1},
        {"id": 7, "name": "Módulo Trina 500W", "sku": "TRINA-500", "status": "active", "company_id": None, "image_url": None, "attachment_count": 0},
    ]
    backend_mis = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_prods_missing))
    mis_res = backend_mis.admin_products_media_missing()
    assert mis_res["total_products"] == 2
    assert mis_res["covered_products"] == 1
    assert mis_res["missing_products"] == 1
    assert mis_res["coverage_percentage"] == 50.0

    # 4. Doctor
    mock_doc = {
        "total_blobs": 954,
        "total_attachments": 442,
        "orphan_blobs": 12,
        "total_storage_bytes": 104857600,
        "services": [{"service_name": "spaces", "count": 949, "bytes": 100000000}],
        "records": [{"record_type": "Product", "name": "images", "count": 2}],
        "products_total": 3,
        "products_with_media": 2,
        "companies_total": 472,
        "companies_with_logo": 223,
    }
    backend_doc = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_doc))
    doc_res = backend_doc.admin_products_media_doctor()
    assert doc_res["status"] == "HEALTHY"
    assert doc_res["product_media_coverage_pct"] == 66.7


def test_cli_products_media_e2e_invocations() -> None:
    runner = CliRunner()
    res1 = runner.invoke(cli, ["admin", "products", "media", "--help"])
    assert res1.exit_code == 0
    assert "Enterprise Media" in res1.output

    res2 = runner.invoke(cli, ["products", "media", "--help"])
    assert res2.exit_code == 0
    assert "bulk-upload" in res2.output
    assert "doctor" in res2.output
    assert "upload" in res2.output

    res3 = runner.invoke(cli, ["catalog", "media", "--help"])
    assert res3.exit_code == 0
    assert "duplicates" in res3.output



def test_admin_products_media_wave12_curation(tmp_path) -> None:
    # 1. import-csv dry run
    csv_file = tmp_path / "test_import.csv"
    csv_file.write_text("product_id,sku,url,set_primary,alt_text\n5,WEG-5K,https://example.com/inv.jpg,true,Inversor Solar\n", encoding="utf-8")

    backend = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps({"success": True}))
    csv_res = backend.admin_products_media_import_csv(csv_path=str(csv_file), reason="Teste import", dry_run=True)
    assert csv_res["applied"] is False
    assert csv_res["total_rows"] == 1
    assert len(csv_res["valid_rows"]) == 1
    assert csv_res["valid_rows"][0]["product_id"] == 5
    assert csv_res["valid_rows"][0]["set_primary"] is True

    # 2. replace dry run
    mock_att = {
        "attachment_id": 465, "product_id": 6, "name": "images", "blob_id": 999,
        "key": "l686yyzh3rn3atvwlpdnpnzeeknk", "filename": "Lynx.png",
        "byte_size": 165485, "content_type": "image/png", "product_name": "Bateria Lynx", "image_url": None
    }
    backend_rep = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_att))
    dummy_img = tmp_path / "new_lynx.png"
    dummy_img.write_bytes(b"dummy image bytes")
    rep_res = backend_rep.admin_products_media_replace(
        product_id=6, attachment_id=465, file_path_or_url=str(dummy_img), reason="Nova foto oficial", dry_run=True
    )
    assert rep_res["applied"] is False
    assert rep_res["product_id"] == 6
    assert rep_res["old_filename"] == "Lynx.png"

    # 3. reorder dry run
    mock_reorder_existing = [
        {"attachment_id": 465, "blob_id": 999, "key": "key1", "filename": "lynx1.png"},
        {"attachment_id": 466, "blob_id": 1000, "key": "key2", "filename": "lynx2.png"},
    ]
    backend_reorder = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_reorder_existing))
    reorder_res = backend_reorder.admin_products_media_reorder(
        product_id=6, attachment_ids=[466, 465], reason="Alterar capa", dry_run=True
    )
    assert reorder_res["applied"] is False
    assert reorder_res["new_order"][0]["attachment_id"] == 466
    assert reorder_res["new_order"][0]["position"] == 1
    assert reorder_res["new_order"][1]["position"] == 2

    # 4. low-resolution audit
    mock_low_res = [
        {
            "product_id": 5, "product_name": "Inversor WEG", "sku": "WEG-5K",
            "attachment_id": 335, "blob_id": 827, "filename": "small.png",
            "byte_size": 15000, "content_type": "image/png", "key": "k1",
            "metadata": {"width": 400, "height": 400}
        }
    ]
    backend_low = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_low_res))
    low_res = backend_low.admin_products_media_low_resolution(min_width=800, min_height=800)
    assert low_res["total_images_checked"] == 1
    assert low_res["low_resolution_count"] == 1
    assert "Largura 400px < 800px" in low_res["items"][0]["reasons"][0]

    # 5. alt-text audit and update preview
    mock_alt_list = [
        {"product_id": 6, "product_name": "Bateria Lynx", "sku": "LYNX-G3", "attachment_id": 465, "blob_id": 999, "filename": "Lynx.png", "key": "k1", "metadata": {}}
    ]
    backend_alt = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_alt_list))
    alt_audit = backend_alt.admin_products_media_alt_text(product_id=6)
    assert alt_audit["missing_alt_count"] == 1

    alt_update_prev = backend_alt.admin_products_media_alt_text(
        product_id=6, attachment_id=465, alt_text="Bateria GoodWe Lynx Home U", reason="SEO alt text", dry_run=True
    )
    assert alt_update_prev["applied"] is False
    assert alt_update_prev["new_alt_text"] == "Bateria GoodWe Lynx Home U"


def test_admin_products_media_wave13_processing_suite(tmp_path, monkeypatch) -> None:
    # 1. Pillow transform helper
    try:
        from PIL import Image
        import io
        img = Image.new("RGB", (200, 100), color=(255, 0, 0))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        raw_bytes = buf.getvalue()

        # Transform to 1:1 and WebP
        trans_bytes, mime, w, h = transform_image_pillow(raw_bytes, target_format="webp", aspect_ratio="1:1")
        assert mime == "image/webp"
        assert w == h == 100  # min_dim of 200x100 is 100

        # dHash computation
        dhash1 = compute_image_dhash(raw_bytes)
        dhash2 = compute_image_dhash(raw_bytes)
        assert len(dhash1) == 16
        assert dhash1 == dhash2
    except ImportError:
        pass

    # Mock download_spaces_object to avoid network timeouts in unit tests
    monkeypatch.setattr("cli_anything.avalia.utils.avalia_backend.download_spaces_object", lambda _k: raw_bytes)
    # 2. Hash and near-duplicate detection in backend
    mock_hashes = [
        {"product_id": 5, "product_name": "P1", "sku": "S1", "attachment_id": 1, "blob_id": 1, "filename": "a.jpg", "key": "k1", "checksum": "chk1", "byte_size": 50000},
        {"product_id": 6, "product_name": "P2", "sku": "S2", "attachment_id": 2, "blob_id": 2, "filename": "b.jpg", "key": "k2", "checksum": "chk2", "byte_size": 50000},
    ]
    backend_h = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_hashes))
    # Mock download_spaces_object inside backend_h if needed
    h_res = backend_h.admin_products_media_hash()
    assert h_res["total_computed"] == 2


def test_admin_products_media_wave14_dam_and_documents(tmp_path) -> None:
    # 1. Metadata inspection
    mock_meta = {
        "attachment_id": 465, "product_id": 6, "name": "images", "attached_at": "2026-03-24T12:00:00Z",
        "blob_id": 999, "key": "l686yyzh3rn3atvwlpdnpnzeeknk", "filename": "Lynx.png",
        "content_type": "image/png", "metadata": "{\"width\": 1200, \"height\": 1200}",
        "byte_size": 165485, "checksum": "md5chk", "blob_created_at": "2026-03-24T12:00:00Z",
        "product_name": "Bateria Lynx", "sku": "LYNX-G3"
    }
    backend_m = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_meta))
    m_res = backend_m.admin_products_media_metadata(attachment_id=465)
    assert m_res["attachment_id"] == 465
    assert m_res["metadata_parsed"]["width"] == 1200

    # 2. Sources audit
    mock_sources = [
        {"product_id": 5, "product_name": "P1", "sku": "S1", "image_url": "https://avalia-backups.nyc3.digitaloceanspaces.com/k1", "attachment_id": 1, "filename": "a.png", "metadata": {}, "key": "k1"},
        {"product_id": 7, "product_name": "P3", "sku": "S3", "image_url": "https://oem-solar.com/inv.jpg", "attachment_id": None, "filename": None, "metadata": {}, "key": None},
    ]
    backend_s = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_sources))
    s_res = backend_s.admin_products_media_sources()
    assert s_res["total_items"] == 2
    assert "spaces_managed" in s_res["sources"]
    assert "external_oem_url" in s_res["sources"]

    # 3. Licenses
    mock_lic = [
        {"product_id": 6, "product_name": "Bateria Lynx", "attachment_id": 465, "blob_id": 999, "filename": "Lynx.png", "metadata": {}}
    ]
    backend_lic = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_lic))
    lic_res = backend_lic.admin_products_media_licenses(product_id=6)
    assert lic_res["compliant"] is False

    lic_update = backend_lic.admin_products_media_licenses(
        product_id=6, attachment_id=465, license_type="OEM_OFFICIAL", copyright_holder="GoodWe Power", reason="Licença OEM", dry_run=True
    )
    assert lic_update["applied"] is False
    assert lic_update["new_license"] == "OEM_OFFICIAL"

    # 4. Scorecard Validation
    mock_val_prod = {
        "id": 6, "name": "Bateria Lynx", "sku": "LYNX-G3", "image_url": "https://img.com/lynx.png",
        "attachments": [
            {"attachment_id": 465, "blob_id": 999, "filename": "Lynx.png", "byte_size": 165485, "content_type": "image/png", "key": "k1", "metadata": {"alt_text": "Bateria Solar", "license": "OEM_OFFICIAL"}}
        ]
    }
    backend_val = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_val_prod))
    val_res = backend_val.admin_products_media_validate(product_id=6)
    assert val_res["score"] == 100
    assert val_res["status"] == "PASS"

    # 5. Documents (DAM) - list, upload dry run, remove dry run
    mock_docs = [
        {"id": 10, "title": "Datasheet Oficial", "kind": "document", "metadata": {"doc_type": "datasheet"}, "created_at": "2026-03-24", "attachment_id": 50, "filename": "datasheet.pdf", "byte_size": 1048576, "key": "kpdf", "content_type": "application/pdf"}
    ]
    backend_doc = AvaliaBackend(env="local", runner=lambda _e, _s: json.dumps(mock_docs))
    doc_list = backend_doc.admin_products_documents(product_id=6, action="list")
    assert doc_list["total_documents"] == 1
    assert doc_list["documents"][0]["title"] == "Datasheet Oficial"

    dummy_pdf = tmp_path / "manual.pdf"
    dummy_pdf.write_bytes(b"%PDF-1.4 dummy content")
    doc_up = backend_doc.admin_products_documents(
        product_id=6, action="upload", file_path=str(dummy_pdf), title="Manual Técnico", doc_type="manual", reason="Upload de manual", dry_run=True
    )
    assert doc_up["applied"] is False
    assert doc_up["title"] == "Manual Técnico"


def test_cli_products_media_and_documents_help() -> None:
    runner = CliRunner()
    # Check all new commands exist in help
    res = runner.invoke(cli, ["products", "media", "--help"])
    assert res.exit_code == 0
    commands_to_check = [
        "import-csv", "replace", "reorder", "broken", "low-resolution", "alt-text",
        "convert", "compress", "resize", "crop", "background", "hash",
        "download", "metadata", "sources", "licenses", "validate", "match"
    ]
    for cmd in commands_to_check:
        assert cmd in res.output, f"Comando '{cmd}' ausente em 'products media --help'"

    # Check documents command in all 3 namespaces
    for ns in [["products", "documents", "--help"], ["catalog", "documents", "--help"], ["admin", "products", "documents", "--help"]]:
        r = runner.invoke(cli, ns)
        assert r.exit_code == 0
        assert "Digital Asset Management" in r.output
