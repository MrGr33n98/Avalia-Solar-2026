"""Cliente de backlog administrativo. Não despacha agentes nem executa comandos."""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request
import uuid

from rich.console import Group
from rich.table import Table
from rich.panel import Panel
from rich.text import Text

from cli_anything.avalia.ui.mission_approvals import MAX_BODY, NoRedirect, ORIGINS
from cli_anything.avalia.ui.theme import panel_box

DEPARTMENTS = ("companies", "products", "categories", "reviews", "crm", "content",
               "seo", "media", "analytics", "localization", "infrastructure",
               "security", "billing", "other")
PRIORITIES = ("p0", "p1", "p2", "p3")
STATUSES = (
    "backlog", "planning", "ready", "assigned", "in_progress", "proposal_ready",
    "under_review", "approval_required", "approved", "queued", "executing",
    "done", "failed", "blocked", "cancelled", "compensation_required", "compensated",
)
FIELDS = ("id", "request_id", "title", "department", "priority", "status", "lock_version", "parent_task_id", "sla_breached", "created_at")
PATH = "/api/v1/admin/mission_control_tasks"


class TaskReadError(Exception):
    pass


def _request(env: str, method: str, query: dict | None = None, payload: dict | None = None, task_id: int | None = None, transition: bool = False) -> dict:
    if env not in ORIGINS or method not in ("GET", "POST"):
        raise TaskReadError("Ambiente ou operação inválidos.")
    token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
    if not token or any(c.isspace() for c in token):
        raise TaskReadError("Credencial de operador ausente ou inválida.")
    url = ORIGINS[env] + PATH
    if task_id is not None:
        if type(task_id) is not int or task_id <= 0:
            raise TaskReadError("ID de tarefa inválido.")
        url += f"/{task_id}"
    if transition:
        if task_id is None or method != "POST":
            raise TaskReadError("Operação inválida.")
        url += "/transition"
    if query:
        url += "?" + urllib.parse.urlencode(query)
    headers = {"Authorization": "Bearer " + token, "Accept": "application/json"}
    data = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(url, data=data, headers=headers, method=method)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    try:
        with opener.open(request, timeout=20) as response:
            raw = response.read(MAX_BODY + 1)
        if len(raw) > MAX_BODY:
            raise ValueError("invalid size")
        body = json.loads(raw)
        if not isinstance(body, dict) or body.get("execution_enabled") is not False:
            raise ValueError("unexpected contract")
    except (OSError, ValueError, TypeError, urllib.error.URLError):
        raise TaskReadError("Backlog indisponível ou solicitação recusada; verifique flag, ambiente e autorização.") from None
    return body


def _summary(row: dict) -> dict:
    if not isinstance(row, dict) or row.get("status") not in STATUSES:
        raise TaskReadError("Contrato de tarefa incompatível.")
    return {key: row[key] for key in FIELDS if key in row and type(row[key]) in (str, int, bool, type(None))}


def list_tasks(env: str, page: int = 1, per_page: int = 20, status: str | None = None, department: str | None = None) -> dict:
    if not 1 <= page <= 10000 or not 1 <= per_page <= 100:
        raise TaskReadError("Paginação inválida.")
    query = {"page": page, "per_page": per_page}
    if status is not None:
        if status not in STATUSES:
            raise TaskReadError("Estado inválido.")
        query["status"] = status
    if department is not None:
        if department not in DEPARTMENTS:
            raise TaskReadError("Departamento inválido.")
        query["department"] = department
    body = _request(env, "GET", query=query)
    rows, meta = body.get("data"), body.get("meta")
    if not isinstance(rows, list) or len(rows) > per_page or not isinstance(meta, dict):
        raise TaskReadError("Contrato de listagem inválido.")
    return {"environment": env, "items": [_summary(row) for row in rows],
            "pagination": {k: meta[k] for k in ("page", "per_page", "total") if type(meta.get(k)) is int},
            "execution_enabled": False}


def create_task(env: str, request_id: str, title: str, department: str, priority: str) -> dict:
    try:
        request_id = str(uuid.UUID(request_id))
    except (ValueError, TypeError, AttributeError):
        raise TaskReadError("request-id deve ser UUID.") from None
    if not title.strip() or len(title) > 160 or department not in DEPARTMENTS or priority not in PRIORITIES:
        raise TaskReadError("Título, departamento ou prioridade inválidos.")
    body = _request(env, "POST", payload={"task": {"request_id": request_id, "title": title,
                                                   "department": department, "priority": priority}})
    return {"environment": env, "items": [_summary(body.get("data"))], "execution_enabled": False}


