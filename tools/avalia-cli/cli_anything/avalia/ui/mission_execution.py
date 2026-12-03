"""Explicit human apply for the isolated Mission Control pilot."""
from __future__ import annotations

import json
import os
import re

import click

from cli_anything.avalia.ui.mission_agents import AgentError, TOKEN_PATTERN, _request
from cli_anything.avalia.ui.mission_plans import request_plan

DIGEST = re.compile(r"[0-9a-f]{64}\Z")


def execution_request(env, task_id, payload=None):
    if env != "local" or type(task_id) is not int or task_id < 1:
        raise AgentError("Execução disponível somente em ambiente local isolado.")
    token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
    if not token or TOKEN_PATTERN.fullmatch(token):
        raise AgentError("Credencial de operador necessária.")
    action = "apply" if payload is not None else "receipt"
    result = _request(env, "POST" if payload is not None else "GET",
                      f"/api/v1/admin/mission_control_tasks/{task_id}/change_plan/{action}",
                      token, {"execution": payload} if payload is not None else None)
    row = result.get("data")
    if (not isinstance(row, dict) or row.get("status") != "done"
            or not isinstance(row.get("digest"), str) or not DIGEST.fullmatch(row["digest"])
            or (payload is not None and row["digest"] != payload["digest"])):
        raise AgentError("Recibo inválido; consulte execution-show antes de repetir.")
    return {k: row[k] for k in ("id", "plan_id", "digest", "actor_id", "status", "created_at")
            if k in row and type(row[k]) in (str, int)}


def interactive_apply(env, task_id, digest, reason, as_json=False):
    if (env != "local" or as_json or not click.get_text_stream("stdin").isatty()
            or not click.get_text_stream("stdout").isatty()
            or not DIGEST.fullmatch(digest) or not reason.strip() or len(reason) > 500):
        raise AgentError("Operação local exige terminal interativo, digest e justificativa.")
    preview = request_plan(env, task_id)
    if not preview["fresh"] or preview["data"]["digest"] != digest:
        raise AgentError("Plano desatualizado ou digest divergente.")
    click.echo(json.dumps(preview["data"]["payload"], ensure_ascii=True, indent=2))
    if click.prompt("Digite o digest completo para aprovar", default="", show_default=False) != digest:
        raise AgentError("Aprovação cancelada.")
    password = click.prompt("Senha AdminUser", hide_input=True)
    otp = click.prompt("Código MFA", hide_input=True)
    return execution_request(env, task_id, {"digest": digest, "reason": reason,
                                             "password": password, "otp": otp})


def register_execution_commands(mission, pass_ctx):
    @mission.command("plan-apply")
    @click.argument("task_id", type=click.IntRange(1))
    @click.option("--digest", required=True)
    @click.option("--reason", required=True)
    @pass_ctx
    def apply(ctx, task_id, digest, reason):
        """Review and apply the exact plan with interactive MFA (local only)."""
        try:
            receipt = interactive_apply(ctx.env, task_id, digest, reason, ctx.as_json)
            click.echo(json.dumps(receipt, ensure_ascii=True))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @mission.command("execution-show")
    @click.argument("task_id", type=click.IntRange(1))
    @pass_ctx
    def show(ctx, task_id):
        """Read the committed receipt; never repeats a mutation."""
        try:
            click.echo(json.dumps(execution_request(ctx.env, task_id), ensure_ascii=True))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None
