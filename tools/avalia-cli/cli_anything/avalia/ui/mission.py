"""Mission Control: inspeção operacional, sem executar comandos administrativos.

A superfície inicial não é uma fronteira de segurança para o CLI legado.
Não fornecer credenciais de SSH/DB a agentes até existir autorização no servidor.
"""
from __future__ import annotations

import json
from typing import Any

import click
from rich.console import Group
from rich.panel import Panel
from rich.table import Table
from rich.text import Text

from cli_anything.avalia import __version__
from cli_anything.avalia.ui.components import ascli_banner, ascli_footer
from cli_anything.avalia.ui.registry import build_tree, leaves, short_desc, stats
from cli_anything.avalia.ui.theme import get_console, interactive, panel_box
from cli_anything.avalia.utils.avalia_backend import build_envelope

QUEUES = (
    ("pending_claims", "Reivindicações de empresa", "company claims-list"),
    ("pending_reviews", "Avaliações pendentes", "reputation queue"),
    ("pending_changes", "Alterações cadastrais", "curation pending-changes"),
)


def snapshot(root: click.Group, env: str, briefing: dict | None = None) -> dict:
    st = stats(build_tree(root))
    queues = briefing.get("queues", {}) if briefing is not None else {}
    cards = []
    for key, title, command in QUEUES:
        count = queues.get(key)
        if type(count) is not int or count < 0:
            count = None
        cards.append({
            "id": key, "title": title, "count": count,
            "state": "unknown" if count is None else ("pending" if count else "empty"),
            "inspection_command": "avalia " + command,
        })
    return {
        "schema_version": 1,
        "environment": env,
        "source": "founder.briefing" if briefing is not None else "offline",
        "commands": st.commands,
        "unique_commands": st.unique,
        "groups": st.groups,
        "declared_risk": st.risk,
        "queues": cards,
        "agent_dispatch": "not_implemented",
        "human_approval_engine": "not_implemented",
        "task_persistence": "available_when_enabled",
        "admin_parity": "not_verified",
        "mutation_enabled": False,
    }


def render_board(data: dict, width: int) -> Group:
    """Quadro de filas reais agregadas, não tarefas individuais fictícias."""
    panels = []
    for key, label, style in (
        ("pending", "PENDENTE", "as.warning"),
        ("empty", "SEM PENDÊNCIAS", "as.success"),
        ("unknown", "NÃO CONSULTADO", "as.muted"),
    ):
        cards = [c for c in data["queues"] if c["state"] == key]
        body = []
        for c in cards:
            t = Text(c["title"], style="as.primary")
            t.append("\n" + (str(c["count"]) + " registros" if c["count"] is not None else "Sem dados"), style="as.text")
            t.append("\n" + c["inspection_command"], style="as.muted")
            body.append(t)
        panels.append(Panel(Group(*(body or [Text("Nenhuma fila neste estado")])),
                            title=label, border_style=style, box=panel_box()))
    if width >= 100:
        grid = Table.grid(expand=True, padding=(0, 1))
        for _ in panels:
            grid.add_column(ratio=1)
        grid.add_row(*panels)
        board = grid
    else:
        board = Group(*panels)
    return Group(
        ascli_banner(__version__, data["environment"], "MISSION CONTROL / KANBAN DE FILAS"),
        Text("Somente leitura | contagens de filas, não tarefas de agentes", style="as.warning"),
        Text("Fonte: " + data["source"], style="as.muted"),
        board,
        Text("Use mission board para tarefas e mission approvals para consultar HITL; despacho bloqueado.", style="as.muted"),
        ascli_footer([("avalia mission kanban --live", "consultar filas"), ("avalia mission commands", "explorar comandos"), ("avalia mission approvals", "fila HITL")]),
    )


def command_inventory(root: click.Group, query: str, limit: int) -> dict:
    items = []
    for node in leaves(build_tree(root)):
        path = " ".join(node.path)
        help_text = node.command.help or ""
        if query.casefold() not in (path + " " + help_text).casefold():
            continue
        # Metadado informativo, deliberadamente não usado como autorização.
        import re
        tiers = re.findall(r"\[R[0-3](?:/R[0-3])*\]", help_text)
        declared = sorted({tier for tag in tiers for tier in tag[1:-1].split("/")})
        items.append({"command": "avalia " + path, "description": short_desc(node.command, node.path, limit=80),
                      "declared_risk": declared, "agent_authorized": False})
    return {"schema_version": 1, "matched": len(items), "items": items[:limit],
            "authorization": "not_evaluated", "mutation_enabled": False}


