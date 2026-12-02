"""Mission Control agent transport. Fixed endpoints, no command dispatch."""
from __future__ import annotations

import hashlib
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request

import click
from rich.console import Group
from rich.table import Table
from rich.text import Text

from cli_anything.avalia.ui.mission_approvals import MAX_BODY, NoRedirect, ORIGINS
from cli_anything.avalia.ui.theme import get_console, panel_box

EXECUTORS = ("claude-code", "antigravity", "internal")
AGENT_ACTIONS = ("brief", "claim", "heartbeat", "submit")
ASSIGNMENT_FIELDS = ("id", "task_id", "executor", "agent_name", "task_version", "status",
                     "assigned_by_id", "expires_at", "lease_until", "claimed_at",
                     "submitted_at", "revoked_at", "proposal_digest")
TOKEN_PATTERN = re.compile(r"mc_agent_[0-9a-f]{64}\Z")


class AgentError(Exception):
    pass


def _request(env: str, method: str, path: str, token: str, payload: dict | None = None) -> dict:
    if env not in ORIGINS or not token or any(c.isspace() for c in token):
        raise AgentError("Ambiente ou credencial inválidos.")
    headers = {"Authorization": "Bearer " + token, "Accept": "application/json"}
    data = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(ORIGINS[env] + path, data=data, headers=headers, method=method)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    try:
        with opener.open(req, timeout=20) as response:
            raw = response.read(MAX_BODY + 1)
        if len(raw) > MAX_BODY:
            raise ValueError("invalid size")
        body = json.loads(raw)
        if not isinstance(body, dict) or body.get("execution_enabled") is not False:
            raise ValueError("unexpected contract")
    except (OSError, ValueError, TypeError, urllib.error.URLError):
        raise AgentError("Solicitação recusada ou indisponível; verifique autorização, flag e versão.") from None
    return body


def _summary(body: dict) -> dict:
    row = body.get("data")
    if not isinstance(row, dict) or row.get("status") not in ("assigned", "claimed", "submitted", "revoked"):
        raise AgentError("Contrato de atribuição inválido.")
    return {k: row[k] for k in ASSIGNMENT_FIELDS if k in row and type(row[k]) in (str, int, type(None))}


def operator_assignment(env: str, task_id: int, action: str, payload: dict | None = None) -> dict:
    if type(task_id) is not int or task_id <= 0 or action not in ("issue", "show", "revoke", "review"):
        raise AgentError("Operação inválida.")
    token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
    if TOKEN_PATTERN.fullmatch(token):
        raise AgentError("Credencial de agente não pode operar como administrador.")
    path = f"/api/v1/admin/mission_control_tasks/{task_id}/assignment"
    if action in ("revoke", "review"):
        path += "/" + action
    body = _request(env, "GET" if action == "show" else "POST", path, token, payload)
    result = {"data": _summary(body), "execution_enabled": False}
    if action == "issue":
        secret = body.get("agent_token")
        if not isinstance(secret, str) or not TOKEN_PATTERN.fullmatch(secret):
            raise AgentError("Credencial retornada inválida; revogue a atribuição.")
        result["agent_token"] = secret
    if action == "show" and isinstance(body.get("proposal"), str):
        result["proposal"] = body["proposal"]
    if action in ("show", "review") and isinstance(body.get("review"), dict):
        review = body["review"]
        if review.get("execution_authorized") is not False:
            raise AgentError("Contrato de revisão incompatível.")
        result["review"] = {k: review[k] for k in (
            "decision", "reviewed_by_id", "reason", "task_version",
            "proposal_digest", "reviewed_at", "execution_authorized"
        ) if k in review and type(review[k]) in (str, int, bool)}
    return result


def agent_action(env: str, action: str, proposal: str | None = None) -> dict:
    token = os.environ.get("AVALIA_MISSION_AGENT_TOKEN", "").strip()
    if not TOKEN_PATTERN.fullmatch(token) or action not in AGENT_ACTIONS:
        raise AgentError("Credencial de tarefa ou ação inválida.")
    payload = {}
    if action == "submit":
        if not isinstance(proposal, str) or not proposal.strip() or len(proposal.encode("utf-8")) > 16384:
            raise AgentError("Proposta deve conter até 16384 bytes.")
        payload["proposal"] = proposal
    body = _request(env, "GET" if action == "brief" else "POST",
                    "/api/v1/mission_control/agent/" + action, token,
                    None if action == "brief" else payload)
    task = body.get("task")
    if not isinstance(task, dict):
        raise AgentError("Contrato de tarefa inválido.")
    return {"data": _summary(body), "task": {k: task[k] for k in (
        "id", "title", "department", "priority", "status", "lock_version", "description") if k in task and type(task[k]) in (str, int)},
        "execution_enabled": False}


