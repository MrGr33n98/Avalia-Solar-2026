"""Enterprise TUI A+++ Command Center (IBM Carbon / Swiss Design)."""
from __future__ import annotations

import os
from typing import Any

from rich.console import Group
from rich.panel import Panel
from rich.table import Table
from rich.text import Text

from cli_anything.avalia import __version__
from cli_anything.avalia.ui.mission_agents import AgentError, TOKEN_PATTERN, _request, _safe
from cli_anything.avalia.ui.theme import panel_box

MODULES = (
    ("01", "Overview", "overview"),
    ("02", "Kanban", "kanban"),
    ("03", "Agents", "agents"),
    ("04", "Approvals", "approvals"),
    ("05", "Executions", "executions"),
    ("06", "Companies", "companies"),
    ("07", "Products", "products"),
    ("08", "Categories", "categories"),
    ("09", "Reviews", "reviews"),
    ("10", "CRM", "crm"),
    ("11", "Media", "media"),
    ("12", "SEO", "seo"),
    ("13", "Buyer Intent", "buyer_intent"),
    ("14", "Workflows", "workflows"),
    ("15", "Scheduler", "scheduler"),
    ("16", "Recovery", "recovery"),
    ("17", "Audit", "audit"),
    ("18", "Observability", "observability"),
    ("19", "Security", "security"),
    ("20", "Settings", "settings"),
)


def _op_token() -> str:
    token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
    if not token or TOKEN_PATTERN.fullmatch(token):
        return ""
    return token


def fetch_module_data(env: str, module_key: str) -> dict[str, Any]:
    token = _op_token()
    if not token:
        return {"offline": True, "reason": "AVALIA_MISSION_OPERATOR_TOKEN ausente."}
    endpoints = {
        "overview": "/api/v1/admin/mission_control_observability/health",
        "kanban": "/api/v1/admin/mission_control_tasks?per_page=20",
        "agents": "/api/v1/admin/mission_control_agents",
        "approvals": "/api/v1/admin/mission_control_proposal_reviews",
        "executions": "/api/v1/admin/mission_control_recovery/executions",
        "companies": "/api/v1/admin/mission_control_resources/companies?per_page=15",
        "products": "/api/v1/admin/mission_control_resources/products?per_page=15",
        "categories": "/api/v1/admin/mission_control_resources/categories?per_page=15",
        "reviews": "/api/v1/admin/mission_control_resources/reviews?per_page=15",
        "crm": "/api/v1/admin/mission_control_resources/chat_leads?per_page=15",
        "media": "/api/v1/admin/mission_control_media",
        "seo": "/api/v1/admin/mission_control_resources/seo_landing_pages?per_page=15",
        "buyer_intent": "/api/v1/admin/mission_control_hubs/buyer_intent",
        "workflows": "/api/v1/admin/mission_control_workflows",
        "scheduler": "/api/v1/admin/mission_control_cron_jobs",
        "recovery": "/api/v1/admin/mission_control_recovery/dead_letters",
        "audit": "/api/v1/admin/mission_control_observability/audit",
        "observability": "/api/v1/admin/mission_control_observability/metrics",
        "security": "/api/v1/admin/mission_control_diagnostics/readiness",
        "settings": "/api/v1/admin/mission_control_adapters",
    }
    path = endpoints.get(module_key, "/api/v1/admin/mission_control_observability/health")
    return _request(env, "GET", path, token)


