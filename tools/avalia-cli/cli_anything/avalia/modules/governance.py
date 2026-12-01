"""Pillar 01 — Governance & Agentic Control Plane (Spec 029).

Provides:
- avalia tools (list, search, describe, schema, coverage) — Dynamic Tool Registry & JSON Schema
- avalia auth (whoami, check) — Operator identity & env checks
- avalia context (show, validate-tenant) — Multi-tenancy & environment isolation
- avalia policy (rules, check) — RBAC & Risk-Tier Policy Engine (R0..R3)
- avalia plan (preview, simulate) — Composite Plan/Apply Dry-Run Engine
- avalia audit (trail, versions, domain-events) — Unified Compliance Audit Log
"""

from __future__ import annotations

import getpass
import json
import os
import socket
from typing import Any, Callable, Dict, List, Optional

import click

from cli_anything.avalia.modules.db_helpers import query_obj, render_generic, table_overview
from cli_anything.avalia.utils.avalia_backend import VERSION, sql_literal


RISK_POLICIES: Dict[str, Dict[str, Any]] = {
    "R0": {"label": "Read-Only Pure", "requires_apply": False, "requires_reason": False, "human_approval": False, "idempotent": True},
    "R1": {"label": "Enriched Read / Sync", "requires_apply": False, "requires_reason": False, "human_approval": False, "idempotent": True},
    "R2": {"label": "Audited Mutation", "requires_apply": True, "requires_reason": True, "human_approval": False, "idempotent": True},
    "R3": {"label": "Critical / Financial / Destructive", "requires_apply": True, "requires_reason": True, "human_approval": True, "idempotent": True},
}


def _collect_all_tools(cli_root: click.Group) -> List[Dict[str, Any]]:
    tools: List[Dict[str, Any]] = []

    def walk(grp: click.Group, prefix: str) -> None:
        for name, sub in sorted(grp.commands.items()):
            full = f"{prefix} {name}"
            if isinstance(sub, click.Group):
                walk(sub, full)
            else:
                doc = " ".join((sub.help or "").split())
                risk = "R0"
                for tag in ("R3", "R2", "R1", "R0"):
                    if f"[{tag}]" in doc or f"/{tag}]" in doc:
                        risk = tag
                        break
                params = []
                for p in sub.params:
                    params.append({
                        "name": p.name,
                        "kind": "argument" if isinstance(p, click.Argument) else "option",
                        "opts": list(p.opts) if isinstance(p, click.Option) else [p.name],
                        "required": bool(p.required),
                        "type": str(p.type.name if hasattr(p.type, "name") else p.type),
                        "default": p.default if isinstance(p.default, (str, int, float, bool, type(None))) else str(p.default),
                    })
                tools.append({
                    "id": full.replace("avalia ", "").replace(" ", "."),
                    "command": full,
                    "group": prefix.replace("avalia ", "") if prefix != "avalia" else "root",
                    "risk_tier": risk,
                    "description": doc,
                    "parameters": params,
                })

    walk(cli_root, "avalia")
    return tools


