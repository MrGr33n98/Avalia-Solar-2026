"""Read-only release diagnostics. Route counts are not parity coverage."""
from __future__ import annotations

import json
import os

import click
from rich.console import Group
from rich.table import Table
from rich.text import Text

from cli_anything.avalia.ui.mission_agents import AgentError, TOKEN_PATTERN, _request, _safe
from cli_anything.avalia.ui.theme import get_console, panel_box

BASE = "/api/v1/admin/mission_control_diagnostics"


def _get(env: str, endpoint: str) -> dict:
    if endpoint not in ("readiness", "inventory"):
        raise AgentError("Diagnóstico inválido.")
    token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
    if not token or TOKEN_PATTERN.fullmatch(token):
        raise AgentError("Diagnóstico exige credencial administrativa de operador.")
    body = _request(env, "GET", BASE + "/" + endpoint, token)
    if body.get("schema_version") != 1 or body.get("execution_enabled") is not False:
        raise AgentError("Contrato de diagnóstico incompatível.")
    return body


def readiness(env: str) -> dict:
    body = _get(env, "readiness")
    if body.get("production_ready") is not False:
        raise AgentError("Contrato de prontidão incompatível.")
    fields = ("blockers", "missing_tables", "missing_otp_columns")
    result = {"environment": env, "production_ready": False, "execution_enabled": False}
    for key in fields:
        items = body.get(key)
        if not isinstance(items, list) or any(not isinstance(item, str) for item in items):
            raise AgentError("Contrato de diagnóstico inválido.")
        result[key] = items
    flags = body.get("flags")
    if not isinstance(flags, dict) or any(type(value) is not bool for value in flags.values()):
        raise AgentError("Contrato de flags inválido.")
    result["flags"] = {key: flags[key] for key in (
        "MISSION_CONTROL_TASKS_ENABLED", "MISSION_CONTROL_AGENTS_ENABLED",
        "MISSION_CONTROL_REVIEWS_ENABLED", "MISSION_CONTROL_PLANS_ENABLED") if key in flags}
    for key in ("approver_binding_configured", "approver_binding_matches_actor",
                "approver_account_exists", "approver_otp_required"):
        if type(body.get(key)) is not bool:
            raise AgentError("Contrato de identidade inválido.")
        result[key] = body[key]
    return result


def inventory(env: str, query: str = "", limit: int = 100) -> dict:
    if not 1 <= limit <= 2000:
        raise AgentError("Limite inválido.")
    body = _get(env, "inventory")
    rows = body.get("routes")
    if (body.get("inventory_type") != "runtime_admin_route_candidates"
            or body.get("coverage_percent") is not None
            or type(body.get("verified_action_count")) is not int or body["verified_action_count"] != 0
            or not isinstance(rows, list) or len(rows) != body.get("candidate_count")):
        raise AgentError("Contrato de inventário incompatível.")
    clean = []
    fields = ("controller", "action", "verb", "path", "parity")
    for row in rows:
        if not isinstance(row, dict) or row.get("parity") != "unverified" or any(
                not isinstance(row.get(key), str) for key in fields):
            raise AgentError("Contrato de rota inválido.")
        item = {key: row[key] for key in fields}
        if query.casefold() in " ".join(item.values()).casefold():
            clean.append(item)
    return {"environment": env, "candidate_count": len(rows), "matched": len(clean),
            "items": clean[:limit], "verified_action_count": 0,
            "coverage_percent": None, "execution_enabled": False}


def render_readiness(data: dict) -> Group:
    table = Table(box=panel_box(), expand=True)
    table.add_column("Gate")
    table.add_column("Status")
    for flag, enabled in data["flags"].items():
        table.add_row(Text(flag), Text("ON" if enabled else "OFF", style="as.success" if enabled else "as.warning"))
    for key in ("approver_binding_configured", "approver_binding_matches_actor",
                "approver_account_exists", "approver_otp_required"):
        table.add_row(Text(key), Text("SIM" if data[key] else "NÃO"))
    issues = [Text("- " + _safe(issue), style="as.warning") for issue in data["blockers"]]
    columns = [Text("- " + _safe(col)) for col in data["missing_otp_columns"]]
    return Group(Text("MISSION CONTROL / RELEASE READINESS", style="as.primary"),
                 Text("Ambiente: " + data["environment"]), table,
                 Text("BLOQUEIOS", style="as.warning"), *issues,
                 Text("COLUNAS OTP AUSENTES", style="as.warning"), *columns,
                 Text("PRODUÇÃO NÃO LIBERADA | EXECUÇÃO BLOQUEADA", style="as.warning"))


def render_inventory(data: dict) -> Group:
    table = Table(box=panel_box(), expand=True)
    for name in ("Controller", "Action", "Verb", "Path"):
        table.add_column(name, overflow="fold")
    for row in data["items"]:
        table.add_row(*(Text(_safe(row[key])) for key in ("controller", "action", "verb", "path")))
    return Group(Text("MISSION CONTROL / ADMIN ROUTE INVENTORY", style="as.primary"),
                 Text(f"Rotas candidatas: {data['candidate_count']} | Filtro: {data['matched']} | Exibidas: {len(data['items'])}"),
                 table, Text("Paridade funcional NÃO MEDIDA. Rotas não equivalem a todas as ações.", style="as.warning"))


def register_diagnostics_commands(mission, pass_ctx) -> None:
    def emit(ctx, callback, renderer):
        try:
            result = callback()
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None
        if ctx.as_json:
            click.echo(json.dumps(result, ensure_ascii=False))
        else:
            get_console().print(renderer(result))

    @mission.command("readiness")
    @pass_ctx
    def check(ctx):
        """Consulta gates de release e pré-requisitos do aprovador [R0]."""
        emit(ctx, lambda: readiness(ctx.env), render_readiness)

    @mission.command("admin-inventory")
    @click.option("--query", default="")
    @click.option("--limit", default=100, type=click.IntRange(1, 2000))
    @pass_ctx
    def routes(ctx, query, limit):
        """Lista rotas administrativas reais; não mede paridade funcional [R0]."""
        emit(ctx, lambda: inventory(ctx.env, query, limit), render_inventory)
