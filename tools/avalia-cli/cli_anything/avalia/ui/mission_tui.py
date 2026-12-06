"""Enterprise TUI A+++ Command Center (IBM Carbon / Swiss Design)."""
from __future__ import annotations

import os
import re
import stat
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

_ENV_TOKEN_LINE = re.compile(r'^\s*(?:export\s+)?AVALIA_MISSION_OPERATOR_TOKEN=["\']?([^"\'\s]+)["\']?\s*$')


def load_local_operator_token() -> str:
    """Return operator token from env, falling back to private 0600 ~/.config/avalia-cli/mission.env."""
    token = os.environ.get("AVALIA_MISSION_OPERATOR_TOKEN", "").strip()
    if token and not TOKEN_PATTERN.fullmatch(token):
        return token

    if os.environ.get("PYTEST_CURRENT_TEST"):
        return ""

    cfg_path = os.path.expanduser("~/.config/avalia-cli/mission.env")
    try:
        st = os.stat(cfg_path)
        if not stat.S_ISREG(st.st_mode):
            return ""
        if hasattr(os, "getuid") and st.st_uid != os.getuid():
            return ""
        if st.st_mode & 0o077:
            return ""
        with open(cfg_path, "r", encoding="utf-8") as handle:
            for line in handle:
                m = _ENV_TOKEN_LINE.match(line)
                if m:
                    candidate = m.group(1).strip()
                    if candidate and not TOKEN_PATTERN.fullmatch(candidate):
                        os.environ["AVALIA_MISSION_OPERATOR_TOKEN"] = candidate
                        return candidate
    except OSError:
        return ""
    return ""


def _op_token() -> str:
    return load_local_operator_token()