def render_command_center(
    env: str,
    width: int,
    active_idx: int = 0,
    health: dict[str, Any] | None = None,
    module_payload: dict[str, Any] | None = None,
    search_query: str = "",
) -> Group:
    env_label = env.upper()
    counts = (health or {}).get("counts", {})
    tasks_val = str(counts.get("tasks_open", "—"))
    agents_val = str(counts.get("agents_active", "—"))
    approvals_val = str(counts.get("dead_letters_pending", "—"))
    execs_val = str(counts.get("executions_total", "—"))

    header = Panel(
        Text(f"AVALIA SOLAR  |  MISSION CONTROL v{__version__}   ENV: {env_label}   ROLE: ADMIN", style="as.primary"),
        box=panel_box(),
    )

    kpi_table = Table(box=panel_box(), expand=True)
    for col in ("TASKS OPEN", "AGENTS ACTIVE", "DLQ PENDING", "EXECUTIONS"):
        kpi_table.add_column(col, justify="center")
    kpi_table.add_row(tasks_val, agents_val, approvals_val, execs_val)

    menu_table = Table(box=panel_box(), expand=True, title="OPERATIONS (01–20)")
    if width >= 90:
        menu_table.add_column("Left", ratio=1)
        menu_table.add_column("Right", ratio=1)
        for i in range(10):
            left_num, left_lbl, _ = MODULES[i]
            right_num, right_lbl, _ = MODULES[i + 10]
            l_style = "as.accent" if i == active_idx else "as.text"
            r_style = "as.accent" if (i + 10) == active_idx else "as.text"
            l_mark = "▶ " if i == active_idx else "  "
            r_mark = "▶ " if (i + 10) == active_idx else "  "
            menu_table.add_row(
                Text(f"{l_mark}{left_num} {left_lbl}", style=l_style),
                Text(f"{r_mark}{right_num} {right_lbl}", style=r_style),
            )
    else:
        menu_table.add_column("Módulo")
        for idx, (num, lbl, _) in enumerate(MODULES):
            mark = "▶ " if idx == active_idx else "  "
            menu_table.add_row(Text(f"{mark}{num} {lbl}", style="as.accent" if idx == active_idx else "as.text"))

    active_num, active_lbl, active_key = MODULES[active_idx]
    detail_lines: list[Any] = [Text(f"MÓDULO ATIVO: {active_num} {active_lbl.upper()}", style="as.primary")]
    if search_query:
        detail_lines.append(Text(f"Filtro ativo: {_safe(search_query)}", style="as.warning"))
    if module_payload is None:
        detail_lines.append(Text("Pressione R para consultar dados reais do backend (sem invenção offline).", style="as.muted"))
    else:
        rows = module_payload.get("data") or module_payload.get("items") or module_payload.get("adapters")
        if isinstance(rows, list):
            preview_tbl = Table(box=panel_box(), expand=True)
            preview_tbl.add_column("Resumo (primeiros 10 registros)", overflow="fold")
            for item in rows[:10]:
                preview_tbl.add_row(Text(_safe(item)[:180]))
            detail_lines.append(preview_tbl if rows else Text("Sem registros neste módulo.", style="as.muted"))
        else:
            detail_lines.append(Text(_safe(module_payload)[:600]))

    comps = (health or {}).get("components", {})
    def _dot(key: str) -> str:
        val = comps.get(key)
        return "●" if val is True else ("○" if val is False else "?")

    footer = Text(
        f"API {_dot('api')}  DATABASE {_dot('database')}  REDIS {_dot('redis')}  WORKERS {_dot('workers')}   |   "
        "Tab/Setas: Navegar  : Ir p/ Módulo  / Buscar  ? Ajuda  R Atualizar  Q Sair",
        style="as.muted",
    )
    return Group(header, kpi_table, menu_table, Panel(Group(*detail_lines), box=panel_box()), footer)


def render_help_overlay() -> Panel:
    lines = (
        "ATALHOS ENTERPRISE TUI:",
        "  Tab / Seta Direita / Seta Baixo : Próximo módulo",
        "  Seta Esquerda / Seta Cima       : Módulo anterior",
        "  :                               : Command Palette (digite 01..20 ou nome)",
        "  /                               : Busca global em recursos",
        "  R                               : Atualizar dados reais do módulo",
        "  A                               : Aplicar plano com MFA (aba Executions, local)",
        "  ?                               : Exibir/fechar ajuda",
        "  Q / Esc                         : Sair do Mission Control",
    )
    return Panel(Text("\n".join(lines)), title="AJUDA / COMMAND PALETTE", box=panel_box())

