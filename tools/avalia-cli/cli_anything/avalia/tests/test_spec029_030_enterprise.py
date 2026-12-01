"""Comprehensive unit, contract, statistical and registry tests for Spec 029 + Spec 030 Enterprise CLI (v0.14.0)."""

from __future__ import annotations

import json
import pytest
from click.testing import CliRunner

from cli_anything.avalia.avalia_cli import cli
from cli_anything.avalia.modules.db_helpers import (
    brl,
    build_nfc_ndef_provision,
    build_utm_url,
    compute_ab_sample_size,
    compute_ab_significance,
    compute_ice_score,
    compute_rice_score,
    format_brl_cents,
    safe_ident,
)
from cli_anything.avalia.modules.governance import _collect_all_tools
from cli_anything.avalia.utils.avalia_backend import AvaliaValidationError


# ── 1. Helper & Security Unit Tests ──

def test_safe_ident_blocks_sql_injection() -> None:
    assert safe_ident("billing_company_subscriptions") == "billing_company_subscriptions"
    for bad in ("users; DROP TABLE users;--", "companies WHERE 1=1", "123abc", "", "a-b"):
        with pytest.raises(AvaliaValidationError):
            safe_ident(bad)


def test_brl_currency_formatting() -> None:
    assert brl(1234.5) == "R$ 1.234,50"
    assert format_brl_cents(9990) == "R$ 99,90"
    assert brl(0) == "R$ 0,00"


# ── 2. Growth Statistical Engine Tests (Spec 030) ──

def test_ice_and_rice_scores() -> None:
    ice = compute_ice_score(9, 8, 7)
    assert ice["ice_score"] == 8.0
    assert ice["priority_tier"] == "P0_IMMEDIATE"

    rice = compute_rice_score(reach=1000, impact=2.0, confidence_pct=80.0, effort_weeks=2.0)
    assert rice["rice_score"] == 800.0

    with pytest.raises(AvaliaValidationError):
        compute_ice_score(12, 5, 5)
    with pytest.raises(AvaliaValidationError):
        compute_rice_score(100, 1, 80, 0)


def test_ab_sample_size_and_significance() -> None:
    sample = compute_ab_sample_size(baseline_rate=0.05, mde_relative=0.20, alpha=0.05, power=0.80)
    assert sample["sample_per_variant"] > 5000
    assert sample["total_sample_required"] == sample["sample_per_variant"] * 2

    sig = compute_ab_significance(ctrl_vis=5000, ctrl_conv=200, var_vis=5000, var_conv=280)
    assert sig["verdict"] == "WINNER_VARIANT"
    assert sig["statistically_significant_95"] is True
    assert sig["relative_lift_pct"] == 40.0

    inconclusive = compute_ab_significance(ctrl_vis=100, ctrl_conv=5, var_vis=100, var_conv=6)
    assert inconclusive["verdict"] == "INCONCLUSIVE"


# ── 3. UTM Taxonomy & NFC/QR Provisioning Tests ──

def test_utm_builder_normalizes_and_validates() -> None:
    res = build_utm_url(
        "https://www.avaliasolar.com.br/empresas/solar-pro",
        source="WhatsApp",
        medium="Direct",
        campaign="Pos_Venda",
        content="Btn_Top",
    )
    assert "utm_source=whatsapp" in res["utm_url"]
    assert "utm_medium=direct" in res["utm_url"]
    assert "utm_campaign=pos_venda" in res["utm_url"]
    assert "utm_content=btn_top" in res["utm_url"]

    with pytest.raises(AvaliaValidationError):
        build_utm_url("javascript:alert(1)", "x", "y", "z")


def test_nfc_ndef_provisioning_deterministic_uid_and_batch() -> None:
    uid_prov = build_nfc_ndef_provision(company_id=42, company_slug="solar-sul", device_uid="04:a1:2b:99", campaign="instalacao")
    assert uid_prov["company_id"] == 42
    assert uid_prov["ndef_record_type"] == "URI"
    assert "utm_source=nfc_card" in uid_prov["ndef_uri"]
    assert uid_prov["device_hash"] == build_nfc_ndef_provision(42, "solar-sul", "04:A1:2B:99", "instalacao")["device_hash"]

    batch = build_nfc_ndef_provision(company_id=42, batch_prefix="AS-NFC", count=3, channel="nfc")
    assert batch["count"] == 3
    assert len(batch["devices"]) == 3


# ── 4. Full 11-Pillar Command Registration & Tool Registry Tests ──

