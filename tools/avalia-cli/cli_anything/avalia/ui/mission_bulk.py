"""Bulk Operations Engine CLI: CSV/JSON validate, preview, MFA approve, execute, pause/resume/cancel, retry-failed."""
from __future__ import annotations

import csv
import io
import json
import os
from typing import Any

import click
from rich.table import Table
from rich.text import Text

from cli_anything.avalia.ui.mission_agents import AgentError, TOKEN_PATTERN, _request, _safe
from cli_anything.avalia.ui.theme import get_console, panel_box

MAX_BULK_BYTES = 10 * 1024 * 1024


def _operator_token() -> str:
    token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
    if not token or TOKEN_PATTERN.fullmatch(token):
        raise AgentError("Operação exige credencial administrativa de operador.")
    return token


def parse_bulk_file(path: str, fmt: str) -> tuple[str, int]:
    real = os.path.realpath(path)
    if not os.path.isfile(real) or os.path.getsize(real) > MAX_BULK_BYTES:
        raise AgentError("Arquivo inválido ou acima de 10MB.")
    with open(real, "r", encoding="utf-8") as handle:
        raw = handle.read(MAX_BULK_BYTES + 1)
    if len(raw.encode("utf-8")) > MAX_BULK_BYTES:
        raise AgentError("Payload excede 10MB.")
    if fmt == "json":
        parsed = json.loads(raw)
        if not isinstance(parsed, list) or not parsed:
            raise AgentError("JSON deve conter lista não vazia de objetos.")
        return raw, len(parsed)
    rows = list(csv.DictReader(io.StringIO(raw)))
    if not rows:
        raise AgentError("CSV vazio ou sem cabeçalho.")
    return raw, len(rows)


def register_bulk_commands(root: click.Group, pass_ctx: Any) -> None:
    @root.group("bulk")
    def bulk_group() -> None:
        """Bulk Operations Engine: operações em massa idempotentes com aprovação [R0/R3]."""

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

    @bulk_group.command("validate")
    @click.argument("file_path", type=click.Path(exists=True, dir_okay=False))
    @click.option("--format", "fmt", required=True, type=click.Choice(["csv", "json"]))
    @pass_ctx
    def validate_cmd(ctx: Any, file_path: str, fmt: str) -> None:
        """Valida sintaxe local e contagem de registros de arquivo CSV/JSON [R0]."""
        try:
            _raw, count = parse_bulk_file(file_path, fmt)
            emit(ctx, {"valid": True, "format": fmt, "row_count": count, "file": os.path.basename(file_path)})
        except (AgentError, ValueError) as exc:
            raise click.ClickException(str(exc)) from None

    @bulk_group.command("preview")
    @click.argument("file_path", type=click.Path(exists=True, dir_okay=False))
    @click.option("--operation", required=True)
    @click.option("--format", "fmt", required=True, type=click.Choice(["csv", "json"]))
    @click.option("--chunk-size", default=50, type=click.IntRange(1, 500))
    @pass_ctx
    def preview_cmd(ctx: Any, file_path: str, operation: str, fmt: str, chunk_size: int) -> None:
        """Cria plano em lote persistente com deduplicação e dry-run diff [R2]."""
        try:
            raw, _count = parse_bulk_file(file_path, fmt)
            res = _request(ctx.env, "POST", "/api/v1/admin/mission_control_bulk_batches", _operator_token(), {
                "operation": operation, "source_format": fmt, "payload": raw, "chunk_size": chunk_size,
            })
            emit(ctx, res)
        except (AgentError, ValueError) as exc:
            raise click.ClickException(str(exc)) from None

    def _mfa_prompt(ctx: Any) -> dict[str, str]:
        if ctx.as_json:
            return {}
        return {
            "password": click.prompt("Senha AdminUser do operador", hide_input=True, default="", show_default=False),
            "otp": click.prompt("Código MFA", hide_input=True, default="", show_default=False),
        }

    @bulk_group.command("approve")
    @click.argument("batch_id", type=click.IntRange(1))
    @click.option("--digest", required=True)
    @click.option("--reason", required=True)
    @pass_ctx
    def approve_cmd(ctx: Any, batch_id: int, digest: str, reason: str) -> None:
        """Aprova lote vinculado ao digest SHA-256; MFA obrigatório em produção e em R3/R4 [R3]."""
        try:
            payload: dict[str, Any] = {"digest": digest, "reason": reason, **_mfa_prompt(ctx)}
            res = _request(ctx.env, "POST", f"/api/v1/admin/mission_control_bulk_batches/{batch_id}/approve", _operator_token(), payload)
            emit(ctx, res)
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @bulk_group.command("execute")
    @click.argument("batch_id", type=click.IntRange(1))
    @click.option("--async", "run_async", is_flag=True)
    @pass_ctx
    def execute_cmd(ctx: Any, batch_id: int, run_async: bool) -> None:
        """Executa lote aprovado com receipts por item [R3]."""
        try:
            res = _request(ctx.env, "POST", f"/api/v1/admin/mission_control_bulk_batches/{batch_id}/execute",
                           _operator_token(), {"async": run_async})
            emit(ctx, res)
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @bulk_group.command("rollback")
    @click.argument("batch_id", type=click.IntRange(1))
    @click.option("--digest", required=True)
    @click.option("--reason", required=True)
    @pass_ctx
    def rollback_cmd(ctx: Any, batch_id: int, digest: str, reason: str) -> None:
        """Desfaz o lote pelos snapshots (sem sobrescrever registro alterado depois) com MFA [R3]."""
        try:
            payload: dict[str, Any] = {"digest": digest, "reason": reason, **_mfa_prompt(ctx)}
            res = _request(ctx.env, "POST", f"/api/v1/admin/mission_control_bulk_batches/{batch_id}/rollback",
                           _operator_token(), payload)
            emit(ctx, res)
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    for action in ("status", "report"):
        def _make_show(cmd_name: str):
            @bulk_group.command(cmd_name)
            @click.argument("batch_id", type=click.IntRange(1))
            @pass_ctx
            def _cmd(ctx: Any, batch_id: int) -> None:
                try:
                    res = _request(ctx.env, "GET", f"/api/v1/admin/mission_control_bulk_batches/{batch_id}", _operator_token())
                    emit(ctx, res)
                except AgentError as exc:
                    raise click.ClickException(str(exc)) from None
        _make_show(action)

    for action in ("pause", "resume", "cancel", "retry-failed"):
        endpoint = action.replace("-", "_")
        def _make_post(cmd_name: str, ep: str):
            @bulk_group.command(cmd_name)
            @click.argument("batch_id", type=click.IntRange(1))
            @pass_ctx
            def _cmd(ctx: Any, batch_id: int) -> None:
                try:
                    res = _request(ctx.env, "POST", f"/api/v1/admin/mission_control_bulk_batches/{batch_id}/{ep}", _operator_token(), {})
                    emit(ctx, res)
                except AgentError as exc:
                    raise click.ClickException(str(exc)) from None
        _make_post(action, endpoint)

