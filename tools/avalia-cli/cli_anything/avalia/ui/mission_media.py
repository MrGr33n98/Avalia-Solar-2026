"""Media Engine CLI: upload seguro, quarentena, deduplicação e limpeza de órfãos."""
from __future__ import annotations

import base64
import hashlib
import json
import os
from typing import Any

import click
from rich.table import Table
from rich.text import Text

from cli_anything.avalia.ui.mission_agents import AgentError, TOKEN_PATTERN, _request, _safe
from cli_anything.avalia.ui.theme import get_console, panel_box

MAX_LOCAL_FILE_BYTES = 20 * 1024 * 1024
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".pdf"}


def _operator_token() -> str:
    token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
    if not token or TOKEN_PATTERN.fullmatch(token):
        raise AgentError("Operação exige credencial administrativa de operador.")
    return token


def validate_local_file(path: str) -> dict[str, Any]:
    real = os.path.realpath(path)
    if not os.path.isfile(real):
        raise AgentError("Arquivo não encontrado.")
    ext = os.path.splitext(real)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise AgentError(f"Extensão não permitida: {ext}")
    size = os.path.getsize(real)
    if size <= 0 or size > MAX_LOCAL_FILE_BYTES:
        raise AgentError("Tamanho de arquivo inválido ou acima de 20MB.")
    with open(real, "rb") as handle:
        data = handle.read(MAX_LOCAL_FILE_BYTES + 1)
    if len(data) > MAX_LOCAL_FILE_BYTES:
        raise AgentError("Arquivo excede o limite permitido.")
    digest = hashlib.sha256(data).hexdigest()
    return {"filename": os.path.basename(real), "ext": ext, "byte_size": len(data), "checksum_sha256": digest, "bytes": data}


def register_media_commands(root: click.Group, pass_ctx: Any) -> None:
    @root.group("media")
    def media_group() -> None:
        """Media Engine: validação, upload seguro, duplicidades e órfãos [R0/R3]."""

    def emit(ctx: Any, data: dict[str, Any]) -> None:
        if ctx.as_json:
            click.echo(json.dumps(data, ensure_ascii=False))
        else:
            console = get_console()
            table = Table(box=panel_box(), expand=True)
            table.add_column("Chave")
            table.add_column("Valor", overflow="fold")
            for k, v in data.items():
                table.add_row(Text(str(k)), Text(_safe(v)))
            console.print(table)

    @media_group.command("validate")
    @click.argument("file_path", type=click.Path(exists=True, dir_okay=False))
    @pass_ctx
    def validate_cmd(ctx: Any, file_path: str) -> None:
        """Valida localmente extensão, tamanho e SHA-256 antes do upload [R0]."""
        try:
            info = validate_local_file(file_path)
            info.pop("bytes", None)
            emit(ctx, info)
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @media_group.command("upload")
    @click.argument("file_path", type=click.Path(exists=True, dir_okay=False))
    @pass_ctx
    def upload_cmd(ctx: Any, file_path: str) -> None:
        """Envia mídia validada para staging/quarentena no servidor [R2]."""
        try:
            info = validate_local_file(file_path)
            payload = {
                "filename": info["filename"],
                "content_base64": base64.b64encode(info["bytes"]).decode("ascii"),
            }
            res = _request(ctx.env, "POST", "/api/v1/admin/mission_control_media/upload", _operator_token(), payload)
            emit(ctx, res)
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @media_group.command("inspect")
    @click.option("--status", default="", help="Filtrar por status (validated, quarantined, attached).")
    @pass_ctx
    def inspect_cmd(ctx: Any, status: str) -> None:
        """Lista mídias registradas no Media Engine [R0]."""
        try:
            q = f"?status={status}" if status else ""
            res = _request(ctx.env, "GET", f"/api/v1/admin/mission_control_media{q}", _operator_token())
            emit(ctx, res)
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @media_group.command("duplicates")
    @pass_ctx
    def duplicates_cmd(ctx: Any) -> None:
        """Detecta mídias duplicadas por checksum SHA-256 [R0]."""
        try:
            res = _request(ctx.env, "GET", "/api/v1/admin/mission_control_media/duplicates", _operator_token())
            emit(ctx, res)
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @media_group.command("orphans")
    @click.option("--cleanup", is_flag=True, help="Executa limpeza dos blobs órfãos (requer --apply).")
    @click.option("--apply", "do_apply", is_flag=True)
    @pass_ctx
    def orphans_cmd(ctx: Any, cleanup: bool, do_apply: bool) -> None:
        """Lista ou limpa uploads órfãos no Active Storage [R0/R3]."""
        try:
            if cleanup:
                res = _request(ctx.env, "POST", "/api/v1/admin/mission_control_media/cleanup",
                               _operator_token(), {"dry_run": not do_apply})
            else:
                res = _request(ctx.env, "GET", "/api/v1/admin/mission_control_media/orphans", _operator_token())
            emit(ctx, res)
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @media_group.command("attach")
    @click.argument("upload_id", type=click.IntRange(1))
    @click.option("--target-type", required=True, type=click.Choice(["Company", "Product", "Category", "Article"]))
    @click.option("--target-id", required=True, type=click.IntRange(1))
    @click.option("--attachment", required=True, type=click.Choice(["logo", "banner", "images", "icon", "home_carousel_banner", "datasheet"]))
    @click.option("--checksum", required=True)
    @pass_ctx
    def attach_cmd(ctx: Any, upload_id: int, target_type: str, target_id: int, attachment: str, checksum: str) -> None:
        """Gera proposta tipada media.attach vinculada ao SHA-256 [R3]."""
        proposal = {
            "operation": "media.attach",
            "media_upload_id": upload_id,
            "target_type": target_type,
            "target_id": target_id,
            "attachment_name": attachment,
            "checksum_sha256": checksum,
        }
        emit(ctx, {"proposal": proposal, "next_step": "Submeta via `avalia mission agent-submit` para revisão HITL e MFA."})

    @media_group.command("replace")
    @click.argument("upload_id", type=click.IntRange(1))
    @click.option("--target-type", required=True, type=click.Choice(["Company", "Product", "Category", "Article"]))
    @click.option("--target-id", required=True, type=click.IntRange(1))
    @click.option("--attachment", required=True)
    @click.option("--checksum", required=True)
    @pass_ctx
    def replace_cmd(ctx: Any, upload_id: int, target_type: str, target_id: int, attachment: str, checksum: str) -> None:
        """Gera proposta tipada media.attach para substituição segura [R3]."""
        proposal = {
            "operation": "media.attach",
            "media_upload_id": upload_id,
            "target_type": target_type,
            "target_id": target_id,
            "attachment_name": attachment,
            "checksum_sha256": checksum,
        }
        emit(ctx, {"proposal": proposal, "mode": "replace", "next_step": "Submeta via `avalia mission agent-submit`."})

    @media_group.command("jobs")
    @pass_ctx
    def jobs_cmd(ctx: Any) -> None:
        """Inspeciona fila e estados de processamento de mídia [R0]."""
        try:
            res = _request(ctx.env, "GET", "/api/v1/admin/mission_control_media", _operator_token())
            emit(ctx, {"count": len(res.get("data", [])), "items": res.get("data", [])[:20]})
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

    @media_group.command("history")
    @pass_ctx
    def history_cmd(ctx: Any) -> None:
        """Consulta trilha de auditoria do Media Engine [R0]."""
        try:
            res = _request(ctx.env, "GET", "/api/v1/admin/mission_control_observability/audit?action_name=media.stage", _operator_token())
            emit(ctx, res)
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None