def _safe(value: object) -> str:
    return "".join(c if c.isprintable() or c == "\n" else ascii(c)[1:-1] for c in str(value))


def render_assignment(result: dict) -> Group:
    table = Table(box=panel_box(), expand=True)
    table.add_column("Campo")
    table.add_column("Valor", overflow="fold")
    for key, value in result["data"].items():
        table.add_row(Text(key), Text(_safe(value)))
    output = [Text("MISSION CONTROL / AGENT ASSIGNMENT", style="as.primary"), table]
    if "proposal" in result:
        output.extend([Text("PROPOSTA NÃO EXECUTÁVEL", style="as.warning"), Text(_safe(result["proposal"]))])
    if "review" in result:
        review = result["review"]
        output.extend([Text("REVISÃO HUMANA — SEM AUTORIZAÇÃO DE EXECUÇÃO", style="as.primary"),
                       Text(_safe(review.get("decision", "-")) + " | " + _safe(review.get("reason", "-")))])
    output.append(Text("Nenhuma operação de negócio autorizada.", style="as.warning"))
    return Group(*output)


def proposal_queue(env: str, page: int = 1, per_page: int = 20) -> dict:
    if not 1 <= page <= 10000 or not 1 <= per_page <= 100:
        raise AgentError("Paginação inválida.")
    token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
    if TOKEN_PATTERN.fullmatch(token):
        raise AgentError("Credencial de agente não pode consultar a fila administrativa.")
    path = "/api/v1/admin/mission_control_proposal_reviews?" + urllib.parse.urlencode(
        {"page": page, "per_page": per_page})
    body = _request(env, "GET", path, token)
    rows, meta = body.get("data"), body.get("meta")
    if not isinstance(rows, list) or len(rows) > per_page or not isinstance(meta, dict):
        raise AgentError("Contrato de fila inválido.")
    items = [_summary({"data": row}) for row in rows]
    return {"items": items, "environment": env, "pagination": {
        k: meta[k] for k in ("page", "per_page", "total") if type(meta.get(k)) is int},
        "execution_enabled": False}


def render_proposal_queue(result: dict) -> Group:
    table = Table(box=panel_box(), expand=True)
    for label in ("Tarefa", "Agente", "Executor", "Versão", "Enviado"):
        table.add_column(label, overflow="fold")
    for row in result["items"]:
        table.add_row(*(Text(_safe(row.get(k, "-"))) for k in (
            "task_id", "agent_name", "executor", "task_version", "submitted_at")))
    return Group(Text("MISSION CONTROL / PROPOSTAS PENDENTES", style="as.primary"),
                 Text(f"Ambiente: {result['environment']} | Página: {result['pagination'].get('page', '?')} | Total: {result['pagination'].get('total', '?')}", style="as.muted"),
                 table, Text("Inspecione: avalia mission agent-show ID", style="as.accent"),
                 Text("Revisão textual não autoriza execução.", style="as.warning"))


