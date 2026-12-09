"""Modular Enterprise CLI Package (Spec 029 + Spec 030) for Avalia Solar 2026."""

from __future__ import annotations

from typing import Any, Callable

import click

from cli_anything.avalia.modules.analytics_intent import register_analytics_intent_module
from cli_anything.avalia.modules.billing_proposals import register_billing_proposals_module
from cli_anything.avalia.modules.crm_enterprise import register_crm_and_waha_modules
from cli_anything.avalia.modules.devops_automation import register_devops_automation_module
from cli_anything.avalia.modules.geo_enterprise import register_geo_enterprise_module
from cli_anything.avalia.modules.governance import register_governance_module
from cli_anything.avalia.modules.growth_enterprise import register_growth_enterprise_module
from cli_anything.avalia.modules.identity_community import register_identity_community_module
from cli_anything.avalia.modules.localization import register_localization_module
from cli_anything.avalia.modules.marketplace_pim import register_marketplace_pim_module
from cli_anything.avalia.modules.reviews_reputation import register_reviews_reputation_module
from cli_anything.avalia.modules.state_onboarding import register_state_onboarding_module
from cli_anything.avalia.modules.local_seo_v3 import register_local_seo_v3_module
from cli_anything.avalia.modules.solar_panel_ingestion import register_solar_panel_ingestion_module


def register_enterprise_modules(
    cli: click.Group,
    crm_group: click.Group,
    company_group: click.Group,
    category_group: click.Group,
    storefront_group: click.Group,
    root_products_group: click.Group,
    billing_group: click.Group,
    leads_group: click.Group,
    ops_group: click.Group,
    pass_ctx: Callable[..., Any],
    execute_command: Callable[..., None],
    curation_group: click.Group | None = None,
    seo_group: click.Group | None = None,
) -> None:
    """Wire all 11 Enterprise Pillars (Spec 029 + Spec 030) into the unified `avalia` CLI."""
    # Pillar 01: Governance & Agentic Control Plane
    register_governance_module(cli=cli, pass_ctx=pass_ctx, execute_command=execute_command)
    # Pillars 02 & 03: Agentic CRM Enterprise + Omnichannel Email & WAHA
    register_crm_and_waha_modules(cli=cli, crm_group=crm_group, pass_ctx=pass_ctx, execute_command=execute_command)
    # Pillars 04 & 05: Marketplace, ActiveAdmin Enterprise & Industrial PIM
    register_marketplace_pim_module(
        cli=cli,
        company_group=company_group,
        category_group=category_group,
        storefront_group=storefront_group,
        root_products_group=root_products_group,
        pass_ctx=pass_ctx,
        execute_command=execute_command,
    )
    # Pillar 06: Reviews, QR/NFC Collection, Trust Score & Ranking
    register_reviews_reputation_module(cli=cli, pass_ctx=pass_ctx, execute_command=execute_command)
    # Pillar 07: Billing, Subscriptions, Proposals & Marketplace Projects
    register_billing_proposals_module(
        cli=cli,
        billing_group=billing_group,
        leads_group=leads_group,
        pass_ctx=pass_ctx,
        execute_command=execute_command,
    )
    # Pillar 08: Analytics, Buyer Intent & Demand Activation
    register_analytics_intent_module(cli=cli, pass_ctx=pass_ctx, execute_command=execute_command)
    # Pillar 09: Growth Enterprise System (Spec 030 — All 18 Subdomains + Statistical Engine)
    register_growth_enterprise_module(cli=cli, pass_ctx=pass_ctx, execute_command=execute_command)
    # Pillar 10: Identity, LGPD Privacy, Notifications, Messaging, Chat, Reviewer, Social & Community
    register_identity_community_module(cli=cli, pass_ctx=pass_ctx, execute_command=execute_command)
    # Pillar 11: DevOps, Infrastructure, Workflows, Cron, Jobs & MCP Governance
    register_devops_automation_module(cli=cli, ops_group=ops_group, pass_ctx=pass_ctx, execute_command=execute_command)
    # Geographic Data Quality & Official Geocoding Engine (11 commands)
    register_geo_enterprise_module(cli=cli, pass_ctx=pass_ctx, execute_command=execute_command)
    # Avalia Solar Global: consultas sem mutações de tradução.
    register_localization_module(cli=cli, pass_ctx=pass_ctx, execute_command=execute_command)
    # State-level Company Onboarding, SEO Curation & Social Logo Attachment
    if curation_group is not None:
        register_state_onboarding_module(
            curation_group=curation_group,
            pass_ctx=pass_ctx,
            execute_command=execute_command,
        )
    # Local Programmatic SEO V3 Governance & Sitemap Drift Audit
    if seo_group is not None:
        register_local_seo_v3_module(
            seo_group=seo_group,
            pass_ctx=pass_ctx,
            execute_command=execute_command,
        )
    # Solar Panel Technical Catalog Ingestion V1 & W16 Entity Reconciliation
    register_solar_panel_ingestion_module(
        root_products_group=root_products_group,
        pass_ctx=pass_ctx,
        execute_command=execute_command,
    )
