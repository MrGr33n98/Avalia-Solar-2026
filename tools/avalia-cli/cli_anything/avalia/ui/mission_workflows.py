"""Workflow Engine & Cron Scheduler CLI."""
from __future__ import annotations

import json
import os
import re
from typing import Any

import click
from rich.table import Table
from rich.text import Text

from cli_anything.avalia.ui.mission_agents import AgentError, TOKEN_PATTERN, _request, _safe
from cli_anything.avalia.ui.theme import get_console, panel_box

CRON_RE = re.compile(r"^(\S+\s+){4}\S+$")


def _operator_token() -> str:
    token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
    if not token or TOKEN_PATTERN.fullmatch(token):
        raise AgentError("Operação exige credencial administrativa de operador.")
    return token


def register_workflow_and_cron_commands(root: click.Group, pass_ctx: Any) -> None:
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

    @root.group("workflow")
    def workflow_group() -> None:
        """Workflow Engine: DAG declarativo e versionado [R0/R2]."""

    @workflow_group.command("list")
    @pass_ctx
    def wf_list(ctx: Any) -> None:
        """Lista workflows declarativos cadastrados [R0]."""
        try:
            emit(ctx, _request(ctx.env, "GET", "/api/v1/admin/mission_control_workflows", _operator_token()))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @workflow_group.command("create")
    @click.argument("yaml_file", type=click.Path(exists=True, dir_okay=False))
    @pass_ctx
    def wf_create(ctx: Any, yaml_file: str) -> None:
        """Registra workflow declarativo a partir de arquivo YAML [R2]."""
        try:
            with open(yaml_file, "r", encoding="utf-8") as handle:
                raw = handle.read(32769)
            if len(raw.encode("utf-8")) > 32768:
                raise AgentError("YAML excede 32KB.")
            emit(ctx, _request(ctx.env, "POST", "/api/v1/admin/mission_control_workflows", _operator_token(), {"yaml": raw}))
        except (OSError, AgentError) as exc:
            raise click.ClickException(str(exc)) from None

    @workflow_group.command("validate")
    @click.argument("workflow_id", type=click.IntRange(1))
    @pass_ctx
    def wf_validate(ctx: Any, workflow_id: int) -> None:
        """Valida DAG e ordem topológica do workflow [R0]."""
        try:
            emit(ctx, _request(ctx.env, "GET", f"/api/v1/admin/mission_control_workflows/{workflow_id}/preview", _operator_token()))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @workflow_group.command("preview")
    @click.argument("workflow_id", type=click.IntRange(1))
    @pass_ctx
    def wf_preview(ctx: Any, workflow_id: int) -> None:
        """Visualiza plano de execução DAG sem executar mutações [R0]."""
        try:
            emit(ctx, _request(ctx.env, "GET", f"/api/v1/admin/mission_control_workflows/{workflow_id}/preview", _operator_token()))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @workflow_group.command("run")
    @click.argument("workflow_id", type=click.IntRange(1))
    @click.option("--force-preview", is_flag=True)
    @pass_ctx
    def wf_run(ctx: Any, workflow_id: int, force_preview: bool) -> None:
        """Executa passos allowlisted do workflow (sem auto-aprovar mutações) [R2]."""
        try:
            emit(ctx, _request(ctx.env, "POST", f"/api/v1/admin/mission_control_workflows/{workflow_id}/run",
                               _operator_token(), {"force_preview": force_preview}))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    for act in ("inspect", "history", "pause", "resume"):
        def _make_wf_show(cmd_name: str):
            @workflow_group.command(cmd_name)
            @click.argument("workflow_id", type=click.IntRange(1))
            @pass_ctx
            def _cmd(ctx: Any, workflow_id: int) -> None:
                try:
                    res = _request(ctx.env, "GET", f"/api/v1/admin/mission_control_workflows/{workflow_id}", _operator_token())
                    emit(ctx, {"action": cmd_name, **res})
                except AgentError as exc:
                    raise click.ClickException(str(exc)) from None
        _make_wf_show(act)

    @root.group("cron")
    def cron_group() -> None:
        """Cron Scheduler: agendamentos com lock distribuído e kill switch [R0/R3]."""

    @cron_group.command("list")
    @pass_ctx
    def cron_list(ctx: Any) -> None:
        """Lista cron jobs cadastrados [R0]."""
        try:
            emit(ctx, _request(ctx.env, "GET", "/api/v1/admin/mission_control_cron_jobs", _operator_token()))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @cron_group.command("validate")
    @click.argument("expression")
    @pass_ctx
    def cron_validate(ctx: Any, expression: str) -> None:
        """Valida expressão cron de 5 campos [R0]."""
        ok = bool(CRON_RE.match(expression.strip()))
        if not ok:
            raise click.ClickException("Expressão cron deve conter 5 campos.")
        emit(ctx, {"valid": True, "cron_expression": expression.strip()})

    @cron_group.command("create")
    @click.option("--name", required=True)
    @click.option("--cron", "cron_expression", required=True)
    @click.option("--timezone", default="America/Sao_Paulo")
    @click.option("--workflow-id", type=click.IntRange(1))
    @click.option("--operation")
    @pass_ctx
    def cron_create(ctx: Any, name: str, cron_expression: str, timezone: str, workflow_id: int | None, operation: str | None) -> None:
        """Cria cron job persistente (default disabled) [R2]."""
        try:
            payload: dict[str, Any] = {"name": name, "cron_expression": cron_expression, "timezone": timezone}
            if workflow_id is not None:
                payload["workflow_id"] = workflow_id
            if operation is not None:
                payload["operation"] = operation
            emit(ctx, _request(ctx.env, "POST", "/api/v1/admin/mission_control_cron_jobs", _operator_token(), payload))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    for action in ("enable", "disable", "run-now", "kill-switch"):
        ep = action.replace("-", "_")
        def _make_cron_post(cmd_name: str, endpoint: str):
            @cron_group.command(cmd_name)
            @click.argument("job_id", type=click.IntRange(1))
            @pass_ctx
            def _cmd(ctx: Any, job_id: int) -> None:
                try:
                    emit(ctx, _request(ctx.env, "POST", f"/api/v1/admin/mission_control_cron_jobs/{job_id}/{endpoint}", _operator_token(), {}))
                except AgentError as exc:
                    raise click.ClickException(str(exc)) from None
        _make_cron_post(action, ep)

    @cron_group.command("history")
    @click.argument("job_id", type=click.IntRange(1))
    @pass_ctx
    def cron_history(ctx: Any, job_id: int) -> None:
        """Consulta histórico de execuções do cron job [R0]."""
        try:
            emit(ctx, _request(ctx.env, "GET", f"/api/v1/admin/mission_control_cron_jobs/{job_id}/runs", _operator_token()))
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @cron_group.command("next-run")
    @pass_ctx
    def cron_next_run(ctx: Any) -> None:
        """Lista próximos horários agendados dos cron jobs ativos [R0]."""
        try:
            res = _request(ctx.env, "GET", "/api/v1/admin/mission_control_cron_jobs", _operator_token())
            items = [{"name": j["name"], "enabled": j["enabled"], "next_run_at": j.get("next_run_at")} for j in res.get("data", [])]
            emit(ctx, {"items": items})
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