def render_tasks(data: dict, width: int) -> Group:
    table = Table(box=panel_box(), expand=True)
    table.add_column("ID")
    table.add_column("Tarefa", overflow="fold")
    table.add_column("Área", overflow="fold")
    table.add_column("P")
    if width >= 90:
        table.add_column("Estado")
    for row in data["items"]:
        keys = ["id", "title", "department", "priority"]
        if width >= 90:
            keys.append("status")
        table.add_row(*(Text(_safe(row.get(key, "-"))) for key in keys))
    return Group(Text("MISSION CONTROL / TAREFAS PERSISTENTES", style="as.primary"),
                 Text("Ambiente: " + data["environment"], style="as.warning"), table,
                 Text("Planejamento humano; despacho e mutações de negócio desabilitados.", style="as.muted"))


def show_task(env: str, task_id: int) -> dict:
    body = _request(env, "GET", task_id=task_id)
    events = body.get("events")
    if not isinstance(events, list) or len(events) > 100 or any(not isinstance(e, dict) for e in events):
        raise TaskReadError("Histórico inválido.")
    fields = ("task_version", "from_status", "to_status", "actor_id", "reason", "created_at")
    return {"environment": env, "items": [_summary(body.get("data"))],
            "events": [{k: e[k] for k in fields if k in e and type(e[k]) in (str, int)} for e in events],
            "execution_enabled": False}


def transition_task(env: str, task_id: int, target: str, version: int, reason: str) -> dict:
    if target not in STATUSES or type(version) is not int or version < 0 or not reason.strip() or len(reason) > 500:
        raise TaskReadError("Transição, versão ou motivo inválidos.")
    body = _request(env, "POST", task_id=task_id, transition=True,
                    payload={"transition": {"target": target, "expected_version": version, "reason": reason}})
    return {"environment": env, "items": [_summary(body.get("data"))], "execution_enabled": False}


def _safe(value: object) -> str:
    # Não permitir que conteúdo cadastrado injete controles no terminal.
    return "".join(c if c.isprintable() else " " for c in str(value))


def render_task_board(data: dict, width: int) -> Group:
    panels = []
    for state, label, style in (
        ("backlog", "BACKLOG", "as.muted"),
        ("planning", "PLANEJAMENTO", "as.primary"),
        ("ready", "PRONTO P/ REVISÃO", "as.success"),
        ("blocked", "BLOQUEADO", "as.warning"),
        ("cancelled", "CANCELADO", "as.muted"),
        ("done", "CONCLUÍDO", "as.success"),
    ):
        rows = [row for row in data["items"] if row["status"] == state]
        cards = []
        for row in rows:
            text = Text(f"#{_safe(row.get('id', '-'))} | {_safe(row.get('priority', '-')).upper()}", style="as.accent")
            text.append("\n" + _safe(row.get("title", "-")), style="as.text")
            text.append("\n" + _safe(row.get("department", "-")) + " | v" + _safe(row.get("lock_version", "?")), style="as.muted")
            cards.append(text)
        panels.append(Panel(Group(*(cards or [Text("Sem itens nesta página")])), title=f"{label} ({len(rows)})",
                            border_style=style, box=panel_box()))
    if width >= 150:
        grid = Table.grid(expand=True, padding=(0, 1))
        for _ in panels:
            grid.add_column(ratio=1)
        grid.add_row(*panels)
        board = grid
    else:
        board = Group(*panels)
    meta = data.get("pagination", {})
    return Group(Text("MISSION CONTROL / KANBAN DE TAREFAS", style="as.primary"),
                 Text(f"Ambiente: {data['environment']} | Página: {meta.get('page', '?')} | Total filtrado: {meta.get('total', '?')}", style="as.muted"),
                 board, Text("Contagem por coluna nesta página. Pronto não autoriza execução.", style="as.warning"))


def render_task_detail(data: dict, width: int) -> Group:
    table = Table(box=panel_box(), expand=True)
    for label in ("Versão", "De", "Para", "Ator", "Motivo"):
        table.add_column(label, overflow="fold")
    for event in data["events"]:
        table.add_row(*(Text(_safe(event.get(k, "-"))) for k in ("task_version", "from_status", "to_status", "actor_id", "reason")))
    return Group(render_tasks(data, width), Text("HISTÓRICO | últimas 100 transições", style="as.primary"), table)