def register_agent_commands(mission, pass_ctx) -> None:
    def emit(ctx, action):
        try:
            result = action()
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None
        if ctx.as_json:
            click.echo(json.dumps(result, ensure_ascii=False))
        else:
            get_console().print(render_assignment(result))

    @mission.command("agent-assign")
    @click.argument("task_id", type=click.IntRange(1))
    @click.option("--executor", required=True, type=click.Choice(EXECUTORS))
    @click.option("--name", required=True)
    @click.option("--version", required=True, type=click.IntRange(0))
    @click.option("--credential-file", required=True, type=click.Path(dir_okay=False))
    @pass_ctx
    def assign(ctx, task_id, executor, name, version, credential_file):
        """Atribui tarefa e grava segredo uma vez em arquivo exclusivo 0600 [R2]."""
        if not name.strip() or len(name) > 80:
            raise click.ClickException("Nome inválido.")
        # Não sobrescrever arquivos existentes nem seguir symlinks. Nunca imprimir o segredo.
        try:
            fd = os.open(credential_file, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        except OSError:
            raise click.ClickException("Não foi possível criar arquivo exclusivo de credencial.") from None
        issued = False
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as output:
                result = operator_assignment(ctx.env, task_id, "issue",
                    {"assignment": {"executor": executor, "agent_name": name, "expected_version": version}})
                issued = True
                output.write(result.pop("agent_token") + "\n")
                output.flush()
                os.fsync(output.fileno())
        except (OSError, AgentError):
            try:
                os.unlink(credential_file)
            except OSError:
                pass
            raise click.ClickException("Emissão não confirmada. Consulte a atribuição e revogue se necessário.") from None
        if issued:
            emit(ctx, lambda: result)

    @mission.command("agent-show")
    @click.argument("task_id", type=click.IntRange(1))
    @pass_ctx
    def show(ctx, task_id):
        """Consulta atribuição e proposta de uma tarefa [R0]."""
        emit(ctx, lambda: operator_assignment(ctx.env, task_id, "show"))

    @mission.command("proposal-queue")
    @click.option("--page", default=1, type=click.IntRange(1, 10000))
    @click.option("--per-page", default=20, type=click.IntRange(1, 100))
    @pass_ctx
    def queue(ctx, page, per_page):
        """Lista propostas pendentes de revisão do operador [R0]."""
        try:
            result = proposal_queue(ctx.env, page, per_page)
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None
        if ctx.as_json:
            click.echo(json.dumps(result, ensure_ascii=False))
        else:
            get_console().print(render_proposal_queue(result))

    @mission.command("proposal-review")
    @click.argument("task_id", type=click.IntRange(1))
    @click.option("--decision", required=True, type=click.Choice(["accepted", "rejected"]))
    @click.option("--version", required=True, type=click.IntRange(0))
    @click.option("--digest", required=True)
    @click.option("--reason", required=True)
    @pass_ctx
    def proposal_review(ctx, task_id, decision, version, digest, reason):
        """Registra revisão de proposta textual por operador; não autoriza execução [R2]."""
        if not re.fullmatch(r"[0-9a-f]{64}", digest) or not reason.strip() or len(reason) > 500:
            raise click.ClickException("Digest ou motivo inválido.")
        # A confirmação de terminal é defesa de UX; a API impõe autorização e integridade.
        # Não aceitar --yes nem executar revisão em sessões não interativas.
        if ctx.as_json or not click.get_text_stream("stdin").isatty() or not click.get_text_stream("stdout").isatty():
            raise click.ClickException("Revisão exige terminal interativo de operador.")
        try:
            current = operator_assignment(ctx.env, task_id, "show")
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None
        proposal = current.get("proposal")
        meta = current["data"]
        if (not isinstance(proposal, str) or meta.get("status") != "submitted"
                or meta.get("task_version") != version or meta.get("proposal_digest") != digest
                or hashlib.sha256(proposal.encode("utf-8")).hexdigest() != digest
                or "review" in current):
            raise click.ClickException("Proposta mudou, não está disponível ou já foi revisada.")
        get_console().print(render_assignment(current))
        click.echo(f"Ambiente: {ctx.env} | Tarefa: {task_id} | Decisão: {decision}")
        click.echo("A revisão não autoriza aplicação de alterações.")
        if click.prompt("Digite o digest completo para confirmar", default="", show_default=False) != digest:
            raise click.ClickException("Revisão cancelada.")
        emit(ctx, lambda: operator_assignment(ctx.env, task_id, "review",
            {"review": {"decision": decision, "expected_version": version,
                        "expected_digest": digest, "reason": reason}}))

    @mission.command("agent-revoke")
    @click.argument("task_id", type=click.IntRange(1))
    @pass_ctx
    def revoke(ctx, task_id):
        """Revoga a credencial da atribuição [R2]."""
        emit(ctx, lambda: operator_assignment(ctx.env, task_id, "revoke"))

    @mission.command("agent-brief")
    @pass_ctx
    def brief(ctx):
        """Read only the assigned task description using the scoped agent token [R0]."""
        try:
            result = agent_action(ctx.env, "brief")
        except AgentError as exc:
            raise click.ClickException(str(exc)) from None
        click.echo(json.dumps(result, ensure_ascii=True))

    @mission.command("agent-claim")
    @pass_ctx
    def claim(ctx):
        """Assume somente a tarefa vinculada à credencial de agente [R2]."""
        emit(ctx, lambda: agent_action(ctx.env, "claim"))

    @mission.command("agent-heartbeat")
    @pass_ctx
    def heartbeat(ctx):
        """Renova lease dentro do prazo original da atribuição [R2]."""
        emit(ctx, lambda: agent_action(ctx.env, "heartbeat"))

    @mission.command("agent-submit")
    @click.option("--file", "proposal_file", required=True, type=click.Path(exists=True, dir_okay=False))
    @pass_ctx
    def submit(ctx, proposal_file):
        """Envia proposta textual não executável para revisão [R2]."""
        try:
            with open(proposal_file, "rb") as handle:
                proposal = handle.read(16385).decode("utf-8")
        except (OSError, UnicodeError):
            raise click.ClickException("Arquivo de proposta inválido.") from None
        emit(ctx, lambda: agent_action(ctx.env, "submit", proposal))
