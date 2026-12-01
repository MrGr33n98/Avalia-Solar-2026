"""Pillar 07 — Billing, Subscriptions, Proposals & Marketplace Projects (Spec 029).

Expands:
- avalia billing: subscriptions, stripe, entitlements, recovery, revenue
- avalia leads: distribution

Adds:
- avalia proposals (list, get, versions, items, analytics)
- avalia projects (list, milestones, audit)
"""

from __future__ import annotations

from typing import Any, Callable, Optional, Dict

import click

from cli_anything.avalia.modules.db_helpers import (
    brl,
    query_obj,
    render_generic,
    table_overview,
)
from cli_anything.avalia.utils.avalia_backend import sql_literal


def register_billing_proposals_module(
    cli: click.Group,
    billing_group: click.Group,
    leads_group: click.Group,
    pass_ctx: Callable[..., Any],
    execute_command: Callable[..., None],
) -> None:
    """Register Pillar 07 Billing, Proposals, Projects & Lead Distribution commands."""

    # ── Billing extensions ──
    @billing_group.command("subscriptions")
    @click.option("--status", default=None, help="active, trialing, past_due, canceled.")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def billing_subscriptions_cmd(ctx: Any, status: Optional[str], limit: int) -> None:
        """Lista assinaturas B2B ativas e ciclo de renovação (billing_company_subscriptions) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"status = {sql_literal(status)}" if status else ""
            return table_overview(
                ctx.backend,
                "billing_company_subscriptions",
                ["id", "company_id", "plan_id", "status", "stripe_subscription_id", "current_period_end", "cancel_at_period_end"],
                where=where,
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "billing.subscriptions", "R0", run, render_generic("SaaS Subscriptions"))

    @billing_group.command("stripe")
    @click.option("--status", default=None, help="processed, failed, pending.")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def billing_stripe_cmd(ctx: Any, status: Optional[str], limit: int) -> None:
        """Audita eventos e webhooks recebidos do Stripe (billing_stripe_events + payment_webhook_events) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"processing_status = {sql_literal(status)}" if status else ""
            data = table_overview(
                ctx.backend,
                "billing_stripe_events",
                ["id", "stripe_event_id", "event_type", "processing_status", "processed_at", "error_message"],
                where=where,
                limit=limit,
                group_by_col="processing_status",
            )
            pwe = query_obj(ctx.backend, "SELECT json_build_object('payment_webhook_events_count', (SELECT COUNT(*) FROM payment_webhook_events));")
            data.update(pwe)
            return data

        execute_command(ctx, "billing.stripe", "R0", run, render_generic("Stripe Webhook & Event Audit"))

    @billing_group.command("entitlements")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def billing_entitlements_cmd(ctx: Any, limit: int) -> None:
        """Audita planos, preços e configuração de entitlements (plans + plan_configuration_audits) [R0]."""
        def run() -> Dict[str, Any]:
            data = table_overview(
                ctx.backend,
                "plans",
                ["id", "name", "price", "stripe_product_id", "is_public", "display_order"],
                order_by="display_order ASC, id ASC",
                limit=limit,
            )
            audits = query_obj(ctx.backend, "SELECT json_build_object('plan_config_audits', (SELECT COUNT(*) FROM plan_configuration_audits), 'billing_audit_logs', (SELECT COUNT(*) FROM billing_audit_logs));")
            data.update(audits)
            return data

        execute_command(ctx, "billing.entitlements", "R0", run, render_generic("Plans & Entitlements Matrix"))

    @billing_group.command("recovery")
    @pass_ctx
    def billing_recovery_cmd(ctx: Any) -> None:
        """Lista assinaturas em risco (past_due, unpaid, cancel_at_period_end) para recuperação de receita [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'past_due_count', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE status IN ('past_due','unpaid')),
              'scheduled_cancellations', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE cancel_at_period_end IS TRUE AND status = 'active'),
              'failed_stripe_events', (SELECT COUNT(*) FROM billing_stripe_events WHERE processing_status = 'failed'),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT s.id, s.company_id, c.name, s.status, s.cancel_at_period_end, s.current_period_end
                  FROM billing_company_subscriptions s
                  JOIN companies c ON c.id = s.company_id
                  WHERE s.status IN ('past_due','unpaid') OR s.cancel_at_period_end IS TRUE
                  ORDER BY s.current_period_end ASC NULLS LAST LIMIT 25
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "billing.recovery", "R0", run, render_generic("Dunning & Churn Recovery Queue"))

    @billing_group.command("revenue")
    @pass_ctx
    def billing_revenue_cmd(ctx: Any) -> None:
        """Calcula MRR, ARR e ARPA reais das assinaturas ativas (billing_company_subscriptions × plans) [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'active_subscriptions', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE status = 'active'),
              'trialing_subscriptions', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE status = 'trialing'),
              'mrr_brl', COALESCE((
                SELECT ROUND(SUM(COALESCE(p.price, 0))::numeric, 2)
                FROM billing_company_subscriptions s
                LEFT JOIN plans p ON p.id = s.plan_id
                WHERE s.status = 'active'
              ), 0),
              'legacy_subscription_plans_active', (SELECT COUNT(*) FROM subscription_plans WHERE status = 'active'),
              'breakdown', COALESCE((
                SELECT json_agg(row_to_json(g)) FROM (
                  SELECT COALESCE(p.name, 'Sem Plano') AS plan_name,
                         COUNT(s.id) AS subscribers,
                         ROUND(SUM(COALESCE(p.price, 0))::numeric, 2) AS mrr_brl
                  FROM billing_company_subscriptions s
                  LEFT JOIN plans p ON p.id = s.plan_id
                  WHERE s.status = 'active'
                  GROUP BY p.name ORDER BY mrr_brl DESC
                ) g
              ), '[]'::json)
            );
            """
            res = query_obj(ctx.backend, sql)
            mrr = float(res.get("mrr_brl") or 0)
            active = int(res.get("active_subscriptions") or 0)
            res["arr_brl"] = round(mrr * 12.0, 2)
            res["arpa_brl"] = round(mrr / active, 2) if active > 0 else 0.0
            res["mrr_formatted"] = brl(mrr)
            res["arr_formatted"] = brl(mrr * 12.0)
            return res

        execute_command(ctx, "billing.revenue", "R0", run, render_generic("SaaS Revenue Overview (MRR / ARR)"))

    # ── Leads Distribution extension ──
    @leads_group.command("distribution")
    @click.option("--status", default=None)
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def leads_distribution_cmd(ctx: Any, status: Optional[str], company_id: Optional[int], limit: int) -> None:
        """Audita distribuição de leads, match_score, aceitação e conversão (lead_distributions) [R0]."""
        def run() -> Dict[str, Any]:
            conds = []
            if status:
                conds.append(f"status = {sql_literal(status)}")
            if company_id:
                conds.append(f"company_id = {int(company_id)}")
            return table_overview(
                ctx.backend,
                "lead_distributions",
                ["id", "lead_id", "company_id", "status", "match_score", "sent_at", "accepted_at", "converted_at"],
                where=" AND ".join(conds),
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "leads.distribution", "R0", run, render_generic("Lead Distribution & Routing Audit"))

    # ── Proposals group ──
    @cli.group("proposals")
    def proposals_group() -> None:
        """Motor Comercial de Propostas do Marketplace (marketplace_proposals) [R0]."""

    @proposals_group.command("list")
    @click.option("--status", default=None)
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def proposals_list_cmd(ctx: Any, status: Optional[str], company_id: Optional[int], limit: int) -> None:
        """Lista propostas comerciais emitidas no marketplace [R0]."""
        def run() -> Dict[str, Any]:
            conds = []
            if status:
                conds.append(f"status = {sql_literal(status)}")
            if company_id:
                conds.append(f"company_id = {int(company_id)}")
            return table_overview(
                ctx.backend,
                "marketplace_proposals",
                ["id", "reference", "company_id", "lead_id", "status", "total_cents", "currency", "published_at"],
                where=" AND ".join(conds),
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "proposals.list", "R0", run, render_generic("Marketplace Proposals"))

    @proposals_group.command("versions")
    @click.option("--proposal-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def proposals_versions_cmd(ctx: Any, proposal_id: Optional[int], limit: int) -> None:
        """Lista versões de propostas comerciais (marketplace_proposal_versions) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"proposal_id = {int(proposal_id)}" if proposal_id else ""
            return table_overview(
                ctx.backend,
                "marketplace_proposal_versions",
                ["id", "proposal_id", "number", "status", "title", "total_cents", "valid_until"],
                where=where,
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "proposals.versions", "R0", run, render_generic("Proposal Versions"))

    @proposals_group.command("items")
    @click.option("--version-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def proposals_items_cmd(ctx: Any, version_id: Optional[int], limit: int) -> None:
        """Lista itens e composição de preços de propostas (marketplace_proposal_items) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"version_id = {int(version_id)}" if version_id else ""
            return table_overview(
                ctx.backend,
                "marketplace_proposal_items",
                ["id", "version_id", "kind", "name", "quantity", "unit_price_cents", "total_cents"],
                where=where,
                limit=limit,
                group_by_col="kind",
            )

        execute_command(ctx, "proposals.items", "R0", run, render_generic("Proposal Line Items"))

    @proposals_group.command("analytics")
    @pass_ctx
    def proposals_analytics_cmd(ctx: Any) -> None:
        """Métricas de GMV, ticket médio e taxa de aprovação de propostas [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'total_proposals', (SELECT COUNT(*) FROM marketplace_proposals),
              'total_gmv_brl', COALESCE((SELECT ROUND((SUM(total_cents) / 100.0)::numeric, 2) FROM marketplace_proposals), 0),
              'avg_ticket_brl', COALESCE((SELECT ROUND((AVG(total_cents) / 100.0)::numeric, 2) FROM marketplace_proposals WHERE total_cents > 0), 0),
              'breakdown', COALESCE((
                SELECT json_agg(row_to_json(g)) FROM (
                  SELECT COALESCE(status, 'N/D') AS status,
                         COUNT(*) AS count,
                         ROUND((COALESCE(SUM(total_cents), 0) / 100.0)::numeric, 2) AS value_brl
                  FROM marketplace_proposals GROUP BY status ORDER BY count DESC
                ) g
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "proposals.analytics", "R0", run, render_generic("Proposals GMV & Conversion Analytics"))

    # ── Projects group ──
    @cli.group("projects")
    def projects_group() -> None:
        """Gestão de Projetos Fechados e Marcos de Entrega (marketplace_projects) [R0]."""

    @projects_group.command("list")
    @click.option("--status", default=None)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def projects_list_cmd(ctx: Any, status: Optional[str], limit: int) -> None:
        """Lista projetos em execução originados de propostas aprovadas [R0]."""
        def run() -> Dict[str, Any]:
            where = f"status = {sql_literal(status)}" if status else ""
            return table_overview(
                ctx.backend,
                "marketplace_projects",
                ["id", "proposal_id", "lead_id", "company_id", "status", "started_at", "completed_at"],
                where=where,
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "projects.list", "R0", run, render_generic("Marketplace Projects"))

    @projects_group.command("milestones")
    @click.option("--project-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def projects_milestones_cmd(ctx: Any, project_id: Optional[int], limit: int) -> None:
        """Lista marcos de entrega e cronograma de instalação (marketplace_project_milestones) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"project_id = {int(project_id)}" if project_id else ""
            return table_overview(
                ctx.backend,
                "marketplace_project_milestones",
                ["id", "project_id", "key", "title", "status", "scheduled_at", "completed_at"],
                where=where,
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "projects.milestones", "R0", run, render_generic("Project Milestones"))
