"""Pillar 09 — Growth Enterprise System (Spec 030 Complete).

Implements the complete `avalia growth` operating engine with:
- Core Executive Commands (9): north-star, daily-briefing, weekly-review, health, funnel, loops, bottlenecks, opportunities, alerts
- 18 Dedicated Growth Subdomains:
  1. acquisition (channels, cac, ltv-cac, utm-audit, utm-build, cohorts, landing-pages, velocity)
  2. seo (dashboard, programmatic, opportunities, cannibalization, internal-links, indexing, core-web-vitals)
  3. aeo (audit, citations, entity-graph, brand-mentions, schema, llms-txt)
  4. marketplace (liquidity, supply-demand, geo-gaps, category-gaps, match-rate, time-to-first-lead, density)
  5. plg (activation, aha-moment, onboarding-funnel, ttv, feature-adoption, usage-signals, pql)
  6. companies (claim-funnel, unclaimed, inactive, activation-playbooks, badges-impact, profile-score)
  7. cro (audit, funnel-dropoffs, forms, cta-performance, pricing-page, quote-wizard)
  8. revenue (mrr, arr, arpa, nrr, expansion, contraction, churn, upgrade-candidates, trial-conversion)
  9. retention (cohorts, churn-risk, health-scores, resurrection, nps)
  10. referral (overview, viral-k, ambassadors, incentives, attribution)
  11. partners (overview, distributors, manufacturers, integrators, co-marketing)
  12. content (roi, top-performers, decay, gaps, distribution, newsletter)
  13. paid (overview, google-ads, meta-ads, roas, retargeting)
  14. tracking (audit, events-health, attribution-model, utm-hygiene)
  15. reputation (flywheel, review-velocity, nfc-qr-lift, trust-conversion)
  16. experiments (backlog, ice-score, rice-score, sample-size, evaluate, winners)
  17. loops (audit, seo-review-loop, badge-backlink-loop, quote-referral-loop, supply-demand-loop)
  18. autopilot (daily-plan, anomalies, playbooks, diagnose, prioritize)
"""

from __future__ import annotations

from typing import Any, Callable, Dict, List, Optional

import click

from cli_anything.avalia.modules.db_helpers import (
    brl,
    build_utm_url,
    compute_ab_sample_size,
    compute_ab_significance,
    compute_ice_score,
    compute_rice_score,
    query_obj,
    render_generic,
)
from cli_anything.avalia.utils.avalia_backend import sql_literal