def register_governance_module(
    cli: click.Group,
    pass_ctx: Callable[..., Any],
    execute_command: Callable[..., None],
) -> None:
    """Register Pillar 01 Governance & Agentic Control Plane groups."""

    # ── avalia tools (Dynamic Tool Registry & JSON Schema) ──
    @cli.group("tools")
    def tools_group() -> None:
        """Tool Registry dinâmico, JSON Schema e Matriz de Cobertura (Control Plane) [R0]."""

    @tools_group.command("list")
    @click.option("--group", "group_filter", default=None, help="Filtrar por grupo/domínio (ex: growth, crm, gsc).")
    @click.option("--risk", "risk_filter", default=None, type=click.Choice(["R0", "R1", "R2", "R3"], case_sensitive=False))
    @click.option("--limit", default=60, type=int)
    @pass_ctx
    def tools_list_cmd(ctx: Any, group_filter: Optional[str], risk_filter: Optional[str], limit: int) -> None:
        """Lista dinamicamente todas as tools registradas na CLI avalia [R0]."""
        def run() -> Dict[str, Any]:
            all_t = _collect_all_tools(cli)
            filtered = all_t
            if group_filter:
                gf = group_filter.lower().strip()
                filtered = [t for t in filtered if gf in t["group"].lower() or gf in t["id"].lower()]
            if risk_filter:
                rf = risk_filter.upper()
                filtered = [t for t in filtered if t["risk_tier"] == rf]
            return {
                "cli_version": VERSION,
                "total_registered": len(all_t),
                "matched_count": len(filtered),
                "items": [{"id": t["id"], "risk": t["risk_tier"], "group": t["group"], "description": t["description"][:70]} for t in filtered[:limit]],
            }

        execute_command(ctx, "tools.list", "R0", run, render_generic("Dynamic Tool Registry"))

    @tools_group.command("search")
    @click.argument("query")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def tools_search_cmd(ctx: Any, query: str, limit: int) -> None:
        """Pesquisa tools por palavra-chave no nome, grupo ou descrição [R0]."""
        def run() -> Dict[str, Any]:
            q = query.lower().strip()
            all_t = _collect_all_tools(cli)
            hits = [t for t in all_t if q in t["id"].lower() or q in t["description"].lower() or q in t["group"].lower()]
            return {
                "query": query,
                "matched_count": len(hits),
                "items": [{"id": t["id"], "risk": t["risk_tier"], "command": t["command"], "description": t["description"][:65]} for t in hits[:limit]],
            }

        execute_command(ctx, "tools.search", "R0", run, render_generic(f"Tool Search: {query}"))

    @tools_group.command("describe")
    @click.argument("tool_id")
    @pass_ctx
    def tools_describe_cmd(ctx: Any, tool_id: str) -> None:
        """Descreve contrato JSON Schema versionado de uma tool específica [R0]."""
        def run() -> Dict[str, Any]:
            norm = tool_id.strip().replace(" ", ".").removeprefix("avalia.")
            all_t = _collect_all_tools(cli)
            match = next((t for t in all_t if t["id"] == norm), None)
            if not match:
                return {"found": False, "tool_id": norm, "suggestions": [t["id"] for t in all_t if norm in t["id"]][:10]}
            props = {p["name"]: {"type": p["type"], "kind": p["kind"], "opts": p["opts"], "default": p["default"]} for p in match["parameters"]}
            req = [p["name"] for p in match["parameters"] if p["required"]]
            return {
                "found": True,
                "schema_version": f"avalia-cli/v{VERSION}",
                "tool": match["id"],
                "command": match["command"],
                "risk_tier": match["risk_tier"],
                "policy": RISK_POLICIES.get(match["risk_tier"]),
                "description": match["description"],
                "input_schema": {"type": "object", "properties": props, "required": req},
            }

        execute_command(ctx, "tools.describe", "R0", run, render_generic(f"Tool Contract: {tool_id}"))

    @tools_group.command("coverage")
    @pass_ctx
    def tools_coverage_cmd(ctx: Any) -> None:
        """Auditoria automática de paridade: CLI registrada vs tabelas reais do PostgreSQL [R0]."""
        def run() -> Dict[str, Any]:
            all_t = _collect_all_tools(cli)
            by_group: Dict[str, int] = {}
            by_risk: Dict[str, int] = {"R0": 0, "R1": 0, "R2": 0, "R3": 0}
            for t in all_t:
                top = t["group"].split()[0]
                by_group[top] = by_group.get(top, 0) + 1
                by_risk[t["risk_tier"]] = by_risk.get(t["risk_tier"], 0) + 1
            db_tables = query_obj(
                ctx.backend,
                "SELECT json_build_object('total_tables', (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'));",
            )
            res = {
                "cli_version": VERSION,
                "total_cli_commands": len(all_t),
                "total_top_groups": len(by_group),
                "database_tables": db_tables.get("total_tables", 0),
                "risk_r0": by_risk["R0"],
                "risk_r1": by_risk["R1"],
                "risk_r2": by_risk["R2"],
                "risk_r3": by_risk["R3"],
                "items": [{"domain": k, "commands": v} for k, v in sorted(by_group.items(), key=lambda kv: kv[1], reverse=True)],
            }
            from cli_anything.avalia.ui.registry import save_coverage_cache

            save_coverage_cache(res)
            return res

        execute_command(ctx, "tools.coverage", "R0", run, render_generic("CLI Coverage & Parity Matrix"))

    # ── avalia auth ──
    @cli.group("auth")
    def auth_group() -> None:
        """Identidade do operador, credenciais ativas e saúde de autenticação [R0]."""

    @auth_group.command("whoami")
    @pass_ctx
    def auth_whoami_cmd(ctx: Any) -> None:
        """Exibe identidade do operador atual, ambiente e status de credenciais (sem segredos) [R0]."""
        def run() -> Dict[str, Any]:
            admins = query_obj(ctx.backend, "SELECT json_build_object('admin_users', (SELECT COUNT(*) FROM admin_users), 'oauth_apps', (SELECT COUNT(*) FROM oauth_applications));")
            return {
                "operator": getpass.getuser(),
                "hostname": socket.gethostname(),
                "env": ctx.env,
                "cli_version": VERSION,
                "has_gsc_sa": bool(os.getenv("GOOGLE_APPLICATION_CREDENTIALS") or os.path.isfile(os.path.expanduser("~/.gemini/config/google_analytics_service_account.json"))),
                "has_firecrawl_key": bool(os.getenv("FIRECRAWL_API_KEY")),
                "has_spaces_env": bool(os.getenv("SPACES_ACCESS_KEY_ID")),
                "admin_users_count": admins.get("admin_users", 0),
                "oauth_applications_count": admins.get("oauth_apps", 0),
            }

        execute_command(ctx, "auth.whoami", "R0", run, render_generic("Operator Identity & Auth Status"))

    @auth_group.command("check")
    @pass_ctx
    def auth_check_cmd(ctx: Any) -> None:
        """Audita contas AdminUser, sessões OAuth Doorkeeper e tokens ativos [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'admin_users', (SELECT COUNT(*) FROM admin_users),
              'active_users', (SELECT COUNT(*) FROM users WHERE status = 1),
              'oauth_applications', (SELECT COUNT(*) FROM oauth_applications),
              'active_oauth_tokens', (SELECT COUNT(*) FROM oauth_access_tokens WHERE revoked_at IS NULL),
              'mcp_credentials_active', (SELECT COUNT(*) FROM mcp_agent_credentials WHERE status = 'active' AND revoked_at IS NULL)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "auth.check", "R0", run, render_generic("Auth & Identity Integrity Check"))

    # ── avalia context ──
    @cli.group("context")
    def context_group() -> None:
        """Validação de ambiente e isolamento multi-tenant (company_id) [R0]."""

    @context_group.command("show")
    @pass_ctx
    def context_show_cmd(ctx: Any) -> None:
        """Exibe contexto operacional ativo (ambiente, banco alvo, versão e travas) [R0]."""
        def run() -> Dict[str, Any]:
            db = query_obj(ctx.backend, "SELECT json_build_object('database', current_database(), 'pg_user', current_user, 'server_time', NOW());")
            return {
                "env": ctx.env,
                "json_mode": ctx.as_json,
                "default_mutation_mode": "dry-run",
                "database": db.get("database"),
                "pg_user": db.get("pg_user"),
                "server_time": db.get("server_time"),
            }

        execute_command(ctx, "context.show", "R0", run, render_generic("Active Operational Context"))

    @context_group.command("validate-tenant")
    @click.argument("company_id", type=int)
    @pass_ctx
    def context_validate_tenant_cmd(ctx: Any, company_id: int) -> None:
        """Valida existência, status, plano e fronteira multi-tenant de uma empresa [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT row_to_json(t) FROM (
              SELECT
                c.id as company_id, c.name, c.slug, c.status, c.verified, c.plan_id,
                p.name as plan_name,
                (SELECT COUNT(*) FROM company_members WHERE company_id = c.id) as members_count,
                (SELECT COUNT(*) FROM leads WHERE company_id = c.id) as leads_count,
                (SELECT COUNT(*) FROM sales_accounts WHERE company_id = c.id) as crm_accounts_count
              FROM companies c
              LEFT JOIN plans p ON p.id = c.plan_id
              WHERE c.id = {int(company_id)}
            ) t;
            """
            rec = query_obj(ctx.backend, sql)
            rec["tenant_valid"] = bool(rec.get("company_id"))
            return rec

        execute_command(ctx, "context.validate-tenant", "R0", run, render_generic(f"Tenant Isolation Check #{company_id}"))

    # ── avalia policy ──
    @cli.group("policy")
    def policy_group() -> None:
        """Policy Engine central (RBAC, níveis de risco R0..R3 e regras de aprovação) [R0]."""

    @policy_group.command("rules")
    @pass_ctx
    def policy_rules_cmd(ctx: Any) -> None:
        """Exibe matriz oficial de políticas R0..R3 da CLI avalia [R0]."""
        def run() -> Dict[str, Any]:
            return {"items": [{"risk_tier": k, **v} for k, v in RISK_POLICIES.items()]}

        execute_command(ctx, "policy.rules", "R0", run, render_generic("Governance Risk Policies (R0..R3)"))

    @policy_group.command("check")
    @click.argument("tool_id")
    @click.option("--dry-run", is_flag=True, default=True)
    @click.option("--reason", default="")
    @pass_ctx
    def policy_check_cmd(ctx: Any, tool_id: str, dry_run: bool, reason: str) -> None:
        """Avalia se uma operação cumpre as regras de governança antes da execução [R0]."""
        def run() -> Dict[str, Any]:
            norm = tool_id.strip().replace(" ", ".").removeprefix("avalia.")
            match = next((t for t in _collect_all_tools(cli) if t["id"] == norm), None)
            if not match:
                return {"allowed": False, "reason": f"Tool '{norm}' não encontrada no registry."}
            pol = RISK_POLICIES[match["risk_tier"]]
            missing = []
            if pol["requires_reason"] and not dry_run and len(reason.strip()) < 10:
                missing.append("--reason (>= 10 chars)")
            return {
                "tool": norm,
                "risk_tier": match["risk_tier"],
                "dry_run": dry_run,
                "allowed": len(missing) == 0,
                "human_approval_required": pol["human_approval"],
                "missing_requirements": missing,
            }

        execute_command(ctx, "policy.check", "R0", run, render_generic(f"Policy Check: {tool_id}"))

    # ── avalia plan ──
    @cli.group("plan")
    def plan_group() -> None:
        """Simulador composto de Plan/Apply para mudanças multi-etapa [R0]."""

    @plan_group.command("simulate")
    @click.option("--steps", required=True, help="Lista de tool_ids separados por vírgula (ex: gsc.opportunities,seo.report).")
    @pass_ctx
    def plan_simulate_cmd(ctx: Any, steps: str) -> None:
        """Valida sequência composta de comandos, calcula risco máximo e requisitos de aprovação [R0]."""
        def run() -> Dict[str, Any]:
            all_map = {t["id"]: t for t in _collect_all_tools(cli)}
            order = {"R0": 0, "R1": 1, "R2": 2, "R3": 3}
            max_r = "R0"
            items = []
            unknown = []
            for idx, raw in enumerate(steps.split(","), start=1):
                tid = raw.strip().replace(" ", ".").removeprefix("avalia.")
                if not tid:
                    continue
                t = all_map.get(tid)
                if not t:
                    unknown.append(tid)
                    items.append({"step": idx, "tool": tid, "risk": "UNKNOWN", "valid": False})
                else:
                    if order[t["risk_tier"]] > order[max_r]:
                        max_r = t["risk_tier"]
                    items.append({"step": idx, "tool": tid, "risk": t["risk_tier"], "valid": True})
            return {
                "total_steps": len(items),
                "valid_plan": len(unknown) == 0 and len(items) > 0,
                "highest_risk_tier": max_r,
                "requires_human_approval": max_r == "R3",
                "unknown_tools": unknown,
                "items": items,
            }

        execute_command(ctx, "plan.simulate", "R0", run, render_generic("Composite Plan Simulation"))

    # ── avalia audit ──
    @cli.group("audit")
    def audit_group() -> None:
        """Trilha de auditoria centralizada (PaperTrail versions, Billing, Sales e Domain Events) [R0]."""

    @audit_group.command("trail")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def audit_trail_cmd(ctx: Any, limit: int) -> None:
        """Resumo consolidado de todas as trilhas de auditoria do banco [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'papertrail_versions', (SELECT COUNT(*) FROM versions),
              'domain_events', (SELECT COUNT(*) FROM domain_events),
              'billing_audit_logs', (SELECT COUNT(*) FROM billing_audit_logs),
              'sales_audit_logs', (SELECT COUNT(*) FROM sales_audit_logs),
              'review_audit_events', (SELECT COUNT(*) FROM review_audit_events),
              'items', COALESCE((
                SELECT json_agg(row_to_json(v)) FROM (
                  SELECT id, item_type, item_id, event, whodunnit, created_at
                  FROM versions
                  ORDER BY id DESC
                  LIMIT {int(limit)}
                ) v
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "audit.trail", "R0", run, render_generic("Unified Compliance Audit Trail"))

    @audit_group.command("domain-events")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def audit_domain_events_cmd(ctx: Any, limit: int) -> None:
        """Lista eventos de domínio recentes (domain_events) [R0]."""
        execute_command(
            ctx,
            "audit.domain-events",
            "R0",
            lambda: table_overview(ctx.backend, "domain_events", ["id", "event_type", "aggregate_type", "aggregate_id", "occurred_at"], order_by="id DESC", limit=limit, group_by_col="event_type"),
            render_generic("Domain Events Audit Log"),
        )
