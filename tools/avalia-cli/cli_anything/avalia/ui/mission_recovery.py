"""Recovery, Rollback, Resource Inspector & Observability CLI."""
from __future__ import annotations

import json
import os
from typing import Any

import click
from rich.table import Table
from rich.text import Text

from cli_anything.avalia.ui.mission_agents import AgentError, TOKEN_PATTERN, _request, _safe
from cli_anything.avalia.ui.theme import get_console, panel_box


def _operator_token() -> str:
    token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
    if not token or TOKEN_PATTERN.fullmatch(token):
        raise AgentError("Operação exige credencial administrativa de operador.")
    return token


def register_recovery_and_resource_commands(root: click.Group, mission: click.Group, pass_ctx: Any) -> None:
    def emit(ctx: Any, data: dict[str, Any]) -> None:
        if ctx.as_json:
            click.echo(json.dumps(data, ensure_ascii=False))
        else:
            table = Table(box=panel_box(), expand=True)
            table.add_column("Campo")
            table.add_column("Valor", overflow="fold")
            for k, v in data.items():
                table.add_row(Text(str(k)), Text(_safe(v)))
            get_console().print(table)

    # --- Recovery commands on `avalia mission` ---
    @mission.command("recovery")
    @pass_ctx
    def recovery_cmd(ctx: Any) -> None:
        """Visão consolidada de recuperação, execuções e DLQ [R0]."""
        try:
            dlq = _request(ctx.env, "GET", "/api/v1/admin/mission_control_recovery/dead_letters", _operator_token())
            hist = _request(ctx.env, "GET", "/api/v1/admin/mission_control_recovery/rollback_history", _operator_token())
            emit(ctx, {"dead_letters": dlq.get("data", []), "rollback_history": hist.get("data", [])})
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @mission.command("failed")
    @pass_ctx
    def failed_cmd(ctx: Any) -> None:
        """Lista itens na Dead Letter Queue elegíveis para retry [R0]."""
        try:
            emit(ctx, _request(ctx.env, "GET", "/api/v1/admin/mission_control_recovery/dead_letters?status=pending", _operator_token()))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @mission.command("retry")
    @click.argument("dlq_id", type=click.IntRange(1))
    @pass_ctx
    def retry_cmd(ctx: Any, dlq_id: int) -> None:
        """Reprocessa item idempotente da Dead Letter Queue [R3]."""
        try:
            emit(ctx, _request(ctx.env, "POST", f"/api/v1/admin/mission_control_recovery/dead_letters/{dlq_id}/retry", _operator_token(), {}))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @mission.command("rollback-preview")
    @click.argument("execution_id", type=click.IntRange(1))
    @pass_ctx
    def rollback_preview_cmd(ctx: Any, execution_id: int) -> None:
        """Gera plano de compensação a partir do snapshot da execução [R2]."""
        try:
            emit(ctx, _request(ctx.env, "POST", f"/api/v1/admin/mission_control_recovery/executions/{execution_id}/rollback_preview", _operator_token(), {}))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @mission.command("rollback-approve")
    @click.argument("plan_id", type=click.IntRange(1))
    @click.option("--digest", required=True)
    @click.option("--reason", required=True)
    @pass_ctx
    def rollback_approve_cmd(ctx: Any, plan_id: int, digest: str, reason: str) -> None:
        """Aprova plano de compensação vinculado ao digest [R4]."""
        try:
            emit(ctx, _request(ctx.env, "POST", f"/api/v1/admin/mission_control_recovery/compensation_plans/{plan_id}/approve",
                               _operator_token(), {"digest": digest, "reason": reason}))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @mission.command("rollback-apply")
    @click.argument("plan_id", type=click.IntRange(1))
    @click.option("--digest", required=True)
    @click.option("--acknowledge-stale", is_flag=True)
    @pass_ctx
    def rollback_apply_cmd(ctx: Any, plan_id: int, digest: str, acknowledge_stale: bool) -> None:
        """Aplica compensação aprovada com verificação MFA interativa [R4]."""
        try:
            if ctx.as_json:
                raise AgentError("Aplicação de rollback exige terminal interativo com MFA.")
            password = click.prompt("Senha AdminUser", hide_input=True)
            otp = click.prompt("Código MFA", hide_input=True)
            emit(ctx, _request(ctx.env, "POST", f"/api/v1/admin/mission_control_recovery/compensation_plans/{plan_id}/apply",
                               _operator_token(), {
                                   "digest": digest, "password": password, "otp": otp,
                                   "acknowledge_stale": acknowledge_stale,
                               }))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @mission.command("rollback-history")
    @pass_ctx
    def rollback_history_cmd(ctx: Any) -> None:
        """Lista histórico de planos de compensação e recibos [R0]."""
        try:
            emit(ctx, _request(ctx.env, "GET", "/api/v1/admin/mission_control_recovery/rollback_history", _operator_token()))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @mission.command("parity")
    @pass_ctx
    def parity_cmd(ctx: Any) -> None:
        """Consulta matriz completa de paridade ActiveAdmin e cobertura funcional [R0]."""
        try:
            res = _request(ctx.env, "GET", "/api/v1/admin/mission_control_diagnostics/parity", _operator_token())
            summary = {k: res[k] for k in (
                "discovered_actions", "classified_actions", "inventory_coverage_percent",
                "required_authorized_actions", "validated_implementations", "authorized_functional_coverage_percent"
            ) if k in res}
            emit(ctx, summary)
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @mission.command("health")
    @pass_ctx
    def health_cmd(ctx: Any) -> None:
        """Consulta saúde da API, banco, Redis, workers e filas [R0]."""
        try:
            emit(ctx, _request(ctx.env, "GET", "/api/v1/admin/mission_control_observability/health", _operator_token()))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @mission.command("audit")
    @click.option("--action", "action_name", default="")
    @click.option("--risk", "risk_tier", default="")
    @pass_ctx
    def audit_cmd(ctx: Any, action_name: str, risk_tier: str) -> None:
        """Consulta trilha de auditoria persistente com segredos redigidos [R0]."""
        try:
            q = f"?action_name={action_name}&risk_tier={risk_tier}"
            emit(ctx, _request(ctx.env, "GET", f"/api/v1/admin/mission_control_observability/audit{q}", _operator_token()))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    # --- Universal Read-only ActiveAdmin Resource Inspector `avalia resource` ---
    @root.group("resource")
    def resource_group() -> None:
        """Consulta paginada e segura de qualquer recurso ActiveAdmin [R0]."""

    @resource_group.command("list")
    @click.argument("resource_name")
    @click.option("--q", default="")
    @click.option("--page", default=1, type=click.IntRange(1))
    @click.option("--per-page", default=20, type=click.IntRange(1, 100))
    @pass_ctx
    def resource_list_cmd(ctx: Any, resource_name: str, q: str, page: int, per_page: int) -> None:
        """Lista registros de um recurso ActiveAdmin via API autenticada [R0]."""
        try:
            import urllib.parse
            qs = urllib.parse.urlencode({"q": q, "page": page, "per_page": per_page})
            emit(ctx, _request(ctx.env, "GET", f"/api/v1/admin/mission_control_resources/{resource_name}?{qs}", _operator_token()))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @resource_group.command("show")
    @click.argument("resource_name")
    @click.argument("record_id", type=click.IntRange(1))
    @pass_ctx
    def resource_show_cmd(ctx: Any, resource_name: str, record_id: int) -> None:
        """Inspeciona registro individual ActiveAdmin com redação de segredos [R0]."""
        try:
            emit(ctx, _request(ctx.env, "GET", f"/api/v1/admin/mission_control_resources/{resource_name}/{record_id}", _operator_token()))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @resource_group.command("hub")
    @click.argument("hub_name")
    @pass_ctx
    def resource_hub_cmd(ctx: Any, hub_name: str) -> None:
        """Inspeciona hub operacional (dashboard, buyer_intent, etc.) [R0]."""
        try:
            emit(ctx, _request(ctx.env, "GET", f"/api/v1/admin/mission_control_hubs/{hub_name}", _operator_token()))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