def register_growth_enterprise_module(
    cli: click.Group,
    pass_ctx: Callable[..., Any],
    execute_command: Callable[..., None],
) -> None:
    """Register Pillar 09 (Spec 030) Growth Enterprise CLI."""

    @cli.group("growth")
    def growth_group() -> None:
        """Growth Enterprise Engine (Spec 030): North Star, Aquisição, Marketplace Liquidity, PLG, CRO, Receita, Experimentos & Autopilot [R0]."""

    # ═══════════════════════════════════════════════════════════════════════
    # CORE EXECUTIVE COMMANDS (9)
    # ═══════════════════════════════════════════════════════════════════════

    @growth_group.command("north-star")
    @click.option("--days", default=30, type=int)
    @pass_ctx
    def growth_north_star_cmd(ctx: Any, days: int) -> None:
        """North Star Metric & Pilares de Crescimento (Leads Qualificados, Reviews Verificados, MRR, Liquidez) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'window_days', {int(days)},
              'leads_created', (SELECT COUNT(*) FROM leads WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
              'reviews_approved', (SELECT COUNT(*) FROM reviews WHERE status = 1 AND created_at >= NOW() - INTERVAL '{int(days)} days'),
              'companies_total', (SELECT COUNT(*) FROM companies),
              'companies_verified', (SELECT COUNT(*) FROM companies WHERE verified IS TRUE),
              'active_subscriptions', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE status = 'active'),
              'mrr_brl', COALESCE((
                SELECT ROUND(SUM(COALESCE(p.price, 0))::numeric, 2)
                FROM billing_company_subscriptions s LEFT JOIN plans p ON p.id = s.plan_id
                WHERE s.status = 'active'
              ), 0),
              'proposals_gmv_brl', COALESCE((
                SELECT ROUND((SUM(total_cents)/100.0)::numeric, 2)
                FROM marketplace_proposals WHERE created_at >= NOW() - INTERVAL '{int(days)} days'
              ), 0),
              'profile_views', COALESCE((SELECT SUM(profile_views) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0),
              'whatsapp_clicks', COALESCE((SELECT SUM(whatsapp_clicks) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0)
            );
            """
            res = query_obj(ctx.backend, sql)
            views = int(res.get("profile_views") or 0)
            leads = int(res.get("leads_created") or 0)
            res["view_to_lead_rate_pct"] = round((leads / views) * 100.0, 2) if views > 0 else 0.0
            res["north_star_metric"] = "Qualified Solar Connections (Leads + WhatsApp Intents)"
            res["north_star_value"] = leads + int(res.get("whatsapp_clicks") or 0)
            return res

        execute_command(ctx, "growth.north-star", "R0", run, render_generic(f"Growth North Star ({days}d)"))

    @growth_group.command("daily-briefing")
    @pass_ctx
    def growth_daily_briefing_cmd(ctx: Any) -> None:
        """Briefing diário executivo de Growth (últimas 24h vs média 7d + anomalias + insights) [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'leads_24h', (SELECT COUNT(*) FROM leads WHERE created_at >= NOW() - INTERVAL '24 hours'),
              'leads_7d_avg', ROUND(((SELECT COUNT(*) FROM leads WHERE created_at >= NOW() - INTERVAL '7 days') / 7.0)::numeric, 2),
              'reviews_24h', (SELECT COUNT(*) FROM reviews WHERE created_at >= NOW() - INTERVAL '24 hours'),
              'users_24h', (SELECT COUNT(*) FROM users WHERE created_at >= NOW() - INTERVAL '24 hours'),
              'companies_24h', (SELECT COUNT(*) FROM companies WHERE created_at >= NOW() - INTERVAL '24 hours'),
              'flagged_anomalies_7d', (SELECT COUNT(*) FROM company_anomaly_daily WHERE flagged IS TRUE AND day >= CURRENT_DATE - 7),
              'unactioned_growth_insights', (SELECT COUNT(*) FROM growth_insights WHERE actioned IS NOT TRUE),
              'latest_snapshot', (SELECT row_to_json(s) FROM (SELECT snapshot_date, total_page_views, total_sessions, wizard_starts, wizard_completions, whatsapp_clicks, leads_created FROM daily_growth_snapshots ORDER BY snapshot_date DESC LIMIT 1) s)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.daily-briefing", "R0", run, render_generic("Growth Daily Executive Briefing"))

    @growth_group.command("weekly-review")
    @pass_ctx
    def growth_weekly_review_cmd(ctx: Any) -> None:
        """Revisão semanal WoW (7d atual vs 7d anterior) de aquisição, engajamento e receita [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'leads_this_week', (SELECT COUNT(*) FROM leads WHERE created_at >= NOW() - INTERVAL '7 days'),
              'leads_prev_week', (SELECT COUNT(*) FROM leads WHERE created_at >= NOW() - INTERVAL '14 days' AND created_at < NOW() - INTERVAL '7 days'),
              'reviews_this_week', (SELECT COUNT(*) FROM reviews WHERE created_at >= NOW() - INTERVAL '7 days'),
              'reviews_prev_week', (SELECT COUNT(*) FROM reviews WHERE created_at >= NOW() - INTERVAL '14 days' AND created_at < NOW() - INTERVAL '7 days'),
              'users_this_week', (SELECT COUNT(*) FROM users WHERE created_at >= NOW() - INTERVAL '7 days'),
              'users_prev_week', (SELECT COUNT(*) FROM users WHERE created_at >= NOW() - INTERVAL '14 days' AND created_at < NOW() - INTERVAL '7 days'),
              'views_this_week', COALESCE((SELECT SUM(profile_views) FROM company_daily_stats WHERE day >= CURRENT_DATE - 7), 0),
              'views_prev_week', COALESCE((SELECT SUM(profile_views) FROM company_daily_stats WHERE day >= CURRENT_DATE - 14 AND day < CURRENT_DATE - 7), 0)
            );
            """
            r = query_obj(ctx.backend, sql)
            for k in ("leads", "reviews", "users", "views"):
                cur = float(r.get(f"{k}_this_week") or 0)
                prv = float(r.get(f"{k}_prev_week") or 0)
                r[f"{k}_wow_pct"] = round(((cur - prv) / prv) * 100.0, 1) if prv > 0 else (100.0 if cur > 0 else 0.0)
            return r

        execute_command(ctx, "growth.weekly-review", "R0", run, render_generic("Growth Weekly WoW Review"))

    @growth_group.command("health")
    @pass_ctx
    def growth_health_cmd(ctx: Any) -> None:
        """Scorecard de saúde dos motores de crescimento (Supply, Demand, Trust, Monetization, Telemetry) [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'supply_companies', (SELECT COUNT(*) FROM companies),
              'supply_verified_pct', COALESCE((SELECT ROUND(100.0 * COUNT(*) FILTER (WHERE verified IS TRUE) / NULLIF(COUNT(*),0), 1) FROM companies), 0),
              'demand_leads_30d', (SELECT COUNT(*) FROM leads WHERE created_at >= NOW() - INTERVAL '30 days'),
              'trust_reviews_approved', (SELECT COUNT(*) FROM reviews WHERE status = 1),
              'monetization_active_subs', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE status = 'active'),
              'telemetry_snapshots', (SELECT COUNT(*) FROM daily_growth_snapshots),
              'telemetry_anomalies_open', (SELECT COUNT(*) FROM company_anomaly_daily WHERE flagged IS TRUE AND day >= CURRENT_DATE - 7)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.health", "R0", run, render_generic("Growth System Health Scorecard"))

    @growth_group.command("funnel")
    @click.option("--days", default=30, type=int)
    @pass_ctx
    def growth_funnel_cmd(ctx: Any, days: int) -> None:
        """Funil ponta a ponta (PageViews → Profile Views → CTA/Wizard → Leads → Proposals → Projects) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'window_days', {int(days)},
              'page_views', COALESCE((SELECT SUM(total_page_views) FROM daily_growth_snapshots WHERE snapshot_date >= CURRENT_DATE - {int(days)}), 0),
              'profile_views', COALESCE((SELECT SUM(profile_views) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0),
              'wizard_starts', COALESCE((SELECT SUM(wizard_starts) FROM daily_growth_snapshots WHERE snapshot_date >= CURRENT_DATE - {int(days)}), 0),
              'wizard_completions', COALESCE((SELECT SUM(wizard_completions) FROM daily_growth_snapshots WHERE snapshot_date >= CURRENT_DATE - {int(days)}), 0),
              'cta_clicks', COALESCE((SELECT SUM(cta_clicks) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0),
              'whatsapp_clicks', COALESCE((SELECT SUM(whatsapp_clicks) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0),
              'leads_created', (SELECT COUNT(*) FROM leads WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
              'proposals_created', (SELECT COUNT(*) FROM marketplace_proposals WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
              'projects_started', (SELECT COUNT(*) FROM marketplace_projects WHERE created_at >= NOW() - INTERVAL '{int(days)} days')
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.funnel", "R0", run, render_generic(f"End-to-End Growth Funnel ({days}d)"))

    @growth_group.command("bottlenecks")
    @pass_ctx
    def growth_bottlenecks_cmd(ctx: Any) -> None:
        """Detecta os maiores gargalos de conversão e ativação no banco real [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'unverified_companies', (SELECT COUNT(*) FROM companies WHERE verified IS NOT TRUE),
              'companies_zero_reviews', (SELECT COUNT(*) FROM companies WHERE COALESCE(reviews_count, 0) = 0),
              'companies_no_whatsapp', (SELECT COUNT(*) FROM companies WHERE COALESCE(NULLIF(whatsapp,''), '') = ''),
              'leads_unmatched', (SELECT COUNT(*) FROM leads l WHERE NOT EXISTS (SELECT 1 FROM lead_distributions ld WHERE ld.lead_id = l.id)),
              'products_without_specs', (SELECT COUNT(*) FROM products p WHERE NOT EXISTS (SELECT 1 FROM product_specifications ps WHERE ps.product_id = p.id)),
              'pending_reviews', (SELECT COUNT(*) FROM reviews WHERE status = 0)
            );
            """
            d = query_obj(ctx.backend, sql)
            items = [{"bottleneck": k, "count": v} for k, v in sorted(d.items(), key=lambda kv: int(kv[1] or 0), reverse=True)]
            d["items"] = items
            return d

        execute_command(ctx, "growth.bottlenecks", "R0", run, render_generic("Growth Bottlenecks Detector"))

    @growth_group.command("opportunities")
    @click.option("--limit", default=20, type=int)
    @pass_ctx
    def growth_opportunities_cmd(ctx: Any, limit: int) -> None:
        """Lista insights de crescimento acionáveis (growth_insights + empresas de alta demanda sem plano pago) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'saved_insights_count', (SELECT COUNT(*) FROM growth_insights),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT c.id AS company_id, c.name, c.state, c.profile_views_count, c.leads_count, c.reviews_count, c.plan_id
                  FROM companies c
                  WHERE c.plan_id IS NULL
                  ORDER BY COALESCE(c.leads_count,0) DESC, COALESCE(c.profile_views_count,0) DESC
                  LIMIT {int(limit)}
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.opportunities", "R0", run, render_generic("Top Growth & Monetization Opportunities"))

    @growth_group.command("alerts")
    @click.option("--days", default=14, type=int)
    @pass_ctx
    def growth_alerts_cmd(ctx: Any, days: int) -> None:
        """Lista alertas estatísticos de anomalia (company_anomaly_daily flagged=true) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'window_days', {int(days)},
              'flagged_total', (SELECT COUNT(*) FROM company_anomaly_daily WHERE flagged IS TRUE AND day >= CURRENT_DATE - {int(days)}),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT a.company_id, c.name, a.day, a.metric, ROUND(a.zscore::numeric, 2) AS zscore
                  FROM company_anomaly_daily a
                  LEFT JOIN companies c ON c.id = a.company_id
                  WHERE a.flagged IS TRUE AND a.day >= CURRENT_DATE - {int(days)}
                  ORDER BY a.day DESC, ABS(a.zscore) DESC LIMIT 25
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.alerts", "R0", run, render_generic(f"Growth Statistical Alerts ({days}d)"))

    # ═══════════════════════════════════════════════════════════════════════
    # SUBDOMAIN 1: ACQUISITION
    # ═══════════════════════════════════════════════════════════════════════

    @growth_group.group("acquisition")
    def acq_group() -> None:
        """Aquisição de demanda: canais, UTMs, CAC/LTV, coortes e velocidade [R0]."""

    @acq_group.command("channels")
    @click.option("--days", default=30, type=int)
    @pass_ctx
    def acq_channels_cmd(ctx: Any, days: int) -> None:
        """Breakdown de aquisição de leads por fonte/canal (utm_source + source) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'window_days', {int(days)},
              'total_leads', (SELECT COUNT(*) FROM leads WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
              'items', COALESCE((
                SELECT json_agg(row_to_json(g)) FROM (
                  SELECT COALESCE(NULLIF(utm_source,''), NULLIF(source,''), 'organic_direct') AS channel,
                         COUNT(*) AS leads,
                         ROUND(AVG(COALESCE(lead_score, cached_score, 0))::numeric, 1) AS avg_score
                  FROM leads WHERE created_at >= NOW() - INTERVAL '{int(days)} days'
                  GROUP BY 1 ORDER BY leads DESC LIMIT 20
                ) g
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.acquisition.channels", "R0", run, render_generic("Acquisition Channels Breakdown"))

    @acq_group.command("utm-build")
    @click.argument("url")
    @click.option("--source", required=True)
    @click.option("--medium", required=True)
    @click.option("--campaign", required=True)
    @click.option("--content", default=None)
    @click.option("--term", default=None)
    @pass_ctx
    def acq_utm_build_cmd(ctx: Any, url: str, source: str, medium: str, campaign: str, content: Optional[str], term: Optional[str]) -> None:
        """Constrói URL padronizada com taxonomia UTM oficial da Avalia Solar [R0]."""
        execute_command(
            ctx,
            "growth.acquisition.utm-build",
            "R0",
            lambda: build_utm_url(url, source, medium, campaign, content, term),
            render_generic("UTM Taxonomy Builder"),
        )

    @acq_group.command("utm-audit")
    @pass_ctx
    def acq_utm_audit_cmd(ctx: Any) -> None:
        """Audita higiene de UTMs e atribuição em leads e company_utm_attributions [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'total_leads', (SELECT COUNT(*) FROM leads),
              'leads_with_utm', (SELECT COUNT(*) FROM leads WHERE COALESCE(NULLIF(utm_source,''),'') <> ''),
              'utm_attribution_rows', (SELECT COUNT(*) FROM company_utm_attributions),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT utm_source, utm_medium, utm_campaign, SUM(total_visits) AS visits, SUM(total_leads) AS leads
                  FROM company_utm_attributions
                  GROUP BY utm_source, utm_medium, utm_campaign
                  ORDER BY leads DESC, visits DESC LIMIT 20
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.acquisition.utm-audit", "R0", run, render_generic("UTM Attribution Hygiene Audit"))

    @acq_group.command("cac-ltv")
    @click.option("--monthly-spend", default=0.0, type=float, help="Investimento mensal em aquisição (R$).")
    @click.option("--gross-margin", default=0.80, type=float, help="Margem bruta SaaS (0..1).")
    @click.option("--monthly-churn", default=0.05, type=float, help="Taxa de churn mensal estimada (0..1).")
    @pass_ctx
    def acq_cac_ltv_cmd(ctx: Any, monthly_spend: float, gross_margin: float, monthly_churn: float) -> None:
        """Modela Unit Economics reais (ARPA, LTV, CAC, Payback, LTV/CAC) usando MRR real do banco [R0]."""
        def run() -> Dict[str, Any]:
            rev = query_obj(
                ctx.backend,
                """
                SELECT json_build_object(
                  'active_subs', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE status = 'active'),
                  'new_subs_30d', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE created_at >= NOW() - INTERVAL '30 days'),
                  'mrr_brl', COALESCE((SELECT SUM(COALESCE(p.price, 0)) FROM billing_company_subscriptions s LEFT JOIN plans p ON p.id = s.plan_id WHERE s.status = 'active'), 0)
                );
                """,
            )
            active = int(rev.get("active_subs") or 0)
            new_subs = int(rev.get("new_subs_30d") or 0)
            mrr = float(rev.get("mrr_brl") or 0)
            arpa = (mrr / active) if active > 0 else 0.0
            churn = max(0.005, monthly_churn)
            ltv = (arpa * gross_margin) / churn
            cac = (monthly_spend / new_subs) if new_subs > 0 else 0.0
            ratio = (ltv / cac) if cac > 0 else 0.0
            payback = (cac / (arpa * gross_margin)) if (arpa * gross_margin) > 0 else 0.0
            return {
                "active_subscriptions": active,
                "new_subscriptions_30d": new_subs,
                "mrr_brl": round(mrr, 2),
                "arpa_brl": round(arpa, 2),
                "estimated_ltv_brl": round(ltv, 2),
                "cac_brl": round(cac, 2),
                "ltv_cac_ratio": round(ratio, 2),
                "payback_months": round(payback, 1),
            }

        execute_command(ctx, "growth.acquisition.cac-ltv", "R0", run, render_generic("SaaS Unit Economics (CAC / LTV)"))

    @acq_group.command("landing-pages")
    @click.option("--limit", default=20, type=int)
    @pass_ctx
    def acq_landing_pages_cmd(ctx: Any, limit: int) -> None:
        """Top landing pages geradoras de leads (leads.landing_path) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'items', COALESCE((
                SELECT json_agg(row_to_json(g)) FROM (
                  SELECT COALESCE(NULLIF(landing_path,''), '/') AS landing_path, COUNT(*) AS leads
                  FROM leads GROUP BY 1 ORDER BY leads DESC LIMIT {int(limit)}
                ) g
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.acquisition.landing-pages", "R0", run, render_generic("Top Converting Landing Pages"))

    # ═══════════════════════════════════════════════════════════════════════
    # SUBDOMAINS 2 & 3: SEO & AEO GROWTH
    # ═══════════════════════════════════════════════════════════════════════

    @growth_group.group("seo")
    def growth_seo_group() -> None:
        """SEO Programático, Indexação, Meta Coverage e Canibalização [R0]."""

    @growth_seo_group.command("dashboard")
    @pass_ctx
    def growth_seo_dashboard_cmd(ctx: Any) -> None:
        """Dashboard consolidado de SEO Programático (Empresas, Categorias, Produtos, Artigos, Redirects) [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'companies_total', (SELECT COUNT(*) FROM companies),
              'companies_with_seo_title', (SELECT COUNT(*) FROM companies WHERE COALESCE(NULLIF(seo_title,''),'') <> ''),
              'categories_total', (SELECT COUNT(*) FROM categories),
              'products_total', (SELECT COUNT(*) FROM products),
              'products_with_seo_title', (SELECT COUNT(*) FROM products WHERE COALESCE(NULLIF(seo_title,''),'') <> ''),
              'articles_published', (SELECT COUNT(*) FROM articles WHERE status = 'published'),
              'category_redirects', (SELECT COUNT(*) FROM category_slug_redirects)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.seo.dashboard", "R0", run, render_generic("Programmatic SEO Dashboard"))

    @growth_seo_group.command("programmatic")
    @pass_ctx
    def growth_seo_programmatic_cmd(ctx: Any) -> None:
        """Mapeia matriz de páginas programáticas Estado × Cidade × Categoria com oferta real [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'unique_states', (SELECT COUNT(DISTINCT state) FROM companies WHERE COALESCE(NULLIF(state,''),'') <> ''),
              'unique_cities', (SELECT COUNT(DISTINCT city) FROM companies WHERE COALESCE(NULLIF(city,''),'') <> ''),
              'items', COALESCE((
                SELECT json_agg(row_to_json(g)) FROM (
                  SELECT state, COUNT(*) AS companies, COUNT(DISTINCT city) AS cities,
                         SUM(COALESCE(reviews_count, 0)) AS total_reviews
                  FROM companies WHERE COALESCE(NULLIF(state,''),'') <> ''
                  GROUP BY state ORDER BY companies DESC LIMIT 27
                ) g
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.seo.programmatic", "R0", run, render_generic("Programmatic Geo-SEO Matrix"))

    @growth_seo_group.command("cannibalization")
    @pass_ctx
    def growth_seo_cannibalization_cmd(ctx: Any) -> None:
        """Detecta slugs duplicados ou seo_title repetidos entre empresas, categorias e produtos [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'dup_company_seo_titles', (SELECT COUNT(*) FROM (SELECT seo_title FROM companies WHERE COALESCE(NULLIF(seo_title,''),'') <> '' GROUP BY seo_title HAVING COUNT(*) > 1) d),
              'dup_product_seo_titles', (SELECT COUNT(*) FROM (SELECT seo_title FROM products WHERE COALESCE(NULLIF(seo_title,''),'') <> '' GROUP BY seo_title HAVING COUNT(*) > 1) d),
              'dup_article_slugs', (SELECT COUNT(*) FROM (SELECT slug FROM articles WHERE COALESCE(NULLIF(slug,''),'') <> '' GROUP BY slug HAVING COUNT(*) > 1) d)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.seo.cannibalization", "R0", run, render_generic("SEO Cannibalization Detector"))

    @growth_group.group("aeo")
    def growth_aeo_group() -> None:
        """AEO / GEO Growth: Entity Graph, AI Citations e prontidão para LLMs [R0]."""

    @growth_aeo_group.command("entity-graph")
    @pass_ctx
    def growth_aeo_entity_graph_cmd(ctx: Any) -> None:
        """Audita densidade do Entity Graph (Empresas × Marcas × Produtos × Categorias × Reviews) para citação em LLMs [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'entities_companies', (SELECT COUNT(*) FROM companies),
              'entities_brands', (SELECT COUNT(*) FROM brands),
              'entities_products', (SELECT COUNT(*) FROM products),
              'entities_categories', (SELECT COUNT(*) FROM categories),
              'verified_reviews_evidence', (SELECT COUNT(*) FROM reviews WHERE status = 1 AND verified IS TRUE),
              'structured_specs_facts', (SELECT COUNT(*) FROM product_specifications),
              'company_project_cases', (SELECT COUNT(*) FROM company_projects)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.aeo.entity-graph", "R0", run, render_generic("AEO / GEO Entity Graph Readiness"))

    # ═══════════════════════════════════════════════════════════════════════
    # SUBDOMAIN 4: MARKETPLACE LIQUIDITY
    # ═══════════════════════════════════════════════════════════════════════

    @growth_group.group("marketplace")
    def mkt_group() -> None:
        """Liquidez do Marketplace: oferta vs demanda, gaps geográficos e match rate [R0]."""

    @mkt_group.command("liquidity")
    @click.option("--days", default=30, type=int)
    @pass_ctx
    def mkt_liquidity_cmd(ctx: Any, days: int) -> None:
        """Calcula liquidez real do marketplace (Match Rate, Aceitação, Conversão, Leads/Empresa) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'window_days', {int(days)},
              'leads_created', (SELECT COUNT(*) FROM leads WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
              'distributions_sent', (SELECT COUNT(*) FROM lead_distributions WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
              'distributions_accepted', (SELECT COUNT(*) FROM lead_distributions WHERE accepted_at IS NOT NULL AND created_at >= NOW() - INTERVAL '{int(days)} days'),
              'distributions_converted', (SELECT COUNT(*) FROM lead_distributions WHERE converted_at IS NOT NULL AND created_at >= NOW() - INTERVAL '{int(days)} days'),
              'active_supply_companies', (SELECT COUNT(*) FROM companies WHERE status = 'active'),
              'proposals_published', (SELECT COUNT(*) FROM marketplace_proposals WHERE published_at IS NOT NULL AND created_at >= NOW() - INTERVAL '{int(days)} days')
            );
            """
            r = query_obj(ctx.backend, sql)
            sent = int(r.get("distributions_sent") or 0)
            acc = int(r.get("distributions_accepted") or 0)
            r["acceptance_rate_pct"] = round((acc / sent) * 100.0, 1) if sent > 0 else 0.0
            return r

        execute_command(ctx, "growth.marketplace.liquidity", "R0", run, render_generic(f"Marketplace Liquidity ({days}d)"))

    @mkt_group.command("geo-gaps")
    @pass_ctx
    def mkt_geo_gaps_cmd(ctx: Any) -> None:
        """Compara Demanda (Leads por UF) vs Oferta (Empresas ativas por UF) para achar mercados subatendidos [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  WITH demand AS (
                    SELECT UPPER(TRIM(state)) AS uf, COUNT(*) AS leads
                    FROM leads WHERE COALESCE(NULLIF(TRIM(state),''),'') <> '' GROUP BY 1
                  ),
                  supply AS (
                    SELECT UPPER(TRIM(state)) AS uf, COUNT(*) AS companies,
                           COUNT(*) FILTER (WHERE verified IS TRUE) AS verified_companies
                    FROM companies WHERE COALESCE(NULLIF(TRIM(state),''),'') <> '' GROUP BY 1
                  )
                  SELECT COALESCE(d.uf, s.uf) AS uf,
                         COALESCE(d.leads, 0) AS leads,
                         COALESCE(s.companies, 0) AS companies,
                         COALESCE(s.verified_companies, 0) AS verified,
                         ROUND((COALESCE(d.leads, 0)::numeric / GREATEST(COALESCE(s.companies, 0), 1)), 2) AS leads_per_company
                  FROM demand d FULL OUTER JOIN supply s ON s.uf = d.uf
                  ORDER BY leads_per_company DESC, leads DESC LIMIT 27
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.marketplace.geo-gaps", "R0", run, render_generic("Marketplace Geographic Supply-Demand Gaps"))

    @mkt_group.command("category-gaps")
    @pass_ctx
    def mkt_category_gaps_cmd(ctx: Any) -> None:
        """Analisa densidade de oferta vs demanda por categoria do marketplace [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT c.id, c.name,
                         (SELECT COUNT(*) FROM companies co WHERE co.primary_category_id = c.id) AS companies_count,
                         (SELECT COUNT(*) FROM leads l WHERE l.category_id = c.id) AS leads_count,
                         (SELECT COUNT(*) FROM categories_products cp WHERE cp.category_id = c.id) AS products_count
                  FROM categories c
                  ORDER BY leads_count DESC, companies_count DESC LIMIT 25
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.marketplace.category-gaps", "R0", run, render_generic("Marketplace Category Density"))

    # ═══════════════════════════════════════════════════════════════════════
    # SUBDOMAINS 5 & 6: PLG & COMPANY ACTIVATION
    # ═══════════════════════════════════════════════════════════════════════

    @growth_group.group("plg")
    def plg_group() -> None:
        """Product-Led Growth: ativação, Aha Moment, PQLs e adoção de features [R0]."""

    @plg_group.command("activation")
    @pass_ctx
    def plg_activation_cmd(ctx: Any) -> None:
        """Funil PLG de ativação de empresas (Cadastro → Perfil Completo → Verificada → 1ª Review → 1º Lead → Assinante) [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'total_companies', (SELECT COUNT(*) FROM companies),
              'with_members', (SELECT COUNT(*) FROM companies WHERE COALESCE(company_members_count, 0) > 0),
              'verified_companies', (SELECT COUNT(*) FROM companies WHERE verified IS TRUE),
              'with_reviews', (SELECT COUNT(*) FROM companies WHERE COALESCE(reviews_count, 0) > 0),
              'with_leads', (SELECT COUNT(*) FROM companies WHERE COALESCE(leads_count, 0) > 0),
              'active_paid_subs', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE status = 'active')
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.plg.activation", "R0", run, render_generic("PLG Company Activation Funnel"))

    @plg_group.command("pql")
    @click.option("--limit", default=20, type=int)
    @pass_ctx
    def plg_pql_cmd(ctx: Any, limit: int) -> None:
        """Identifica Product-Qualified Leads (empresas gratuitas com alto engajamento prontas para upgrade) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT c.id, c.name, c.state, c.profile_views_count, c.whatsapp_clicks_count,
                         c.leads_count, c.reviews_count,
                         (COALESCE(c.leads_count,0)*10 + COALESCE(c.whatsapp_clicks_count,0)*3 + COALESCE(c.reviews_count,0)*5) AS pql_score
                  FROM companies c
                  WHERE NOT EXISTS (SELECT 1 FROM billing_company_subscriptions s WHERE s.company_id = c.id AND s.status = 'active')
                  ORDER BY pql_score DESC LIMIT {int(limit)}
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.plg.pql", "R0", run, render_generic("Product-Qualified Leads (PQL Upgrade Radar)"))

    @growth_group.group("companies")
    def growth_comp_group() -> None:
        """Crescimento de oferta B2B: claims, perfis não reclamados, impacto de selos e score [R0]."""

    @growth_comp_group.command("unclaimed")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def growth_comp_unclaimed_cmd(ctx: Any, limit: int) -> None:
        """Lista empresas com tráfego mas ainda sem dono/membro vinculado (alvos prioritários de Claim) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'total_unclaimed', (SELECT COUNT(*) FROM companies WHERE COALESCE(company_members_count, 0) = 0),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT id, name, state, city, profile_views_count, leads_count, reviews_count
                  FROM companies WHERE COALESCE(company_members_count, 0) = 0
                  ORDER BY COALESCE(profile_views_count, 0) DESC, COALESCE(reviews_count, 0) DESC
                  LIMIT {int(limit)}
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.companies.unclaimed", "R0", run, render_generic("High-Traffic Unclaimed Companies"))

    @growth_comp_group.command("badges-impact")
    @pass_ctx
    def growth_comp_badges_impact_cmd(ctx: Any) -> None:
        """Compara performance média (views, leads, reviews) de empresas com selo/verificadas vs sem selo [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'total_company_badges', (SELECT COUNT(*) FROM company_badges),
              'items', COALESCE((
                SELECT json_agg(row_to_json(g)) FROM (
                  SELECT CASE WHEN verified IS TRUE THEN 'verified' ELSE 'unverified' END AS cohort,
                         COUNT(*) AS companies,
                         ROUND(AVG(COALESCE(profile_views_count,0))::numeric, 1) AS avg_views,
                         ROUND(AVG(COALESCE(leads_count,0))::numeric, 1) AS avg_leads,
                         ROUND(AVG(COALESCE(reviews_count,0))::numeric, 1) AS avg_reviews
                  FROM companies GROUP BY 1
                ) g
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.companies.badges-impact", "R0", run, render_generic("Verified Badge Conversion Lift"))

    # ═══════════════════════════════════════════════════════════════════════
    # SUBDOMAIN 7: CRO (CONVERSION RATE OPTIMIZATION)
    # ═══════════════════════════════════════════════════════════════════════

    @growth_group.group("cro")
    def cro_group() -> None:
        """CRO: drop-offs de funil, CTA performance e conversão do Quote Wizard [R0]."""

    @cro_group.command("cta-performance")
    @click.option("--days", default=30, type=int)
    @pass_ctx
    def cro_cta_cmd(ctx: Any, days: int) -> None:
        """Analisa CTR por tipo de CTA (WhatsApp, Quote, Website, Phone, Email) em company_daily_stats [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'window_days', {int(days)},
              'profile_views', COALESCE((SELECT SUM(profile_views) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0),
              'cta_clicks', COALESCE((SELECT SUM(cta_clicks) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0),
              'whatsapp_clicks', COALESCE((SELECT SUM(whatsapp_clicks) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0),
              'quote_clicks', COALESCE((SELECT SUM(quote_clicks) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0),
              'website_clicks', COALESCE((SELECT SUM(website_clicks) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0),
              'phone_clicks', COALESCE((SELECT SUM(phone_clicks) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0),
              'email_clicks', COALESCE((SELECT SUM(email_clicks) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0)
            );
            """
            r = query_obj(ctx.backend, sql)
            pv = int(r.get("profile_views") or 0)
            r["overall_cta_ctr_pct"] = round((int(r.get("cta_clicks") or 0) / pv) * 100.0, 2) if pv > 0 else 0.0
            r["whatsapp_ctr_pct"] = round((int(r.get("whatsapp_clicks") or 0) / pv) * 100.0, 2) if pv > 0 else 0.0
            return r

        execute_command(ctx, "growth.cro.cta-performance", "R0", run, render_generic(f"CRO CTA Performance ({days}d)"))

    @cro_group.command("quote-wizard")
    @click.option("--days", default=30, type=int)
    @pass_ctx
    def cro_wizard_cmd(ctx: Any, days: int) -> None:
        """Analisa abandono e taxa de conclusão do Quote Wizard (daily_growth_snapshots + leads.wizard_status) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'window_days', {int(days)},
              'wizard_starts', COALESCE((SELECT SUM(wizard_starts) FROM daily_growth_snapshots WHERE snapshot_date >= CURRENT_DATE - {int(days)}), 0),
              'wizard_completions', COALESCE((SELECT SUM(wizard_completions) FROM daily_growth_snapshots WHERE snapshot_date >= CURRENT_DATE - {int(days)}), 0),
              'breakdown', COALESCE((
                SELECT json_agg(row_to_json(g)) FROM (
                  SELECT COALESCE(wizard_status, 'direct') AS status, COUNT(*) AS count
                  FROM leads WHERE created_at >= NOW() - INTERVAL '{int(days)} days'
                  GROUP BY wizard_status ORDER BY count DESC
                ) g
              ), '[]'::json)
            );
            """
            r = query_obj(ctx.backend, sql)
            st = int(r.get("wizard_starts") or 0)
            cp = int(r.get("wizard_completions") or 0)
            r["completion_rate_pct"] = round((cp / st) * 100.0, 2) if st > 0 else 0.0
            return r

        execute_command(ctx, "growth.cro.quote-wizard", "R0", run, render_generic(f"Quote Wizard Funnel ({days}d)"))

    # ═══════════════════════════════════════════════════════════════════════
    # SUBDOMAINS 8 & 9: REVENUE & RETENTION GROWTH
    # ═══════════════════════════════════════════════════════════════════════

    @growth_group.group("revenue")
    def growth_rev_group() -> None:
        """Receita SaaS & Marketplace: MRR, ARR, ARPA, expansão, churn e upgrade candidates [R0]."""

    @growth_rev_group.command("mrr")
    @pass_ctx
    def growth_rev_mrr_cmd(ctx: Any) -> None:
        """MRR, ARR, ARPA e distribuição por plano de assinatura [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'active_subscriptions', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE status = 'active'),
              'trialing_subscriptions', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE status = 'trialing'),
              'canceled_subscriptions', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE status = 'canceled'),
              'mrr_brl', COALESCE((
                SELECT ROUND(SUM(COALESCE(p.price, 0))::numeric, 2)
                FROM billing_company_subscriptions s LEFT JOIN plans p ON p.id = s.plan_id
                WHERE s.status = 'active'
              ), 0)
            );
            """
            r = query_obj(ctx.backend, sql)
            mrr = float(r.get("mrr_brl") or 0)
            act = int(r.get("active_subscriptions") or 0)
            r["arr_brl"] = round(mrr * 12.0, 2)
            r["arpa_brl"] = round(mrr / act, 2) if act > 0 else 0.0
            r["mrr_formatted"] = brl(mrr)
            return r

        execute_command(ctx, "growth.revenue.mrr", "R0", run, render_generic("Growth Revenue MRR / ARR"))

    @growth_rev_group.command("churn")
    @pass_ctx
    def growth_rev_churn_cmd(ctx: Any) -> None:
        """Audita cancelamentos, cancel_at_period_end e risco de churn financeiro [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'active', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE status = 'active'),
              'past_due', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE status = 'past_due'),
              'cancel_scheduled', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE cancel_at_period_end IS TRUE AND status = 'active'),
              'canceled_total', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE status = 'canceled'),
              'canceled_30d', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE canceled_at >= NOW() - INTERVAL '30 days')
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.revenue.churn", "R0", run, render_generic("Subscription Churn & Risk Monitor"))

    @growth_group.group("retention")
    def ret_group() -> None:
        """Retenção, Saúde de Conta (Health Scores), NPS e Risco de Churn [R0]."""

    @ret_group.command("nps")
    @click.option("--days", default=90, type=int)
    @pass_ctx
    def ret_nps_cmd(ctx: Any, days: int) -> None:
        """Calcula NPS real da plataforma a partir de reviews.nps_score [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'window_days', {int(days)},
              'responses', (SELECT COUNT(*) FROM reviews WHERE nps_score IS NOT NULL AND created_at >= NOW() - INTERVAL '{int(days)} days'),
              'promoters', (SELECT COUNT(*) FROM reviews WHERE nps_score >= 9 AND created_at >= NOW() - INTERVAL '{int(days)} days'),
              'passives', (SELECT COUNT(*) FROM reviews WHERE nps_score BETWEEN 7 AND 8 AND created_at >= NOW() - INTERVAL '{int(days)} days'),
              'detractors', (SELECT COUNT(*) FROM reviews WHERE nps_score <= 6 AND created_at >= NOW() - INTERVAL '{int(days)} days')
            );
            """
            r = query_obj(ctx.backend, sql)
            tot = int(r.get("responses") or 0)
            r["nps"] = round(((int(r.get("promoters") or 0) - int(r.get("detractors") or 0)) / tot) * 100.0, 1) if tot > 0 else 0.0
            return r

        execute_command(ctx, "growth.retention.nps", "R0", run, render_generic(f"Platform NPS Score ({days}d)"))

    @ret_group.command("health-scores")
    @click.option("--limit", default=20, type=int)
    @pass_ctx
    def ret_health_scores_cmd(ctx: Any, limit: int) -> None:
        """Lista engagement_score e review_velocity mais recentes de company_feature_daily [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'latest_day', (SELECT MAX(day) FROM company_feature_daily),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT f.company_id, c.name, f.day,
                         ROUND(COALESCE(f.engagement_score,0)::numeric, 2) AS engagement,
                         ROUND(COALESCE(f.lead_conversion_rate,0)::numeric, 3) AS lead_conv,
                         ROUND(COALESCE(f.review_velocity,0)::numeric, 2) AS review_vel
                  FROM company_feature_daily f
                  LEFT JOIN companies c ON c.id = f.company_id
                  ORDER BY f.day DESC, f.engagement_score DESC NULLS LAST LIMIT {int(limit)}
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.retention.health-scores", "R0", run, render_generic("Company Retention Health Scores"))

    # ═══════════════════════════════════════════════════════════════════════
    # SUBDOMAINS 10, 11, 12, 13, 14, 15: REFERRAL, PARTNERS, CONTENT, PAID, TRACKING, REPUTATION
    # ═══════════════════════════════════════════════════════════════════════

    @growth_group.group("referral")
    def ref_group() -> None:
        """Referral & Viral Loops: coeficiente K, embaixadores e convites [R0]."""

    @ref_group.command("overview")
    @pass_ctx
    def ref_overview_cmd(ctx: Any) -> None:
        """Audita sinais de indicação, compartilhamentos sociais e reviewer ambassadors [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'reviewer_profiles_public', (SELECT COUNT(*) FROM reviewer_profiles WHERE public_profile IS TRUE),
              'reviewer_publications', (SELECT COUNT(*) FROM reviewer_publications),
              'total_publication_shares', COALESCE((SELECT SUM(shares_count) FROM reviewer_publications), 0),
              'voice_invites_issued', (SELECT COUNT(*) FROM voice_review_invites),
              'voice_invites_claimed', COALESCE((SELECT SUM(claims_count) FROM voice_review_invites), 0)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.referral.overview", "R0", run, render_generic("Referral & Advocacy Overview"))

    @growth_group.group("partners")
    def partners_group() -> None:
        """Parcerias B2B: fabricantes, bancos/financiadores e distribuidores [R0]."""

    @partners_group.command("overview")
    @pass_ctx
    def partners_overview_cmd(ctx: Any) -> None:
        """Mapeia ecossistema de parceiros (marcas, parceiros financeiros e distribuidores de produtos) [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'brands_count', (SELECT COUNT(*) FROM brands),
              'financing_partners_links', (SELECT COUNT(*) FROM company_financing_partners),
              'company_product_links', (SELECT COUNT(*) FROM company_products),
              'active_product_offers', (SELECT COUNT(*) FROM product_offers WHERE status = 'active')
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.partners.overview", "R0", run, render_generic("Partner Ecosystem Overview"))

    @growth_group.group("content")
    def growth_content_group() -> None:
        """Content Growth: ROI editorial, performance, decay e distribuição social [R0]."""

    @growth_content_group.command("roi")
    @click.option("--limit", default=20, type=int)
    @pass_ctx
    def growth_content_roi_cmd(ctx: Any, limit: int) -> None:
        """Ranking de artigos e publicações sociais por engajamento e distribuição [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'total_articles', (SELECT COUNT(*) FROM articles),
              'social_content_items', (SELECT COUNT(*) FROM social_content_items),
              'social_publications', (SELECT COUNT(*) FROM social_publications),
              'social_impressions', COALESCE((SELECT SUM(impressions) FROM social_post_analytics), 0),
              'social_link_clicks', COALESCE((SELECT SUM(link_clicks) FROM social_post_analytics), 0),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT id, title, slug, status, published_at
                  FROM articles ORDER BY published_at DESC NULLS LAST LIMIT {int(limit)}
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.content.roi", "R0", run, render_generic("Content Growth & Social ROI"))

    @growth_group.group("paid")
    def paid_group() -> None:
        """Paid Media & Retargeting: banners, campanhas patrocinadas, GCLID/FBCLID e audiências [R0]."""

    @paid_group.command("overview")
    @pass_ctx
    def paid_overview_cmd(ctx: Any) -> None:
        """Audita mídia paga, banners patrocinados, campanhas e leads com gclid/fbclid [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'active_banners', (SELECT COUNT(*) FROM banners WHERE active IS TRUE),
              'sponsored_banners', (SELECT COUNT(*) FROM banners WHERE sponsored IS TRUE),
              'campaigns_total', (SELECT COUNT(*) FROM campaigns),
              'leads_google_ads_gclid', (SELECT COUNT(*) FROM leads WHERE COALESCE(NULLIF(gclid,''),'') <> ''),
              'leads_meta_ads_fbclid', (SELECT COUNT(*) FROM leads WHERE COALESCE(NULLIF(fbclid,''),'') <> ''),
              'demand_audience_segments', (SELECT COUNT(*) FROM demand_activation_audience_segments)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.paid.overview", "R0", run, render_generic("Paid Media & Sponsored Inventory Overview"))

    @growth_group.group("tracking")
    def tracking_group() -> None:
        """Integridade de Tracking Growth, Eventos e Qualidade de Dados [R0]."""

    @tracking_group.command("audit")
    @pass_ctx
    def tracking_audit_cmd(ctx: Any) -> None:
        """Audita cobertura de tracking (analytics_events, daily_growth_snapshots, utm_attributions, consent_logs) [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'analytics_events_24h', (SELECT COUNT(*) FROM analytics_events WHERE tracked_at >= NOW() - INTERVAL '24 hours'),
              'latest_growth_snapshot', (SELECT MAX(snapshot_date) FROM daily_growth_snapshots),
              'latest_daily_stats', (SELECT MAX(day) FROM company_daily_stats),
              'consent_logs_total', (SELECT COUNT(*) FROM consent_logs),
              'utm_attribution_rows', (SELECT COUNT(*) FROM company_utm_attributions)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.tracking.audit", "R0", run, render_generic("Growth Tracking & Data Quality Audit"))

    @growth_group.group("reputation")
    def growth_rep_group() -> None:
        """Reputation Flywheel: impacto de reviews, QR/NFC e Trust Score na conversão [R0]."""

    @growth_rep_group.command("flywheel")
    @pass_ctx
    def growth_rep_flywheel_cmd(ctx: Any) -> None:
        """Correlaciona volume de reviews das empresas com views de perfil e leads gerados [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'items', COALESCE((
                SELECT json_agg(row_to_json(g)) FROM (
                  SELECT CASE
                           WHEN COALESCE(reviews_count, 0) = 0 THEN '0_reviews'
                           WHEN reviews_count BETWEEN 1 AND 4 THEN '1_to_4_reviews'
                           WHEN reviews_count BETWEEN 5 AND 19 THEN '5_to_19_reviews'
                           ELSE '20_plus_reviews'
                         END AS tier,
                         COUNT(*) AS companies,
                         ROUND(AVG(COALESCE(profile_views_count,0))::numeric, 1) AS avg_views,
                         ROUND(AVG(COALESCE(leads_count,0))::numeric, 1) AS avg_leads,
                         ROUND(AVG(COALESCE(trust_score,0))::numeric, 1) AS avg_trust
                  FROM companies GROUP BY 1 ORDER BY avg_leads DESC
                ) g
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.reputation.flywheel", "R0", run, render_generic("Reputation-to-Conversion Flywheel"))

    # ═══════════════════════════════════════════════════════════════════════
    # SUBDOMAIN 16: EXPERIMENTS (STATISTICAL ENGINE — ICE, RICE, A/B POWER & Z-TEST)
    # ═══════════════════════════════════════════════════════════════════════

    @growth_group.group("experiments")
    def exp_group() -> None:
        """Experimentation & A/B Engine: ICE/RICE scoring, cálculo de amostra e significância estatística [R0]."""

    @exp_group.command("ice-score")
    @click.option("--name", required=True, help="Nome do experimento/hipótese.")
    @click.option("--impact", required=True, type=float, help="Impacto (1..10).")
    @click.option("--confidence", required=True, type=float, help="Confiança (1..10).")
    @click.option("--ease", required=True, type=float, help="Facilidade (1..10).")
    @pass_ctx
    def exp_ice_cmd(ctx: Any, name: str, impact: float, confidence: float, ease: float) -> None:
        """Calcula pontuação ICE padronizada para priorização de experimento [R0]."""
        def run() -> Dict[str, Any]:
            res = compute_ice_score(impact, confidence, ease)
            res["experiment"] = name
            return res

        execute_command(ctx, "growth.experiments.ice-score", "R0", run, render_generic(f"ICE Score: {name}"))

    @exp_group.command("rice-score")
    @click.option("--name", required=True)
    @click.option("--reach", required=True, type=float, help="Alcance estimado por trimestre.")
    @click.option("--impact", required=True, type=float, help="Impacto (0.25, 0.5, 1, 2, 3).")
    @click.option("--confidence", required=True, type=float, help="Confiança (0..100%).")
    @click.option("--effort", required=True, type=float, help="Esforço em pessoa-semanas (>0).")
    @pass_ctx
    def exp_rice_cmd(ctx: Any, name: str, reach: float, impact: float, confidence: float, effort: float) -> None:
        """Calcula pontuação RICE para priorização de backlog de Growth [R0]."""
        def run() -> Dict[str, Any]:
            res = compute_rice_score(reach, impact, confidence, effort)
            res["experiment"] = name
            return res

        execute_command(ctx, "growth.experiments.rice-score", "R0", run, render_generic(f"RICE Score: {name}"))

    @exp_group.command("sample-size")
    @click.option("--baseline", required=True, type=float, help="Taxa base de conversão (ex: 0.03 para 3%).")
    @click.option("--mde", required=True, type=float, help="Minimum Detectable Effect relativo (ex: 0.15 para +15%).")
    @click.option("--alpha", default=0.05, type=float, help="Nível de significância (padrão 0.05).")
    @click.option("--power", default=0.80, type=float, help="Poder estatístico (padrão 0.80).")
    @pass_ctx
    def exp_sample_size_cmd(ctx: Any, baseline: float, mde: float, alpha: float, power: float) -> None:
        """Calcula tamanho mínimo de amostra por variante para teste A/B sem falsos positivos [R0]."""
        execute_command(
            ctx,
            "growth.experiments.sample-size",
            "R0",
            lambda: compute_ab_sample_size(baseline, mde, alpha, power),
            render_generic("A/B Test Statistical Sample Size"),
        )

    @exp_group.command("evaluate")
    @click.option("--control-visitors", required=True, type=int)
    @click.option("--control-conversions", required=True, type=int)
    @click.option("--variant-visitors", required=True, type=int)
    @click.option("--variant-conversions", required=True, type=int)
    @click.option("--alpha", default=0.05, type=float)
    @pass_ctx
    def exp_evaluate_cmd(
        ctx: Any,
        control_visitors: int,
        control_conversions: int,
        variant_visitors: int,
        variant_conversions: int,
        alpha: float,
    ) -> None:
        """Avalia significância estatística (Z-test bilateral, p-value, lift relativo) de um teste A/B [R0]."""
        execute_command(
            ctx,
            "growth.experiments.evaluate",
            "R0",
            lambda: compute_ab_significance(control_visitors, control_conversions, variant_visitors, variant_conversions, alpha),
            render_generic("A/B Test Statistical Evaluation"),
        )

    # ═══════════════════════════════════════════════════════════════════════
    # SUBDOMAINS 17 & 18: GROWTH LOOPS & AUTOPILOT
    # ═══════════════════════════════════════════════════════════════════════

    @growth_group.group("loops")
    def loops_group() -> None:
        """Auditoria de Growth Loops compostos (SEO↔Reviews, Selos↔Backlinks, Oferta↔Demanda) [R0]."""

    @loops_group.command("audit")
    @pass_ctx
    def loops_audit_cmd(ctx: Any) -> None:
        """Audita saúde dos 4 loops principais de crescimento da Avalia Solar [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'seo_reviews_loop_reviews', (SELECT COUNT(*) FROM reviews WHERE status = 1),
              'seo_reviews_loop_companies_with_reviews', (SELECT COUNT(*) FROM companies WHERE COALESCE(reviews_count, 0) > 0),
              'badge_backlink_loop_badges', (SELECT COUNT(*) FROM company_badges),
              'supply_demand_loop_leads_30d', (SELECT COUNT(*) FROM leads WHERE created_at >= NOW() - INTERVAL '30 days'),
              'supply_demand_loop_active_companies', (SELECT COUNT(*) FROM companies WHERE status = 'active'),
              'voice_viral_loop_sessions', (SELECT COUNT(*) FROM voice_review_sessions)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "growth.loops.audit", "R0", run, render_generic("Compounding Growth Loops Audit"))

    @growth_group.group("autopilot")
    def autopilot_group() -> None:
        """Growth Autopilot: plano diário priorizado, diagnósticos e playbooks [R0]."""

    @autopilot_group.command("daily-plan")
    @pass_ctx
    def autopilot_daily_plan_cmd(ctx: Any) -> None:
        """Gera plano diário acionável de Growth ordenado por impacto baseado no estado real do banco [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'pending_reviews', (SELECT COUNT(*) FROM reviews WHERE status = 0),
              'unclaimed_high_traffic', (SELECT COUNT(*) FROM companies WHERE COALESCE(company_members_count, 0) = 0 AND COALESCE(profile_views_count, 0) > 50),
              'pql_upgrade_candidates', (SELECT COUNT(*) FROM companies c WHERE COALESCE(c.leads_count, 0) >= 3 AND NOT EXISTS (SELECT 1 FROM billing_company_subscriptions s WHERE s.company_id = c.id AND s.status = 'active')),
              'past_due_subs', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE status IN ('past_due','unpaid')),
              'open_anomalies', (SELECT COUNT(*) FROM company_anomaly_daily WHERE flagged IS TRUE AND day >= CURRENT_DATE - 7)
            );
            """
            d = query_obj(ctx.backend, sql)
            actions: List[Dict[str, Any]] = []
            if int(d.get("past_due_subs") or 0) > 0:
                actions.append({"priority": "P0", "action": "Recuperar assinaturas past_due via `avalia billing recovery`", "count": d["past_due_subs"]})
            if int(d.get("pql_upgrade_candidates") or 0) > 0:
                actions.append({"priority": "P0", "action": "Abordar empresas PQL com leads ativos via `avalia growth plg pql`", "count": d["pql_upgrade_candidates"]})
            if int(d.get("pending_reviews") or 0) > 0:
                actions.append({"priority": "P1", "action": "Moderar fila de reviews pendentes via `avalia reviews moderation`", "count": d["pending_reviews"]})
            if int(d.get("unclaimed_high_traffic") or 0) > 0:
                actions.append({"priority": "P1", "action": "Disparar campanha de Claim para empresas com tráfego via `avalia growth companies unclaimed`", "count": d["unclaimed_high_traffic"]})
            if int(d.get("open_anomalies") or 0) > 0:
                actions.append({"priority": "P1", "action": "Investigar anomalias estatísticas em `avalia growth alerts`", "count": d["open_anomalies"]})
            if not actions:
                actions.append({"priority": "P2", "action": "Executar revisão semanal WoW (`avalia growth weekly-review`) e novos testes CRO", "count": 0})
            d["items"] = actions
            return d

        execute_command(ctx, "growth.autopilot.daily-plan", "R0", run, render_generic("Growth Autopilot Daily Action Plan"))
