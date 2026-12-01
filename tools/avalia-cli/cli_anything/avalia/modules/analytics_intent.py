"""Pillar 08 — Analytics, Buyer Intent & Demand Activation (Spec 029).

Provides:
- avalia analytics (ga4, posthog, tracking, attribution, reconciliation, daily-stats)
- avalia intent (scores, explain, activities, history)
- avalia demand (segments, providers, sync-jobs, audit)
"""

from __future__ import annotations

import os
from typing import Any, Callable, Dict, Optional

import click

from cli_anything.avalia.modules.db_helpers import (
    query_obj,
    render_generic,
    table_overview,
)
from cli_anything.avalia.utils.avalia_backend import sql_literal


def register_analytics_intent_module(
    cli: click.Group,
    pass_ctx: Callable[..., Any],
    execute_command: Callable[..., None],
) -> None:
    """Register Pillar 08 Analytics, Intent & Demand Activation groups."""

    # ── avalia analytics ──
    @cli.group("analytics")
    def analytics_group() -> None:
        """Telemetria, GA4, PostHog, Atribuição UTM e Reconciliação de Dados [R0]."""

    @analytics_group.command("tracking")
    @click.option("--days", default=7, type=int)
    @pass_ctx
    def analytics_tracking_cmd(ctx: Any, days: int) -> None:
        """Audita volume e integridade dos eventos em analytics_events [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'window_days', {int(days)},
              'total_events', (SELECT COUNT(*) FROM analytics_events WHERE tracked_at >= NOW() - INTERVAL '{int(days)} days'),
              'unique_sessions', (SELECT COUNT(DISTINCT anonymous_id) FROM analytics_events WHERE tracked_at >= NOW() - INTERVAL '{int(days)} days'),
              'companies_tracked', (SELECT COUNT(DISTINCT company_id) FROM analytics_events WHERE company_id IS NOT NULL AND tracked_at >= NOW() - INTERVAL '{int(days)} days'),
              'breakdown', COALESCE((
                SELECT json_agg(row_to_json(g)) FROM (
                  SELECT COALESCE(event_type, 'N/D') AS event_type, COUNT(*) AS count
                  FROM analytics_events
                  WHERE tracked_at >= NOW() - INTERVAL '{int(days)} days'
                  GROUP BY event_type ORDER BY count DESC LIMIT 15
                ) g
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "analytics.tracking", "R0", run, render_generic(f"Analytics Tracking Health ({days}d)"))

    @analytics_group.command("attribution")
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def analytics_attribution_cmd(ctx: Any, company_id: Optional[int], limit: int) -> None:
        """Relatório de atribuição UTM (company_utm_attributions + leads UTM) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"company_id = {int(company_id)}" if company_id else ""
            data = table_overview(
                ctx.backend,
                "company_utm_attributions",
                ["id", "company_id", "utm_source", "utm_medium", "utm_campaign", "total_visits", "total_leads", "conversion_rate"],
                where=where,
                order_by="total_leads DESC, total_visits DESC",
                limit=limit,
                group_by_col="utm_source",
            )
            leads_utm = query_obj(
                ctx.backend,
                """
                SELECT json_build_object(
                  'leads_with_utm', (SELECT COUNT(*) FROM leads WHERE utm_source IS NOT NULL AND utm_source <> ''),
                  'leads_with_gclid', (SELECT COUNT(*) FROM leads WHERE gclid IS NOT NULL AND gclid <> ''),
                  'leads_with_fbclid', (SELECT COUNT(*) FROM leads WHERE fbclid IS NOT NULL AND fbclid <> '')
                );
                """,
            )
            data.update(leads_utm)
            return data

        execute_command(ctx, "analytics.attribution", "R0", run, render_generic("UTM & Paid Click Attribution"))

    @analytics_group.command("reconciliation")
    @click.option("--days", default=30, type=int)
    @pass_ctx
    def analytics_reconciliation_cmd(ctx: Any, days: int) -> None:
        """Reconcilia eventos brutos (analytics_events) vs agregados diários (company_daily_stats) vs leads [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'window_days', {int(days)},
              'raw_events', (SELECT COUNT(*) FROM analytics_events WHERE tracked_at >= NOW() - INTERVAL '{int(days)} days'),
              'daily_stats_profile_views', COALESCE((SELECT SUM(profile_views) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0),
              'daily_stats_cta_clicks', COALESCE((SELECT SUM(cta_clicks) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0),
              'daily_stats_whatsapp_clicks', COALESCE((SELECT SUM(whatsapp_clicks) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0),
              'daily_stats_leads', COALESCE((SELECT SUM(leads) FROM company_daily_stats WHERE day >= CURRENT_DATE - {int(days)}), 0),
              'actual_leads_table', (SELECT COUNT(*) FROM leads WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
              'growth_snapshots_days', (SELECT COUNT(*) FROM daily_growth_snapshots WHERE snapshot_date >= CURRENT_DATE - {int(days)})
            );
            """
            res = query_obj(ctx.backend, sql)
            ds_leads = int(res.get("daily_stats_leads") or 0)
            actual_leads = int(res.get("actual_leads_table") or 0)
            res["lead_reconciliation_delta"] = actual_leads - ds_leads
            return res

        execute_command(ctx, "analytics.reconciliation", "R0", run, render_generic(f"Data Reconciliation ({days}d)"))

    @analytics_group.command("ga4")
    @pass_ctx
    def analytics_ga4_cmd(ctx: Any) -> None:
        """Audita empresas com GA4 sincronizado e status da integração GA4 [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'companies_with_ga4_property', (SELECT COUNT(*) FROM companies WHERE ga4_property_id IS NOT NULL AND ga4_property_id <> ''),
              'last_ga4_sync', (SELECT MAX(ga4_last_sync) FROM companies),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT id, name, ga4_property_id, ga4_last_sync
                  FROM companies WHERE ga4_property_id IS NOT NULL AND ga4_property_id <> ''
                  ORDER BY ga4_last_sync DESC NULLS LAST LIMIT 20
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "analytics.ga4", "R0", run, render_generic("GA4 Integration Audit"))

    @analytics_group.command("posthog")
    @pass_ctx
    def analytics_posthog_cmd(ctx: Any) -> None:
        """Verifica configuração de telemetria PostHog e cobertura de sinais de produto [R0]."""
        def run() -> Dict[str, Any]:
            anomalies = query_obj(
                ctx.backend,
                """
                SELECT json_build_object(
                  'feature_daily_rows', (SELECT COUNT(*) FROM company_feature_daily),
                  'anomaly_daily_flagged', (SELECT COUNT(*) FROM company_anomaly_daily WHERE flagged IS TRUE),
                  'latest_feature_day', (SELECT MAX(day) FROM company_feature_daily)
                );
                """,
            )
            anomalies["posthog_key_configured_locally"] = bool(os.getenv("NEXT_PUBLIC_POSTHOG_KEY") or os.getenv("POSTHOG_API_KEY"))
            return anomalies

        execute_command(ctx, "analytics.posthog", "R0", run, render_generic("PostHog & Product Telemetry Status"))

    # ── avalia intent ──
    @cli.group("intent")
    def intent_group() -> None:
        """Buyer Intent Engine: scores, sinais quentes, explicabilidade e histórico [R0]."""

    @intent_group.command("scores")
    @click.option("--level", default=None, help="Filtrar por intent_level (hot, warm, cold).")
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def intent_scores_cmd(ctx: Any, level: Optional[str], company_id: Optional[int], limit: int) -> None:
        """Lista compradores e sessões por Intent Score (intent_scores) [R0]."""
        def run() -> Dict[str, Any]:
            conds = []
            if level:
                conds.append(f"intent_level = {sql_literal(level)}")
            if company_id:
                conds.append(f"company_id = {int(company_id)}")
            return table_overview(
                ctx.backend,
                "intent_scores",
                ["id", "company_id", "lead_id", "total_score", "intent_level", "hot_signals_count", "recommended_action", "last_interaction_at"],
                where=" AND ".join(conds),
                order_by="total_score DESC NULLS LAST",
                limit=limit,
                group_by_col="intent_level",
            )

        execute_command(ctx, "intent.scores", "R0", run, render_generic("Buyer Intent Scores"))

    @intent_group.command("explain")
    @click.argument("intent_score_id", type=int)
    @pass_ctx
    def intent_explain_cmd(ctx: Any, intent_score_id: int) -> None:
        """Explica decomposição completa de um Intent Score específico [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT row_to_json(r) FROM (
              SELECT id, company_id, lead_id, total_score, intent_level,
                     micro_interaction_score, financial_intent_score, research_intent_score, contact_intent_score,
                     total_signals_count, hot_signals_count, confidence_score, recommended_action,
                     score_breakdown, top_signals
              FROM intent_scores WHERE id = {int(intent_score_id)} LIMIT 1
            ) r;
            """
            return query_obj(ctx.backend, sql) or {"found": False, "intent_score_id": intent_score_id}

        execute_command(ctx, "intent.explain", "R0", run, render_generic(f"Intent Score Explain #{intent_score_id}"))

    @intent_group.command("activities")
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=35, type=int)
    @pass_ctx
    def intent_activities_cmd(ctx: Any, company_id: Optional[int], limit: int) -> None:
        """Lista sinais de intenção de compra capturados (buyer_intent_activities) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"company_id = {int(company_id)}" if company_id else ""
            return table_overview(
                ctx.backend,
                "buyer_intent_activities",
                ["id", "company_id", "signal_type", "signal_category", "intent_weight", "page_path", "device_type", "tracked_at"],
                where=where,
                limit=limit,
                group_by_col="signal_category",
            )

        execute_command(ctx, "intent.activities", "R0", run, render_generic("Buyer Intent Activities"))

    @intent_group.command("history")
    @click.option("--intent-score-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def intent_history_cmd(ctx: Any, intent_score_id: Optional[int], limit: int) -> None:
        """Lista evolução temporal de scores de intenção (intent_score_histories) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"intent_score_id = {int(intent_score_id)}" if intent_score_id else ""
            return table_overview(
                ctx.backend,
                "intent_score_histories",
                ["id", "intent_score_id", "score_before", "score_after", "level_before", "level_after", "change_reason", "created_at"],
                where=where,
                limit=limit,
                group_by_col="level_after",
            )

        execute_command(ctx, "intent.history", "R0", run, render_generic("Intent Score History"))

    # ── avalia demand ──
    @cli.group("demand")
    def demand_group() -> None:
        """Demand Activation: segmentos de audiência, conexões de ads e sync jobs [R0]."""

    @demand_group.command("segments")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def demand_segments_cmd(ctx: Any, limit: int) -> None:
        """Lista segmentos de audiência (demand_activation_audience_segments) [R0]."""
        def run() -> Dict[str, Any]:
            return table_overview(
                ctx.backend,
                "demand_activation_audience_segments",
                ["id", "company_id", "name", "status", "version", "created_at"],
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "demand.segments", "R0", run, render_generic("Demand Activation Segments"))

    @demand_group.command("providers")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def demand_providers_cmd(ctx: Any, limit: int) -> None:
        """Lista conexões com provedores de mídia/ativação (demand_activation_provider_connections) [R0]."""
        def run() -> Dict[str, Any]:
            return table_overview(
                ctx.backend,
                "demand_activation_provider_connections",
                ["id", "company_id", "provider", "status", "provider_account_label", "created_at"],
                limit=limit,
                group_by_col="provider",
            )

        execute_command(ctx, "demand.providers", "R0", run, render_generic("Demand Activation Providers"))

    @demand_group.command("sync-jobs")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def demand_sync_jobs_cmd(ctx: Any, limit: int) -> None:
        """Audita jobs de sincronização de audiências (demand_activation_sync_jobs) [R0]."""
        def run() -> Dict[str, Any]:
            return table_overview(
                ctx.backend,
                "demand_activation_sync_jobs",
                ["id", "company_id", "audience_segment_id", "status", "accepted_count", "rejected_count", "matched_count", "error_code"],
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "demand.sync-jobs", "R0", run, render_generic("Demand Activation Sync Jobs"))

    @demand_group.command("audit")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def demand_audit_cmd(ctx: Any, limit: int) -> None:
        """Trilha de auditoria de ativação de demanda (demand_activation_audit_events) [R0]."""
        def run() -> Dict[str, Any]:
            return table_overview(
                ctx.backend,
                "demand_activation_audit_events",
                ["id", "company_id", "actor_id", "action", "subject_type", "subject_id", "created_at"],
                limit=limit,
                group_by_col="action",
            )

        execute_command(ctx, "demand.audit", "R0", run, render_generic("Demand Activation Audit Trail"))
