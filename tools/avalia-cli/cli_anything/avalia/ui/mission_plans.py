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
ADAPTERS = {
    OPERATION: ("company_id", ("seo_title",)),
    "product.update_seo_title": ("product_id", ("seo_title",)),
    "category.update_seo_title": ("category_id", ("seo_title",)),
    "article.update_seo_title": ("article_id", ("seo_title", "meta_title")),
    "review.request_analysis": ("review_id", ("status",)),
    "chat_lead.qualify": ("chat_lead_id", ("sales_status",)),
    "company_service.update_description": ("company_service_id", ("description",)),
    "brand.update_name": ("brand_id", ("name",)),
    "knowledge_article.update_draft_title": ("knowledge_article_id", ("title",)),
    "company.update_seo_description": ("company_id", ("seo_description", "meta_description")),
    "product.update_seo_description": ("product_id", ("seo_description", "meta_description")),
    "category.update_seo_description": ("category_id", ("seo_description",)),
    "article.update_seo_description": ("article_id", ("seo_description", "meta_description")),
    "product.update_name": ("product_id", ("name",)),
    "company_service.update_name": ("company_service_id", ("name",)),
    "knowledge_article.update_draft_content": ("knowledge_article_id", ("content",)),
    "chat_lead.mark_contacted": ("chat_lead_id", ("sales_status",)),
}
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
            or not isinstance(plan.get("operation"), str) or plan["operation"] not in ADAPTERS
            or plan.get("task_id") != task_id):
        raise AgentError("Plano não suportado.")
    id_key, allowed = ADAPTERS[plan["operation"]]
    if type(plan.get(id_key)) is not int or plan[id_key] < 1:
        raise AgentError("Identificador de recurso incompatível.")
    changes = plan.get("changes")
    if (not isinstance(changes, list) or not 1 <= len(changes) <= len(allowed)
            or any(not isinstance(change, dict) or change.get("field") not in allowed
                   or "before" not in change or type(change["before"]) not in (str, type(None))
                   or not isinstance(change.get("after"), str) for change in changes)
            or len({change["field"] for change in changes}) != len(changes)):
        raise AgentError("Diff incompatível.")
    fields = ("schema_version", "operation", "environment", "task_id", "task_version",
              "assignment_id", "review_id", "proposal_review_id", "proposal_digest", id_key, "record_updated_at")
    clean = {k: plan[k] for k in fields if k in plan and type(plan[k]) in (str, int)}
    clean["changes"] = [{k: change[k] for k in ("field", "before", "after")} for change in changes]
    return {"environment": env, "data": {
        **{k: row[k] for k in ("id", "digest", "created_by_id", "created_at", "expires_at")
           if k in row and type(row[k]) in (int, str)},
        "payload": clean, "preview_only": True, "execution_authorized": False},
        "fresh": body["fresh"], "execution_enabled": False}


def render_plan(result: dict) -> Group:
    row = result["data"]
    plan = row["payload"]
    id_key, _ = ADAPTERS[plan["operation"]]
    table = Table(box=panel_box(), expand=True)
    table.add_column("Campo")
    table.add_column("Antes", overflow="fold", style="as.warning")
    table.add_column("Depois", overflow="fold", style="as.primary")
    for change in plan["changes"]:
        table.add_row(Text(change["field"]), Text(_safe(change["before"] if change["before"] is not None else "(null)")),
                      Text(_safe(change["after"])))
    return Group(
        Text("MISSION CONTROL / CHANGE PLAN — PREVIEW", style="as.primary"),
        Text(f"Ambiente: {result['environment']} | Recurso: {id_key}={plan.get(id_key, '?')} | Tarefa: {plan.get('task_id', '?')}"),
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

    @mission.command("adapters")
    @click.option("--live", is_flag=True, help="Consulta catálogo completo de adapters no servidor.")
    @click.option("--department", default="")
    @pass_ctx
    def adapters(ctx, live: bool, department: str):
        """List supported typed operations (local apply or live server discovery)."""
        if live:
            token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
            if TOKEN_PATTERN.fullmatch(token):
                raise click.ClickException("Credencial de agente não pode consultar catálogo administrativo.")
            q = f"?department={department}" if department else ""
            try:
                res = _request(ctx.env, "GET", f"/api/v1/admin/mission_control_adapters{q}", token)
                click.echo(json.dumps(res, ensure_ascii=False, indent=2))
                return
            except AgentError as exc:
                raise click.ClickException(str(exc)) from None
        click.echo(json.dumps({key: {"id_key": spec[0], "fields": list(spec[1])}
                               for key, spec in ADAPTERS.items()}, ensure_ascii=True, indent=2))

    @mission.command("plan-build")
    @click.argument("task_id", type=click.IntRange(1))
    @click.option("--version", required=True, type=click.IntRange(0))
    @click.option("--proposal-digest", required=True)
    @pass_ctx
    def build(ctx, task_id, version, proposal_digest):
        """Registra preview tipado de proposta aceita, sem alterar o catálogo [R2]."""
        emit(ctx, lambda: request_plan(ctx.env, task_id, True, version, proposal_digest))

    @mission.command("plan-show")
    @click.argument("task_id", type=click.IntRange(1))
    @pass_ctx
    def show(ctx, task_id):
        """Mostra diff persistido e informa se ainda corresponde ao registro atual [R0]."""
        emit(ctx, lambda: request_plan(ctx.env, task_id))
