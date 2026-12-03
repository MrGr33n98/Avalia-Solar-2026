"""Agent Orchestration Engine CLI: registry, health, capabilities, quotas, costs, and runtimes."""
from __future__ import annotations

import json
import os
from typing import Any

import click
from rich.table import Table
from rich.text import Text

from cli_anything.avalia.runtimes import RUNTIMES, get_runtime
from cli_anything.avalia.ui.mission_agents import AgentError, EXECUTORS, TOKEN_PATTERN, _request, _safe
from cli_anything.avalia.ui.mission_tasks import DEPARTMENTS
from cli_anything.avalia.ui.theme import get_console, panel_box


def _operator_token() -> str:
    token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
    if not token or TOKEN_PATTERN.fullmatch(token):
        raise AgentError("Operação exige credencial administrativa de operador.")
    return token


def register_agents_management_commands(root: click.Group, pass_ctx: Any) -> None:
    @root.group("agents")
    def agents_group() -> None:
        """Agent Orchestration Engine: registro, quotas, custos e runtimes [R0/R3]."""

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

    @agents_group.command("list")
    @click.option("--seed", is_flag=True, help="Inicializa os 14 agentes padrão se vazio.")
    @pass_ctx
    def list_cmd(ctx: Any, seed: bool) -> None:
        """Lista agentes registrados no Agent Registry [R0]."""
        try:
            q = "?seed=true" if seed else ""
            res = _request(ctx.env, "GET", f"/api/v1/admin/mission_control_agents{q}", _operator_token())
            emit(ctx, res)
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @agents_group.command("register")
    @click.option("--slug", required=True)
    @click.option("--name", required=True)
    @click.option("--executor", required=True, type=click.Choice(EXECUTORS))
    @click.option("--department", required=True, type=click.Choice(DEPARTMENTS))
    @click.option("--budget-cents", default=10000, type=click.IntRange(0))
    @click.option("--daily-quota", default=100, type=click.IntRange(0))
    @pass_ctx
    def register_cmd(ctx: Any, slug: str, name: str, executor: str, department: str, budget_cents: int, daily_quota: int) -> None:
        """Registra novo agente no Agent Registry [R2]."""
        try:
            res = _request(ctx.env, "POST", "/api/v1/admin/mission_control_agents", _operator_token(), {
                "agent": {
                    "slug": slug, "name": name, "executor": executor, "department": department,
                    "budget_cents": budget_cents, "daily_quota": daily_quota,
                }
            })
            emit(ctx, res)
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @agents_group.command("inspect")
    @click.argument("agent_id", type=click.IntRange(1))
    @pass_ctx
    def inspect_cmd(ctx: Any, agent_id: int) -> None:
        """Inspeciona detalhes e execuções recentes de um agente [R0]."""
        try:
            res = _request(ctx.env, "GET", f"/api/v1/admin/mission_control_agents/{agent_id}", _operator_token())
            emit(ctx, res)
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @agents_group.command("health")
    @pass_ctx
    def health_cmd(ctx: Any) -> None:
        """Verifica descoberta e saúde dos runtimes locais (Claude Code, Antigravity, Internal) [R0]."""
        checks = {name: get_runtime(name).health_check() for name in RUNTIMES}
        discovery = {name: get_runtime(name).discover() for name in RUNTIMES}
        emit(ctx, {"health": checks, "discovery": discovery})

    @agents_group.command("capabilities")
    @click.option("--department", default="")
    @pass_ctx
    def capabilities_cmd(ctx: Any, department: str) -> None:
        """Consulta catálogo tipado de capacidades autorizadas no servidor [R0]."""
        try:
            q = f"?department={department}" if department else ""
            res = _request(ctx.env, "GET", f"/api/v1/admin/mission_control_adapters{q}", _operator_token())
            emit(ctx, res)
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @agents_group.command("assign")
    @click.argument("task_id", type=click.IntRange(1))
    @click.option("--executor", required=True, type=click.Choice(EXECUTORS))
    @click.option("--name", required=True)
    @click.option("--version", required=True, type=click.IntRange(0))
    @click.option("--credential-file", required=True, type=click.Path(dir_okay=False))
    @pass_ctx
    def assign_cmd(ctx: Any, task_id: int, executor: str, name: str, version: int, credential_file: str) -> None:
        """Atribui tarefa a um agente com emissão única de token 0600 [R2]."""
        ctx.invoke(root.commands["mission"].commands["agent-assign"], task_id=task_id, executor=executor, name=name, version=version, credential_file=credential_file)

    for status_action in ("pause", "resume", "revoke"):
        def _make_status(act: str):
            @agents_group.command(act)
            @click.argument("agent_id", type=click.IntRange(1))
            @click.option("--reason", default="Operação administrativa")
            @pass_ctx
            def _cmd(ctx: Any, agent_id: int, reason: str) -> None:
                try:
                    res = _request(ctx.env, "POST", f"/api/v1/admin/mission_control_agents/{agent_id}/{act}",
                                   _operator_token(), {"reason": reason})
                    emit(ctx, res)
                except AgentError as exc:
                    raise click.ClickException(str(exc)) from None
        _make_status(status_action)

    for metric_cmd in ("logs", "costs", "quotas", "history"):
        def _make_metric(cmd_name: str):
            @agents_group.command(cmd_name)
            @click.argument("agent_id", type=click.IntRange(1), required=False)
            @pass_ctx
            def _cmd(ctx: Any, agent_id: int | None) -> None:
                try:
                    if agent_id is not None:
                        res = _request(ctx.env, "GET", f"/api/v1/admin/mission_control_agents/{agent_id}", _operator_token())
                    else:
                        res = _request(ctx.env, "GET", "/api/v1/admin/mission_control_agents", _operator_token())
                    emit(ctx, {"view": cmd_name, **res})
                except AgentError as exc:
                    raise click.ClickException(str(exc)) from None
        _make_metric(metric_cmd)

