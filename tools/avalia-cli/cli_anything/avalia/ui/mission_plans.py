"""Typed change-plan preview. No apply or business-approval endpoint."""
from __future__ import annotations

import json
import os
import re

import click
from rich.console import Group
from rich.table import Table
from rich.text import Text

from cli_anything.avalia.ui.mission_agents import AgentError, TOKEN_PATTERN, _request, _safe
from cli_anything.avalia.ui.theme import get_console, panel_box

OPERATION = "company.update_seo_title"
DIGEST = re.compile(r"[0-9a-f]{64}\Z")


def request_plan(env: str, task_id: int, build: bool = False,
                 version: int | None = None, proposal_digest: str | None = None) -> dict:
    if type(task_id) is not int or task_id < 1:
        raise AgentError("ID de tarefa inválido.")
    token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
    if TOKEN_PATTERN.fullmatch(token):
        raise AgentError("Credencial de agente não pode operar planos administrativos.")
    payload = None
    if build:
        if type(version) is not int or version < 0 or not isinstance(proposal_digest, str) or not DIGEST.fullmatch(proposal_digest):
            raise AgentError("Versão ou digest inválido.")
        payload = {"plan": {"expected_version": version, "expected_proposal_digest": proposal_digest}}
    body = _request(env, "POST" if build else "GET",
                    f"/api/v1/admin/mission_control_tasks/{task_id}/change_plan", token, payload)
    row = body.get("data")
    if (not isinstance(row, dict) or row.get("execution_authorized") is not False
            or row.get("preview_only") is not True or type(body.get("fresh")) is not bool
            or not isinstance(row.get("digest"), str) or not DIGEST.fullmatch(row["digest"])):
        raise AgentError("Contrato de plano incompatível.")
    plan = row.get("payload")
    if (not isinstance(plan, dict) or plan.get("schema_version") != 1
            or plan.get("operation") != OPERATION or plan.get("task_id") != task_id):
        raise AgentError("Plano não suportado.")
    changes = plan.get("changes")
    if (not isinstance(changes, list) or len(changes) != 1 or not isinstance(changes[0], dict)
            or changes[0].get("field") != "seo_title"
            or type(changes[0].get("before")) not in (str, type(None))
            or not isinstance(changes[0].get("after"), str)):
        raise AgentError("Diff incompatível.")
    fields = ("schema_version", "operation", "environment", "task_id", "task_version",
              "assignment_id", "review_id", "proposal_digest", "company_id", "record_updated_at")
    clean = {k: plan[k] for k in fields if k in plan and type(plan[k]) in (str, int)}
    clean["changes"] = [{k: changes[0][k] for k in ("field", "before", "after")}]
    return {"environment": env, "data": {
        **{k: row[k] for k in ("id", "digest", "created_by_id", "created_at", "expires_at")
           if k in row and type(row[k]) in (int, str)},
        "payload": clean, "preview_only": True, "execution_authorized": False},
        "fresh": body["fresh"], "execution_enabled": False}


def render_plan(result: dict) -> Group:
    row = result["data"]
    plan = row["payload"]
    change = plan["changes"][0]
    table = Table(box=panel_box(), expand=True)
    table.add_column("Campo")
    table.add_column("Antes", overflow="fold", style="as.warning")
    table.add_column("Depois", overflow="fold", style="as.primary")
    table.add_row(Text(change["field"]), Text(_safe(change["before"] if change["before"] is not None else "(null)")),
                  Text(_safe(change["after"])))
    return Group(
        Text("MISSION CONTROL / CHANGE PLAN — PREVIEW", style="as.primary"),
        Text(f"Ambiente: {result['environment']} | Empresa: {plan.get('company_id', '?')} | Tarefa: {plan.get('task_id', '?')}"),
        Text("Operação: " + plan["operation"]),
        table,
        Text("Digest: " + row["digest"], style="as.muted"),
        Text("Expira: " + _safe(row.get("expires_at", "?"))),
        Text("ATUAL NA CONSULTA" if result["fresh"] else "DESATUALIZADO — NÃO UTILIZAR",
             style="as.success" if result["fresh"] else "as.warning"),
        Text("Preview somente. Nenhum registro de negócio foi alterado; execução não autorizada.", style="as.warning"),
    )


def register_plan_commands(mission, pass_ctx) -> None:
    def emit(ctx, action):
        try:
            result = action()
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None
        if ctx.as_json:
            click.echo(json.dumps(result, ensure_ascii=False))
        else:
            get_console().print(render_plan(result))

    @mission.command("plan-build")
    @click.argument("task_id", type=click.IntRange(1))
    @click.option("--version", required=True, type=click.IntRange(0))
    @click.option("--proposal-digest", required=True)
    @pass_ctx
    def build(ctx, task_id, version, proposal_digest):
        """Registra preview tipado de proposta aceita, sem alterar Company [R2]."""
        emit(ctx, lambda: request_plan(ctx.env, task_id, True, version, proposal_digest))

    @mission.command("plan-show")
    @click.argument("task_id", type=click.IntRange(1))
    @pass_ctx
    def show(ctx, task_id):
        """Mostra diff persistido e informa se ainda corresponde ao registro atual [R0]."""
        emit(ctx, lambda: request_plan(ctx.env, task_id))
