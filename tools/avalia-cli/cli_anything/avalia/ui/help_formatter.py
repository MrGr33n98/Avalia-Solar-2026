"""Command Help Premium & Contextual Group Menus via Click subclasses (Spec 035).

Substitui o texto cru padrão do Click por painéis Rich estruturados sem exigir
`rich-click`, mantendo 100% de compatibilidade com todos os testes que checam
`--help`, subcomandos e docstrings.
"""

from __future__ import annotations

from typing import List, Optional, Tuple

import click
from rich.console import Group, RenderableType
from rich.table import Table
from rich.text import Text

from cli_anything.avalia.ui.components import (
    ascli_breadcrumb,
    ascli_footer,
    ascli_header,
)
from cli_anything.avalia.ui.menus import build_group_menu_renderable
from cli_anything.avalia.ui.registry import (
    build_tree,
    find,
    full_desc,
    risk_of,
    short_desc,
    siblings,
)
from cli_anything.avalia.ui.theme import (
    RISK_LABELS,
    glyph,
    render_to_str,
    risk_badge,
)


def _ctx_path(ctx: click.Context) -> Tuple[str, ...]:
    parts: List[str] = []
    cur: Optional[click.Context] = ctx
    while cur is not None:
        if cur.parent is not None and cur.info_name:
            parts.append(cur.info_name)
        cur = cur.parent
    parts.reverse()
    return tuple(parts)


def _root_group(ctx: click.Context) -> click.Group:
    cur = ctx
    while cur.parent is not None:
        cur = cur.parent
    return cur.command  # type: ignore[return-value]


def format_command_help_rich(cmd: click.Command, ctx: click.Context) -> str:
    """Renderiza `--help` premium padronizado para qualquer um dos 486 comandos."""
    path = _ctx_path(ctx)
    risk = risk_of(cmd)
    desc = full_desc(cmd) or cmd.name or ""
    usage = cmd.get_usage(ctx).replace("Usage: ", "")
    env = getattr(ctx.obj, "env", "local") if ctx.obj else "local"

    crumb = ("AVALIA SOLAR",) + tuple(p.upper() for p in path[:-1]) if len(path) > 1 else ("AVALIA SOLAR",)
    header = ascli_header(
        title=cmd.name or "avalia",
        subtitle=short_desc(cmd, path),
        breadcrumb=crumb,
        risk=risk,
        env=env,
    )

    parts: List[RenderableType] = [header, Text("")]
    parts.append(Text("DESCRIPTION", style="as.section"))
    parts.append(Text(f"  {desc}", style="as.text"))
    parts.append(Text(""))

    parts.append(Text("USAGE", style="as.section"))
    parts.append(Text(f"  {usage}", style="as.cmd"))
    parts.append(Text(""))

    # Arguments & Options
    args = [p for p in cmd.params if isinstance(p, click.Argument)]
    opts = [p for p in cmd.params if isinstance(p, click.Option)]

    if args:
        parts.append(Text("ARGUMENTS", style="as.section"))
        tbl = Table.grid(padding=(0, 2))
        tbl.add_column(style="as.accent", no_wrap=True, min_width=20)
        tbl.add_column(style="as.muted")
        for a in args:
            req = "obrigatório" if a.required else "opcional"
            tbl.add_row(f"  {a.human_readable_name}", f"({a.type.name}, {req})")
        parts.append(tbl)
        parts.append(Text(""))

    if opts:
        parts.append(Text("OPTIONS", style="as.section"))
        tbl = Table.grid(padding=(0, 2))
        tbl.add_column(style="as.cmd", no_wrap=True, min_width=24)
        tbl.add_column(style="as.muted")
        for o in opts:
            rec = o.get_help_record(ctx)
            if rec:
                tbl.add_row(f"  {rec[0]}", rec[1] or "")
        parts.append(tbl)
        parts.append(Text(""))

    # Security & Execution Policy
    parts.append(Text("GOVERNANCE & EXECUTION", style="as.section"))
    sec = Text("  ")
    sec.append_text(risk_badge(risk, long=True))
    if risk in ("R2", "R3"):
        sec.append(
            "\n  Modo padrão: --dry-run (preview seguro). Para persistir: --apply --reason \"<motivo >=10 chars>\".",
            style="as.warning",
        )
    else:
        sec.append(f"\n  Execução idempotente ({RISK_LABELS.get(risk, 'Read-only')}). Use --json para saída estruturada.", style="as.muted")
    parts.append(sec)
    parts.append(Text(""))

    # Related commands
    if path:
        root_tree = build_tree(_root_group(ctx))
        node = find(root_tree, path)
        if node:
            rels = siblings(root_tree, node, limit=4)
            if rels:
                parts.append(Text("RELATED COMMANDS", style="as.section"))
                for rel in rels:
                    line = Text(f"  {glyph('arrow')} ", style="as.subtle")
                    line.append(rel.display, style="as.cmd")
                    line.append(f"  {short_desc(rel.command, rel.path, limit=48)}", style="as.muted")
                    parts.append(line)
                parts.append(Text(""))

    parts.append(ascli_breadcrumb(("avalia",) + path))
    return render_to_str(Group(*parts))