def test_all_11_pillars_registered_in_cli() -> None:
    tools = _collect_all_tools(cli)
    ids = {t["id"] for t in tools}
    assert len(tools) >= 450

    required_commands = [
        # Pillar 01 — Governance
        "tools.list", "tools.search", "tools.describe", "tools.coverage",
        "auth.whoami", "auth.check", "context.show", "context.validate-tenant",
        "policy.rules", "policy.check", "plan.simulate", "audit.trail", "audit.domain-events",
        # Pillar 02 & 03 — CRM Enterprise + WAHA
        "crm.accounts", "crm.contacts", "crm.opportunities", "crm.pipelines",
        "crm.qualification", "crm.tasks", "crm.inbox", "crm.reports",
        "crm.email.accounts", "crm.email.threads", "crm.email.sequences",
        "waha.doctor", "waha.sessions", "waha.messages", "waha.outbox", "waha.webhooks",
        # Pillar 04 & 05 — Marketplace & PIM
        "company.documents", "company.service-areas", "company.onboarding", "company.verification",
        "company.members", "company.enrich", "company.import",
        "category.redirects", "category.wizard", "brands.list", "brands.audit", "services.list",
        "storefront.projects", "storefront.assets", "storefront.materials", "storefront.lead-forms",
        "products.specifications", "products.spec-templates", "products.quality", "products.pricing",
        "products.distributors", "products.lifecycle", "products.import", "products.bulk", "products.export",
        # Pillar 06 — Reviews, Collection QR/NFC, Trust & Ranking
        "reviews.list", "reviews.moderation", "reviews.fraud", "reviews.criteria",
        "reviews.forms", "reviews.invitations", "reviews.voice",
        "reviews.collection.qr", "reviews.collection.nfc", "reviews.collection.nfc-provision",
        "reviews.collection.nfc-assign", "reviews.collection.nfc-redirect", "reviews.collection.nfc-fulfillment",
        "reviews.collection.links", "reviews.collection.campaigns", "reviews.collection.analytics",
        "reviews.collection.entitlements", "reviews.collection.security",
        "trust.explain", "trust.leaderboard", "ranking.audit", "ranking.snapshots",
        # Pillar 07 — Billing, Proposals & Projects
        "billing.subscriptions", "billing.stripe", "billing.entitlements", "billing.recovery", "billing.revenue",
        "leads.distribution", "proposals.list", "proposals.versions", "proposals.items", "proposals.analytics",
        "projects.list", "projects.milestones",
        # Pillar 08 — Analytics, Intent & Demand
        "analytics.tracking", "analytics.attribution", "analytics.reconciliation", "analytics.ga4", "analytics.posthog",
        "intent.scores", "intent.explain", "intent.activities", "intent.history",
        "demand.segments", "demand.providers", "demand.sync-jobs", "demand.audit",
        # Pillar 09 — Growth Enterprise (Spec 030)
        "growth.north-star", "growth.daily-briefing", "growth.weekly-review", "growth.health",
        "growth.funnel", "growth.bottlenecks", "growth.opportunities", "growth.alerts",
        "growth.acquisition.channels", "growth.acquisition.utm-build", "growth.acquisition.cac-ltv",
        "growth.seo.dashboard", "growth.seo.programmatic", "growth.aeo.entity-graph",
        "growth.marketplace.liquidity", "growth.marketplace.geo-gaps", "growth.marketplace.category-gaps",
        "growth.plg.activation", "growth.plg.pql", "growth.companies.unclaimed", "growth.companies.badges-impact",
        "growth.cro.cta-performance", "growth.cro.quote-wizard",
        "growth.revenue.mrr", "growth.revenue.churn", "growth.retention.nps", "growth.retention.health-scores",
        "growth.referral.overview", "growth.partners.overview", "growth.content.roi",
        "growth.paid.overview", "growth.tracking.audit", "growth.reputation.flywheel",
        "growth.experiments.ice-score", "growth.experiments.rice-score",
        "growth.experiments.sample-size", "growth.experiments.evaluate",
        "growth.loops.audit", "growth.autopilot.daily-plan",
        # Pillar 10 — Identity, LGPD, Notifications, Chat, Social, Community
        "users.list", "users.audit", "privacy.consents", "privacy.lgpd-audit",
        "notifications.list", "messaging.conversations", "chat.sessions",
        "reviewer.profiles", "reviewer.publications", "social.publications", "social.analytics",
        "groups.list", "moderation.reports", "moderation.forum",
        # Pillar 11 — DevOps, Workflows, Cron, Jobs & MCP
        "ops.containers", "ops.database", "ops.logs", "ops.backups", "ops.webhooks",
        "workflow.list", "cron.list", "jobs.queues", "mcp.approvals", "mcp.credentials",
    ]
    missing = [cmd for cmd in required_commands if cmd not in ids]
    assert not missing, f"Missing expected enterprise CLI commands: {missing}"


def test_cli_offline_commands_json_contract() -> None:
    runner = CliRunner()

    res_tools = runner.invoke(cli, ["--json", "tools", "search", "growth"])
    assert res_tools.exit_code == 0, res_tools.output
    payload = json.loads(res_tools.output)
    assert payload["ok"] is True
    assert payload["data"]["matched_count"] >= 35

    res_desc = runner.invoke(cli, ["--json", "tools", "describe", "growth.experiments.evaluate"])
    assert res_desc.exit_code == 0, res_desc.output
    desc = json.loads(res_desc.output)["data"]
    assert desc["found"] is True
    assert "input_schema" in desc
    assert "control_visitors" in desc["input_schema"]["properties"]

    res_ice = runner.invoke(cli, ["--json", "growth", "experiments", "ice-score", "--name", "CTA WhatsApp", "--impact", "9", "--confidence", "8", "--ease", "7"])
    assert res_ice.exit_code == 0, res_ice.output
    assert json.loads(res_ice.output)["data"]["ice_score"] == 8.0

    res_ab = runner.invoke(
        cli,
        ["--json", "growth", "experiments", "evaluate",
         "--control-visitors", "5000", "--control-conversions", "200",
         "--variant-visitors", "5000", "--variant-conversions", "280"],
    )
    assert res_ab.exit_code == 0, res_ab.output
    assert json.loads(res_ab.output)["data"]["verdict"] == "WINNER_VARIANT"

    res_utm = runner.invoke(
        cli,
        ["--json", "growth", "acquisition", "utm-build", "https://www.avaliasolar.com.br/solar",
         "--source", "google", "--medium", "cpc", "--campaign", "b2b_q4"],
    )
    assert res_utm.exit_code == 0, res_utm.output
    assert "utm_campaign=b2b_q4" in json.loads(res_utm.output)["data"]["utm_url"]
