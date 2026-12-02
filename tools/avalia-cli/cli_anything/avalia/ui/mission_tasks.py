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
from rich.text import Text

from cli_anything.avalia.ui.mission_approvals import MAX_BODY, NoRedirect, ORIGINS
from cli_anything.avalia.ui.theme import panel_box

DEPARTMENTS = ("companies", "products", "categories", "reviews", "crm", "content",
               "seo", "media", "analytics", "localization", "infrastructure",
               "security", "billing", "other")
PRIORITIES = ("p0", "p1", "p2", "p3")
FIELDS = ("id", "request_id", "title", "department", "priority", "status", "created_at")
PATH = "/api/v1/admin/mission_control_tasks"


class TaskReadError(Exception):
    pass


def _request(env: str, method: str, query: dict | None = None, payload: dict | None = None) -> dict:
    if env not in ORIGINS or method not in ("GET", "POST"):
        raise TaskReadError("Ambiente ou operação inválidos.")
    token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
    if not token or any(c.isspace() for c in token):
        raise TaskReadError("Credencial de operador ausente ou inválida.")
    url = ORIGINS[env] + PATH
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
        with opener.open(request, timeout=8) as response:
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
    if not isinstance(row, dict) or row.get("status") != "backlog":
        raise TaskReadError("Contrato de tarefa incompatível.")
    return {key: row[key] for key in FIELDS if key in row and type(row[key]) in (str, int)}


def list_tasks(env: str, page: int = 1, per_page: int = 20) -> dict:
    if not 1 <= page <= 10000 or not 1 <= per_page <= 100:
        raise TaskReadError("Paginação inválida.")
    body = _request(env, "GET", query={"page": page, "per_page": per_page})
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
        table.add_row(*(Text(str(row.get(key, "-"))) for key in keys))
    return Group(Text("MISSION CONTROL / BACKLOG PERSISTENTE", style="as.primary"),
                 Text("Ambiente: " + data["environment"], style="as.warning"), table,
                 Text("Apenas registro de tarefas; despacho e mutações de negócio desabilitados.", style="as.muted"))