def format_group_help_rich(grp: click.Group, ctx: click.Context) -> str:
    """Renderiza `--help` premium para qualquer grupo (raiz ou subgrupo)."""
    path = _ctx_path(ctx)
    env = getattr(ctx.obj, "env", "local") if ctx.obj else "local"
    root = _root_group(ctx)

    if path:
        menu = build_group_menu_renderable(root, path=path, env=env)
        if menu is not None:
            # Inclui docstring completo no topo se houver texto extra esperado por scripts/testes
            full = full_desc(grp)
            extra = Text(f"\n  {full}", style="as.muted") if full else Text("")
            opts = [p.get_help_record(ctx) for p in grp.params if isinstance(p, click.Option)]
            opt_block: List[RenderableType] = []
            if any(opts):
                opt_block.append(Text("\nOPTIONS", style="as.section"))
                tbl = Table.grid(padding=(0, 2))
                tbl.add_column(style="as.cmd", no_wrap=True, min_width=22)
                tbl.add_column(style="as.muted")
                for rec in opts:
                    if rec:
                        tbl.add_row(f"  {rec[0]}", rec[1] or "")
                opt_block.append(tbl)
            return render_to_str(Group(menu, extra, *opt_block))

    # Root `--help`: inclui descrição institucional, opções globais e lista completa de domínios
    parts: List[RenderableType] = [
        ascli_header(
            title="Avalia Solar 2026 — Agent-Native Enterprise & Growth CLI",
            subtitle=full_desc(grp),
            breadcrumb=("AVALIA SOLAR", "HELP"),
            env=env,
        ),
        Text(""),
        Text("USAGE", style="as.section"),
        Text(f"  {grp.get_usage(ctx).replace('Usage: ', '')}", style="as.cmd"),
        Text(""),
        Text("GLOBAL OPTIONS", style="as.section"),
    ]
    opt_tbl = Table.grid(padding=(0, 2))
    opt_tbl.add_column(style="as.cmd", no_wrap=True, min_width=26)
    opt_tbl.add_column(style="as.muted")
    for p in grp.params:
        rec = p.get_help_record(ctx)
        if rec:
            opt_tbl.add_row(f"  {rec[0]}", rec[1] or "")
    parts.append(opt_tbl)
    parts.append(Text(""))

    parts.append(Text("DOMAINS & COMMANDS", style="as.section"))
    cmd_tbl = Table.grid(padding=(0, 2))
    cmd_tbl.add_column(style="as.group", no_wrap=True, min_width=18)
    cmd_tbl.add_column(style="as.muted")
    for name in sorted(grp.commands):
        sub = grp.commands[name]
        if getattr(sub, "hidden", False):
            continue
        cmd_tbl.add_row(f"  {name}", short_desc(sub, (name,), limit=68))
    parts.append(cmd_tbl)
    parts.append(Text(""))
    parts.append(
        ascli_footer(
            [
                ("avalia", "Welcome Screen"),
                ("avalia <domínio>", "Menu do domínio"),
                ("avalia shell", "Smart Shell interativo"),
            ]
        )
    )
    return render_to_str(Group(*parts))


def attach_rich_ui_to_tree(root: click.Group) -> None:
    """Injeta help premium e menus contextuais automáticos em todos os grupos e comandos registrados.

    - Qualquer grupo invocado SEM subcomando exibe seu menu contextual automaticamente
      (sem erro de "Missing command"), mantendo exit code 0.
    - Qualquer comando ou grupo invocado com `--help` exibe o painel Rich padronizado.
    """

    def _patch_command(cmd: click.Command) -> None:
        if getattr(cmd, "_ascli_patched", False):
            return

        def _get_help(self: click.Command, ctx: click.Context) -> str:
            if isinstance(self, click.Group):
                return format_group_help_rich(self, ctx)
            return format_command_help_rich(self, ctx)

        cmd.get_help = _get_help.__get__(cmd, cmd.__class__)  # type: ignore[method-assign]
        cmd._ascli_patched = True  # type: ignore[attr-defined]

    def _patch_group(grp: click.Group, is_root: bool = False) -> None:
        _patch_command(grp)
        if not is_root and not grp.invoke_without_command:
            grp.invoke_without_command = True
            grp.no_args_is_help = False
            orig_cb = grp.callback

            def _wrapped_cb(*args, **kwargs):
                ctx = click.get_current_context()
                if ctx.invoked_subcommand is None:
                    path = _ctx_path(ctx)
                    env = getattr(ctx.obj, "env", "local") if ctx.obj else "local"
                    from cli_anything.avalia.ui.menus import render_group_menu

                    render_group_menu(_root_group(ctx), path=path, env=env)
                    return None
                if orig_cb is not None:
                    return orig_cb(*args, **kwargs)
                return None

            grp.callback = _wrapped_cb

        for sub in grp.commands.values():
            if isinstance(sub, click.Group):
                _patch_group(sub, is_root=False)
            else:
                _patch_command(sub)

    _patch_group(root, is_root=True)