def fetch_module_data(env: str, module_key: str, search_query: str = "") -> dict[str, Any]:
    token = _op_token()
    if not token:
        return {
            "offline": True,
            "reason": "AVALIA_MISSION_OPERATOR_TOKEN ausente. Execute: source ~/.config/avalia-cli/mission.env",
        }
    q_suffix = ""
    if search_query:
        import urllib.parse
        q_suffix = "&q=" + urllib.parse.quote(search_query)

    endpoints = {
        "overview": "/api/v1/admin/mission_control_observability/health",
        "kanban": "/api/v1/admin/mission_control_tasks?per_page=20",
        "agents": "/api/v1/admin/mission_control_agents",
        "approvals": "/api/v1/admin/mission_control_proposal_reviews",
        "executions": "/api/v1/admin/mission_control_recovery/executions",
        "companies": f"/api/v1/admin/mission_control_resources/companies?per_page=15{q_suffix}",
        "products": f"/api/v1/admin/mission_control_resources/products?per_page=15{q_suffix}",
        "categories": f"/api/v1/admin/mission_control_resources/categories?per_page=15{q_suffix}",
        "reviews": f"/api/v1/admin/mission_control_resources/reviews?per_page=15{q_suffix}",
        "crm": f"/api/v1/admin/mission_control_resources/chat_leads?per_page=15{q_suffix}",
        "media": "/api/v1/admin/mission_control_media",
        "seo": f"/api/v1/admin/mission_control_resources/seo_landing_pages?per_page=15{q_suffix}",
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


def _format_rows_table(rows: list[Any], module_key: str) -> Table:
    tbl = Table(box=panel_box(), expand=True)
    if not rows or not isinstance(rows[0], dict):
        tbl.add_column("Item", overflow="fold")
        for item in rows[:12]:
            tbl.add_row(Text(_safe(item)[:180]))
        return tbl

    preferred_cols: dict[str, tuple[str, ...]] = {
        "kanban": ("id", "title", "department", "priority", "status"),
        "agents": ("id", "slug", "executor", "department", "status"),
        "approvals": ("task_id", "agent_name", "executor", "status", "submitted_at"),
        "executions": ("id", "risk_tier", "reversibility", "status", "created_at"),
        "companies": ("id", "name", "city", "state", "status"),
        "products": ("id", "name", "sku", "price", "status"),
        "categories": ("id", "name", "seo_url", "status"),
        "reviews": ("id", "rating", "status", "verification_status"),
        "crm": ("id", "sales_status", "city", "state", "vertical"),
        "media": ("id", "filename", "content_type", "status"),
        "seo": ("id", "slug", "city_name", "state_abbr"),
        "workflows": ("id", "name", "trigger_type", "enabled"),
        "scheduler": ("id", "name", "cron_expression", "enabled"),
        "recovery": ("id", "source_type", "status", "retry_count"),
        "audit": ("id", "action", "risk_tier", "created_at"),
        "settings": ("operation", "department", "risk_tier", "reversibility", "description"),
    }
    sample = rows[0]
    cols = [c for c in preferred_cols.get(module_key, ()) if c in sample]
    if not cols:
        cols = list(sample.keys())[:5]
    for col in cols:
        tbl.add_column(col.upper(), overflow="fold")
    for item in rows[:15]:
        if isinstance(item, dict):
            tbl.add_row(*(Text(_safe(item.get(c, "—"))[:80]) for c in cols))
    return tbl


def _format_kv_table(payload: dict[str, Any]) -> Table:
    tbl = Table(box=panel_box(), expand=True)
    tbl.add_column("Campo", style="as.accent", no_wrap=True)
    tbl.add_column("Valor", overflow="fold")
    for k, v in payload.items():
        if k == "execution_enabled":
            continue
        if isinstance(v, dict):
            summary = " | ".join(f"{sk}={_safe(sv)}" for sk, sv in list(v.items())[:8])
            tbl.add_row(Text(str(k)), Text(summary[:200]))
        elif isinstance(v, list):
            tbl.add_row(Text(str(k)), Text(", ".join(_safe(x) for x in v[:8]) or "—"))
        else:
            tbl.add_row(Text(str(k)), Text(_safe(v)[:200]))
    return tbl


def render_module_detail(
    env: str,
    width: int,
    active_idx: int,
    health: dict[str, Any] | None = None,
    module_payload: dict[str, Any] | None = None,
    search_query: str = "",
    status_message: str = "",
) -> Group:
    active_num, active_lbl, active_key = MODULES[active_idx]
    header = Panel(
        Text(
            f"AVALIA SOLAR  |  {active_num} {active_lbl.upper()}   ENV: {env.upper()}   (←/B Voltar ao Menu)",
            style="as.primary",
        ),
        box=panel_box(),
    )

    body_parts: list[Any] = []
    if status_message:
        body_parts.append(Text(_safe(status_message), style="as.success"))
    if search_query:
        body_parts.append(Text(f"Filtro ativo: {_safe(search_query)}", style="as.warning"))

    if module_payload is None:
        body_parts.append(Text("Pressione R para carregar dados reais do backend.", style="as.muted"))
    elif module_payload.get("offline"):
        body_parts.append(Text(_safe(module_payload.get("reason", "Offline")), style="as.warning"))
    elif module_payload.get("error"):
        body_parts.append(Text(f"Erro ao consultar backend: {_safe(module_payload['error'])}", style="as.error"))
    else:
        rows = module_payload.get("data")
        if rows is None:
            rows = module_payload.get("items")
        if rows is None:
            rows = module_payload.get("adapters")
        if isinstance(rows, list):
            if rows:
                body_parts.append(_format_rows_table(rows, active_key))
                body_parts.append(Text(f"Exibindo {min(len(rows), 15)} de {len(rows)} registro(s).", style="as.muted"))
            else:
                body_parts.append(Text("Nenhum registro encontrado neste módulo.", style="as.muted"))
        elif isinstance(module_payload, dict):
            body_parts.append(_format_kv_table(module_payload))
        else:
            body_parts.append(Text(_safe(module_payload)[:600]))

    extra_hints = {
        "kanban": "N Nova Tarefa  |  ",
        "agents": "S Seed Agentes  |  ",
        "crm": "E Enviar E-mail (@avaliasolar.com.br)  |  ",
        "executions": "A Aplicar Plano (MFA)  |  ",
    }.get(active_key, "")

    footer = Text(
        f"{extra_hints}R Atualizar  |  / Filtrar  |  ↑↓/Tab Trocar Módulo  |  B/Backspace Menu  |  Q Sair",
        style="as.muted",
    )
    return Group(header, Panel(Group(*body_parts), box=panel_box()), footer)


def render_command_center(
    env: str,
    width: int,
    active_idx: int = 0,
    health: dict[str, Any] | None = None,
    module_payload: dict[str, Any] | None = None,
    search_query: str = "",
    status_message: str = "",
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

    menu_table = Table(box=panel_box(), expand=True, title="OPERATIONS (01–20)  ·  Enter p/ Abrir")
    if width >= 68:
        menu_table.add_column("Core (01–10)", ratio=1)
        menu_table.add_column("Operations (11–20)", ratio=1)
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
    detail_lines: list[Any] = [Text(f"SELECIONADO: {active_num} {active_lbl.upper()}", style="as.primary")]
    if status_message:
        detail_lines.append(Text(_safe(status_message), style="as.success"))
    if search_query:
        detail_lines.append(Text(f"Filtro ativo: {_safe(search_query)}", style="as.warning"))
    if module_payload is None:
        detail_lines.append(Text("Pressione ENTER para abrir este módulo ou R para atualizar.", style="as.muted"))
    elif module_payload.get("offline"):
        detail_lines.append(Text(_safe(module_payload.get("reason", "Offline")), style="as.warning"))
    elif module_payload.get("error"):
        detail_lines.append(Text(f"Erro: {_safe(module_payload['error'])}", style="as.error"))
    else:
        rows = module_payload.get("data")
        if rows is None:
            rows = module_payload.get("items")
        if rows is None:
            rows = module_payload.get("adapters")
        if isinstance(rows, list):
            if rows:
                detail_lines.append(_format_rows_table(rows[:5], active_key))
            else:
                detail_lines.append(Text("Sem registros neste módulo. Pressione ENTER para abrir.", style="as.muted"))
        elif isinstance(module_payload, dict):
            detail_lines.append(_format_kv_table(module_payload))
        else:
            detail_lines.append(Text(_safe(module_payload)[:400]))

    comps = (health or {}).get("components", {})

    def _dot(key: str) -> str:
        val = comps.get(key)
        return "●" if val is True else ("○" if val is False else "?")

    footer = Text(
        f"API {_dot('api')}  DB {_dot('database')}  REDIS {_dot('redis')}  WORKERS {_dot('workers')}  |  "
        "↑↓/Tab: Mover  Enter: Abrir  : Ir p/ Módulo  / Buscar  R Atualizar  ? Ajuda  Q Sair",
        style="as.muted",
    )
    return Group(header, kpi_table, menu_table, Panel(Group(*detail_lines), box=panel_box()), footer)


def render_help_overlay() -> Panel:
    lines = (
        "ATALHOS ENTERPRISE TUI:",
        "  Enter / Espaço                  : Abrir módulo selecionado com dados ao vivo",
        "  ↑ / ↓ / j / k / Tab             : Navegar entre os 20 módulos",
        "  ← / →                           : Alternar coluna esquerda/direita",
        "  B / Backspace                   : Voltar do detalhe do módulo para o menu",
        "  :                               : Ir direto p/ módulo (digite 01..20 ou nome)",
        "  /                               : Filtrar/buscar registros ao vivo",
        "  R                               : Atualizar saúde e dados do módulo",
        "  N (em Kanban)                   : Criar nova tarefa persistente",
        "  E (em CRM)                      : Preparar/propor envio de e-mail oficial",
        "  S (em Agents)                   : Inicializar agentes padrão (--seed)",
        "  A (em Executions)               : Aplicar plano aprovado com MFA (local)",
        "  ?                               : Exibir/fechar esta ajuda",
        "  Q                               : Sair do Mission Control",
    )
    return Panel(Text("\n".join(lines)), title="AJUDA / COMMAND PALETTE", box=panel_box())