def render_inventory(data: dict) -> Group:
    table = Table(box=panel_box(), expand=True)
    table.add_column("Comando", style="as.cmd", overflow="fold")
    table.add_column("Risco declarado")
    table.add_column("Descrição", overflow="fold")
    for item in data["items"]:
        table.add_row(Text(item["command"]), Text("/".join(item["declared_risk"]) or "NÃO CLASSIFICADO"),
                      Text(item["description"]))
    return Group(Text(f"{data['matched']} comandos encontrados | catálogo informativo", style="as.primary"),
                 table, Text("Nenhum comando autorizado para agentes por este catálogo.", style="as.warning"))


def register_mission(root: click.Group, pass_ctx: Any) -> None:
    @root.group("mission")
    def mission() -> None:
        """Mission Control: quadro operacional e descoberta segura [R0]."""

    def emit(ctx: Any, name: str, data: dict, renderer: Any) -> None:
        if ctx.as_json:
            click.echo(json.dumps(build_envelope(command=name, env=ctx.env, risk_tier="R0",
                                                 data=data, dry_run=False, ok=True, duration_ms=0),
                                  ensure_ascii=False, indent=2))
        else:
            console = get_console()
            console.print(renderer(data, console.width))

    def read_snapshot(ctx: Any, live: bool) -> dict:
        # Nunca aciona backend implicitamente. Usa apenas o briefing de leitura existente.
        try:
            briefing = ctx.backend.founder_briefing() if live else None
        except Exception:
            # Não revelar comandos SSH, credenciais ou mensagens internas.
            raise click.ClickException("Não foi possível consultar as filas; nenhum dado foi presumido.") from None
        return snapshot(root, ctx.env, briefing)

    @mission.command("kanban")
    @click.option("--live", is_flag=True, help="Consulta as filas reais do ambiente selecionado.")
    @pass_ctx
    def kanban(ctx: Any, live: bool) -> None:
        """Exibe Kanban de filas administrativas em modo somente leitura [R0]."""
        emit(ctx, "mission.kanban", read_snapshot(ctx, live), render_board)

    @mission.command("dashboard")
    @click.option("--live", is_flag=True, help="Consulta as filas reais do ambiente selecionado.")
    @pass_ctx
    def dashboard(ctx: Any, live: bool) -> None:
        """Exibe inventário CLI, situação das filas e limites operacionais [R0]."""
        def render(data: dict, width: int) -> Group:
            metrics = Text(f"COMANDOS {data['commands']} | ÚNICOS {data['unique_commands']} | GRUPOS {data['groups']}",
                           style="as.accent")
            return Group(metrics, render_board(data, width))
        emit(ctx, "mission.dashboard", read_snapshot(ctx, live), render)

    @mission.command("commands")
    @click.option("--query", default="", help="Pesquisar por nome ou descrição.")
    @click.option("--limit", default=25, type=click.IntRange(1, 500))
    @pass_ctx
    def commands(ctx: Any, query: str, limit: int) -> None:
        """Explora o catálogo vivo sem executar comandos encontrados [R0]."""
        emit(ctx, "mission.commands", command_inventory(root, query, limit),
             lambda data, width: render_inventory(data))

    @mission.command("approvals")
    @click.option("--status", default="pending", type=click.Choice(["pending", "approved", "rejected", "executed", "expired"]))
    @click.option("--page", default=1, type=click.IntRange(1, 10000))
    @click.option("--per-page", default=20, type=click.IntRange(1, 100))
    @pass_ctx
    def approvals(ctx: Any, status: str, page: int, per_page: int) -> None:
        """Consulta fila HITL existente via API autenticada, sem aprovar [R0]."""
        from cli_anything.avalia.ui.mission_approvals import ApprovalReadError, list_approvals, render_approvals
        try:
            data = list_approvals(ctx.env, status, page, per_page)
        except ApprovalReadError as exc:
            if ctx.as_json:
                click.echo(json.dumps(build_envelope(command="mission.approvals", env=ctx.env,
                    risk_tier="R0", data={"error": "approval_read_failed", "message": str(exc)},
                    dry_run=False, ok=False, duration_ms=0), ensure_ascii=False))
                raise click.exceptions.Exit(1)
            raise click.ClickException(str(exc)) from None
        emit(ctx, "mission.approvals", data, render_approvals)

    from cli_anything.avalia.ui.mission_tasks import (
        DEPARTMENTS, PRIORITIES, STATUSES, TaskReadError, create_task, list_tasks, render_tasks,
        show_task, transition_task, render_task_board, render_task_detail,
    )

    def run_task_action(ctx: Any, command: str, action: Any, risk: str = "R0", renderer: Any = render_tasks) -> None:
        try:
            data = action()
        except TaskReadError as exc:
            if ctx.as_json:
                click.echo(json.dumps(build_envelope(command=command, env=ctx.env,
                    risk_tier=risk, data={"error": "task_request_failed", "message": str(exc)},
                    dry_run=False, ok=False, duration_ms=0), ensure_ascii=False))
                raise click.exceptions.Exit(1)
            raise click.ClickException(str(exc)) from None
        if ctx.as_json:
            click.echo(json.dumps(build_envelope(command=command, env=ctx.env,
                risk_tier=risk, data=data, dry_run=False, ok=True, duration_ms=0), ensure_ascii=False))
        else:
            console = get_console()
            console.print(renderer(data, console.width))

    @mission.command("tasks")
    @click.option("--page", default=1, type=click.IntRange(1, 10000))
    @click.option("--per-page", default=20, type=click.IntRange(1, 100))
    @click.option("--status", type=click.Choice(STATUSES))
    @click.option("--department", type=click.Choice(DEPARTMENTS))
    @pass_ctx
    def tasks(ctx: Any, page: int, per_page: int, status: str | None, department: str | None) -> None:
        """Lista tarefas persistentes do operador, sem despacho [R0]."""
        run_task_action(ctx, "mission.tasks", lambda: list_tasks(ctx.env, page, per_page, status, department))

    @mission.command("task-create")
    @click.option("--request-id", required=True, help="UUID idempotente da solicitação.")
    @click.option("--title", required=True)
    @click.option("--department", required=True, type=click.Choice(DEPARTMENTS))
    @click.option("--priority", default="p2", type=click.Choice(PRIORITIES))
    @pass_ctx
    def task_create(ctx: Any, request_id: str, title: str, department: str, priority: str) -> None:
        """Registra intenção no backlog (não executa ação administrativa) [R2]."""
        run_task_action(ctx, "mission.task-create",
            lambda: create_task(ctx.env, request_id, title, department, priority), risk="R2")

    @mission.command("board")
    @click.option("--page", default=1, type=click.IntRange(1, 10000))
    @click.option("--per-page", default=20, type=click.IntRange(1, 100))
    @click.option("--department", type=click.Choice(DEPARTMENTS))
    @pass_ctx
    def board(ctx: Any, page: int, per_page: int, department: str | None) -> None:
        """Kanban de tarefas persistentes, sem executar operações [R0]."""
        run_task_action(ctx, "mission.board", lambda: list_tasks(ctx.env, page, per_page, department=department),
                        renderer=render_task_board)

    @mission.command("task-show")
    @click.argument("task_id", type=click.IntRange(1))
    @pass_ctx
    def task_show(ctx: Any, task_id: int) -> None:
        """Inspeciona tarefa e últimas transições registradas [R0]."""
        run_task_action(ctx, "mission.task-show", lambda: show_task(ctx.env, task_id), renderer=render_task_detail)

    @mission.command("task-move")
    @click.argument("task_id", type=click.IntRange(1))
    @click.option("--to", "target", required=True, type=click.Choice(STATUSES))
    @click.option("--version", required=True, type=click.IntRange(0))
    @click.option("--reason", required=True)
    @pass_ctx
    def task_move(ctx: Any, task_id: int, target: str, version: int, reason: str) -> None:
        """Move tarefa de planejamento com versão e motivo; não aprova nem executa [R2]."""
        run_task_action(ctx, "mission.task-move",
                        lambda: transition_task(ctx.env, task_id, target, version, reason), risk="R2")

    from cli_anything.avalia.ui.mission_agents import register_agent_commands

    register_agent_commands(mission, pass_ctx)

    from cli_anything.avalia.ui.mission_plans import register_plan_commands

    register_plan_commands(mission, pass_ctx)
    from cli_anything.avalia.ui.mission_execution import register_execution_commands
    register_execution_commands(mission, pass_ctx)

    from cli_anything.avalia.ui.mission_diagnostics import register_diagnostics_commands

    register_diagnostics_commands(mission, pass_ctx)

    from cli_anything.avalia.ui.mission_recovery import register_recovery_and_resource_commands

    register_recovery_and_resource_commands(root, mission, pass_ctx)

    @mission.command("open")
    @pass_ctx
    def open_mission(ctx: Any) -> None:
        """Command Center TUI A+++ (20 módulos, busca global, command palette, MFA local) [R0/R2]."""
        if ctx.as_json or not interactive():
            emit(ctx, "mission.open", snapshot(root, ctx.env), render_board)
            return
        console = get_console()
        import uuid
        from cli_anything.avalia.ui.crm_email_send import build_send_proposal, preview_or_propose
        from cli_anything.avalia.ui.mission_agents import AgentError, _request as mc_request
        from cli_anything.avalia.ui.mission_execution import interactive_apply
        from cli_anything.avalia.ui.mission_tui import (
            MODULES, fetch_module_data, load_local_operator_token,
            render_command_center, render_help_overlay, render_module_detail,
        )

        def _safe_fetch(module_key: str, query: str = "") -> dict[str, Any]:
            try:
                return fetch_module_data(ctx.env, module_key, search_query=query)
            except (click.ClickException, AgentError) as exc:
                return {"error": str(exc)}

        active_idx = 0
        view_mode = "menu"  # "menu" | "detail"
        search_query = ""
        status_message = ""
        show_help = False

        # Auto-load health & overview on startup so KPIs and status dots appear live immediately
        health_data: dict[str, Any] | None = _safe_fetch("overview")
        if health_data.get("offline") or health_data.get("error"):
            module_data: dict[str, Any] | None = health_data
            health_data = None
        else:
            module_data = health_data

        while True:
            console.clear()
            if show_help:
                console.print(render_help_overlay())
            elif view_mode == "detail":
                console.print(render_module_detail(
                    ctx.env, console.width, active_idx, health_data, module_data, search_query, status_message
                ))
            else:
                console.print(render_command_center(
                    ctx.env, console.width, active_idx, health_data, module_data, search_query, status_message
                ))
            status_message = ""
            key = click.getchar()

            if key.lower() == "q":
                return
            if key == "\x1b":
                if view_mode == "detail" or show_help:
                    view_mode = "menu"
                    show_help = False
                    continue
                return
            if key == "?":
                show_help = not show_help
                continue
            if show_help:
                show_help = False
                continue

            # Open selected module on Enter or Space
            if key in ("\r", "\n", " "):
                view_mode = "detail"
                module_data = _safe_fetch(MODULES[active_idx][2], search_query)
                if health_data is None:
                    h = _safe_fetch("overview")
                    if not h.get("offline") and not h.get("error"):
                        health_data = h
                continue

            # Back to menu from detail view
            if key in ("b", "B", "\x7f", "\x08") and view_mode == "detail":
                view_mode = "menu"
                continue

            # Navigation: Down / Tab / j
            if key in ("\t", "\x1b[B", "\x1bOB", "j", "J"):
                active_idx = (active_idx + 1) % len(MODULES)
                module_data = _safe_fetch(MODULES[active_idx][2], search_query) if view_mode == "detail" else None
            # Navigation: Up / Shift-Tab / k
            elif key in ("\x1b[A", "\x1bOA", "\x1b[Z", "k", "K"):
                active_idx = (active_idx - 1) % len(MODULES)
                module_data = _safe_fetch(MODULES[active_idx][2], search_query) if view_mode == "detail" else None
            # Navigation: Right / Left switches columns in 2-col menu, or steps modules in detail view
            elif key in ("\x1b[C", "\x1bOC"):
                active_idx = (active_idx + (10 if view_mode == "menu" else 1)) % len(MODULES)
                module_data = _safe_fetch(MODULES[active_idx][2], search_query) if view_mode == "detail" else None
            elif key in ("\x1b[D", "\x1bOD"):
                if view_mode == "detail":
                    view_mode = "menu"
                else:
                    active_idx = (active_idx - 10) % len(MODULES)
                    module_data = None
            elif key == ":":
                choice = click.prompt("Módulo (01-20 ou nome)", default=MODULES[active_idx][0]).strip().lower()
                for idx, (num, lbl, mkey) in enumerate(MODULES):
                    if choice in (num, str(int(num)), lbl.lower(), mkey):
                        active_idx = idx
                        view_mode = "detail"
                        module_data = _safe_fetch(mkey, search_query)
                        break
            elif key == "/":
                search_query = click.prompt("Busca global (vazio para limpar)", default=search_query).strip()
                if view_mode == "detail":
                    module_data = _safe_fetch(MODULES[active_idx][2], search_query)
            elif key.lower() == "n" and MODULES[active_idx][2] == "kanban":
                try:
                    title = click.prompt("Título da tarefa").strip()
                    dept = click.prompt("Departamento", default="companies").strip()
                    prio = click.prompt("Prioridade (p0/p1/p2/p3)", default="p2").strip()
                    created = create_task(ctx.env, str(uuid.uuid4()), title, dept, prio)
                    tid = created["items"][0]["id"]
                    status_message = f"Tarefa #{tid} criada com sucesso!"
                    health_data = _safe_fetch("overview")
                    module_data = _safe_fetch("kanban")
                except (click.ClickException, click.Abort, TaskReadError) as exc:
                    status_message = f"Erro: {exc}"
            elif key.lower() == "s" and MODULES[active_idx][2] == "agents":
                try:
                    token = load_local_operator_token()
                    mc_request(ctx.env, "POST", "/api/v1/admin/mission_control_agents/seed_defaults", token, {})
                    status_message = "Agentes padrão sincronizados!"
                    health_data = _safe_fetch("overview")
                    module_data = _safe_fetch("agents")
                except (click.ClickException, AgentError) as exc:
                    status_message = f"Erro: {exc}"
            elif key.lower() == "e" and MODULES[active_idx][2] == "crm":
                try:
                    cid = click.prompt("Company ID (tenant CRM)", type=click.IntRange(1), default=1)
                    to_email = click.prompt("Para (e-mail destinatário)").strip()
                    subject = click.prompt("Assunto").strip()
                    body_text = click.prompt("Mensagem (texto)").strip()
                    reason = click.prompt("Justificativa operacional").strip()
                    payload = build_send_proposal(
                        company_id=cid, to_email=to_email, subject=subject,
                        body_text=body_text, reason=reason,
                    )
                    res = preview_or_propose(ctx.env, payload, propose=True)
                    status_message = f"Proposta de e-mail criada na tarefa #{res['task_id']} (digest {res['proposal_digest'][:12]}...)."
                    health_data = _safe_fetch("overview")
                    module_data = res
                except Exception as exc:
                    status_message = f"Erro: {exc}"
            elif key.lower() == "a" and MODULES[active_idx][2] == "executions":
                try:
                    if ctx.env != "local":
                        raise AgentError("Execução não disponível neste ambiente.")
                    task_id = click.prompt("ID da tarefa", type=click.IntRange(1))
                    digest = click.prompt("Digest do plano revisado")
                    reason = click.prompt("Justificativa")
                    module_data = interactive_apply(ctx.env, task_id, digest, reason)
                    status_message = f"Plano aplicado na tarefa #{task_id}!"
                except (click.ClickException, click.Abort, AgentError) as exc:
                    status_message = f"Erro: {exc}"
            elif key.lower() == "r":
                h = _safe_fetch("overview")
                if not h.get("offline") and not h.get("error"):
                    health_data = h
                module_data = _safe_fetch(MODULES[active_idx][2], search_query)
                status_message = "Atualizado com dados ao vivo."
