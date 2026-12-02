"""Cliente de leitura do HITL existente. Nunca aprova ou executa operações."""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request

from rich.console import Group
from rich.table import Table
from rich.text import Text

from cli_anything.avalia.ui.theme import panel_box

# Origem fixa: não enviar credenciais a endpoints fornecidos por agentes.
ORIGINS = {"local": "http://127.0.0.1:3001", "prod": "https://api.avaliasolar.com.br"}
STATUSES = ("pending", "approved", "rejected", "executed", "expired")
SAFE_FIELDS = ("request_uuid", "agent_id", "tool_name", "risk_tier", "status",
               "requested_at", "expires_at", "executed_at", "payload_digest")
MAX_BODY = 2 * 1024 * 1024


class ApprovalReadError(Exception):
    pass


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def list_approvals(env: str, status: str, page: int, per_page: int) -> dict:
    if env not in ORIGINS or status not in STATUSES or page < 1 or not 1 <= per_page <= 100:
        raise ApprovalReadError("Parâmetros inválidos.")
    token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
    if not token or any(c.isspace() for c in token):
        raise ApprovalReadError("Credencial de operador ausente ou inválida.")
    url = ORIGINS[env] + "/api/v1/mcp/approvals?" + urllib.parse.urlencode(
        {"status": status, "page": page, "per_page": per_page})
    request = urllib.request.Request(url, headers={"Authorization": "Bearer " + token,
                                                  "Accept": "application/json"}, method="GET")
    # Sem proxies de ambiente nem redirects para evitar encaminhar o token.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    try:
        with opener.open(request, timeout=8) as response:
            raw = response.read(MAX_BODY + 1)
        if len(raw) > MAX_BODY:
            raise ApprovalReadError("Resposta acima do limite.")
        body = json.loads(raw)
        rows, meta = body["data"], body["meta"]
        if not isinstance(rows, list) or not isinstance(meta, dict):
            raise ValueError("invalid contract")
        if len(rows) > 100 or any(not isinstance(row, dict) for row in rows):
            raise ValueError("invalid rows")
        items = [{key: row[key] for key in SAFE_FIELDS
                  if key in row and isinstance(row[key], (str, type(None)))} for row in rows]
        pagination = {key: meta[key] for key in ("page", "per_page", "total", "total_pages")
                      if type(meta.get(key)) is int and meta[key] >= 0}
    except (OSError, ValueError, TypeError, KeyError, urllib.error.URLError):
        raise ApprovalReadError("Consulta HITL falhou; verifique autenticação e ambiente.") from None
    return {"schema_version": 1, "environment": env, "status_filter": status,
            "items": items, "pagination": pagination, "mutation_enabled": False}


def render_approvals(data: dict, width: int) -> Group:
    table = Table(box=panel_box(), expand=True)
    table.add_column("Solicitação", overflow="fold")
    table.add_column("Ferramenta", overflow="fold")
    table.add_column("Risco")
    table.add_column("Estado")
    if width >= 100:
        table.add_column("Expira", overflow="fold")
    for row in data["items"]:
        fields = ["request_uuid", "tool_name", "risk_tier", "status"]
        if width >= 100:
            fields.append("expires_at")
        table.add_row(*(Text(str(row.get(field) or "-")) for field in fields))
    return Group(Text("MISSION CONTROL / APPROVAL CENTER | SOMENTE LEITURA", style="as.primary"),
                 Text("Ambiente: " + data["environment"], style="as.warning"),
                 table, Text("Aprovação e execução pelo CLI permanecem bloqueadas.", style="as.muted"))
