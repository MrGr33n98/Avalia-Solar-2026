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

    @mission.command("open")
    @pass_ctx
    def open_mission(ctx: Any) -> None:
        """Navega entre telas; execução local exige confirmação e MFA [R2]."""
        if ctx.as_json or not interactive():
            emit(ctx, "mission.open", snapshot(root, ctx.env), render_board)
            return
        console = get_console()
        view = 0
        names = ("Filas", "Comandos", "Tarefas", "Aprovações", "Propostas", "Planos", "Execuções")
        plan_data = None
        receipt_data = None
        from cli_anything.avalia.ui.mission_execution import execution_request, interactive_apply
        from cli_anything.avalia.ui.mission_plans import request_plan, render_plan
        proposal_data = None
        from cli_anything.avalia.ui.mission_agents import AgentError, proposal_queue, render_proposal_queue
        task_data = None
        approval_data = None
        from cli_anything.avalia.ui.mission_approvals import ApprovalReadError, list_approvals, render_approvals
        data = snapshot(root, ctx.env)
        while True:
            console.clear()
            console.print(Text(" | ".join(("> " if i == view else "") + name
                                         for i, name in enumerate(names)), style="as.accent"))
            if view == 0:
                console.print(render_board(data, console.width))
            elif view == 1:
                console.print(render_inventory(command_inventory(root, "", 12)))
            elif view == 2:
                console.print(render_task_board(task_data, console.width) if task_data is not None
                              else Text("Tarefas não consultadas. R para carregar.", style="as.muted"))
            elif view == 3:
                console.print(render_approvals(approval_data, console.width) if approval_data is not None
                              else Text("Aprovações não consultadas. R para carregar.", style="as.muted"))
            elif view == 4:
                console.print(render_proposal_queue(proposal_data) if proposal_data is not None
                              else Text("Propostas não consultadas. R para carregar.", style="as.muted"))
            elif view == 5:
                console.print(render_plan(plan_data) if plan_data is not None
                              else Text("Plano não consultado. R para informar ID da tarefa.", style="as.muted"))
            else:
                console.print(Text("EXECUÇÕES — somente ambiente local isolado", style="as.primary"))
                if receipt_data is not None:
                    console.print(Text(str(receipt_data)))
                else:
                    console.print(Text("R: consultar recibo | A: revisar e aplicar plano com MFA", style="as.muted"))
            console.print(Text("Setas/Tab: navegar | R: atualizar tela | Q: sair", style="as.muted"))
            key = click.getchar()
            if key.lower() == "q" or key == "\x1b":
                return
            if key in ("\t", "\x1b[C"):
                view = (view + 1) % len(names)
            elif key == "\x1b[D":
                view = (view - 1) % len(names)
            elif key.lower() == "a" and view == 6:
                try:
                    if ctx.env != "local":
                        raise AgentError("Execução não disponível neste ambiente.")
                    task_id = click.prompt("ID da tarefa", type=click.IntRange(1))
                    digest = click.prompt("Digest do plano revisado")
                    reason = click.prompt("Justificativa")
                    receipt_data = interactive_apply(ctx.env, task_id, digest, reason)
                except (click.ClickException, click.Abort, AgentError) as exc:
                    receipt_data = None
                    console.print(Text(str(exc), style="as.error"))
                    click.getchar()
            elif key.lower() == "r":
                try:
                    if view == 0:
                        data = read_snapshot(ctx, True)
                    elif view == 2:
                        task_data = list_tasks(ctx.env)
                    elif view == 3:
                        approval_data = list_approvals(ctx.env, "pending", 1, 20)
                    elif view == 4:
                        proposal_data = proposal_queue(ctx.env)
                    elif view == 5:
                        task_id = click.prompt("ID da tarefa", type=click.IntRange(1))
                        plan_data = request_plan(ctx.env, task_id)
                    elif view == 6:
                        task_id = click.prompt("ID da tarefa", type=click.IntRange(1))
                        receipt_data = execution_request(ctx.env, task_id)
                except (click.ClickException, TaskReadError, ApprovalReadError, AgentError) as exc:
                    if view == 2:
                        task_data = None
                    elif view == 3:
                        approval_data = None
                    elif view == 4:
                        proposal_data = None
                    elif view == 5:
                        plan_data = None
                    elif view == 6:
                        receipt_data = None
                    console.print(Text(str(exc), style="as.error"))
                    click.getchar()
