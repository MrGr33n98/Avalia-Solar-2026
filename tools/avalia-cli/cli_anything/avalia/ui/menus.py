"""Welcome Screen, menus contextuais por domínio, menus multinível e árvore (Spec 035)."""

from __future__ import annotations

from typing import List, Optional, Tuple

import click
from rich.console import Group, RenderableType
from rich.table import Table
from rich.text import Text
from rich.tree import Tree

from cli_anything.avalia.ui.components import (
    ascli_banner,
    ascli_breadcrumb,
    ascli_footer,
    ascli_header,
    ascli_metrics,
    two_column_blocks,
)
from cli_anything.avalia.ui.registry import (
    Node,
    build_tree,
    find,
    group_sections,
    leaves,
    load_coverage_cache,
    risk_of,
    short_desc,
    stats,
    welcome_sections,
)
from cli_anything.avalia.ui.theme import get_console, glyph, risk_badge


def _section_block(title: str, nodes: List[Node], show_counts: bool = False) -> RenderableType:
    t = Text()
    t.append(f"{title}\n", style="as.section")
    last_idx = len(nodes) - 1
    max_name = max((len(n.name) for n in nodes), default=10)
    col_w = min(max(max_name, 12), 20)
    for idx, node in enumerate(nodes):
        branch = glyph("last") if idx == last_idx else glyph("branch")
        t.append(f"  {branch} ", style="as.subtle")
        style = "as.group" if node.is_group else "as.cmd"
        t.append(f"{node.name:<{col_w}} ", style=style)
        desc = short_desc(node.command, node.path, limit=42)
        if show_counts and node.is_group:
            cnt = len(leaves(node))
            t.append(f"{desc} ", style="as.muted")
            t.append(f"({cnt})", style="as.subtle")
        else:
            t.append(desc, style="as.muted")
        if idx < last_idx:
            t.append("\n")
    return t


def build_welcome_renderable(cli_root: click.Group, version: str, env: str) -> RenderableType:
    """Constrói a Welcome Screen institucional a partir do registry vivo."""
    tree = build_tree(cli_root)
    st = stats(tree)
    cache = load_coverage_cache()
    db_tables = cache.get("database_tables")
    db_label = f"{db_tables} tables" if db_tables else "334 tables*"

    metrics = ascli_metrics(
        [
            ("COMMANDS", f"{st.commands} ({st.unique} únicos)"),
            ("GROUPS", f"{st.groups} domínios"),
            ("DATABASE", db_label),
            ("RISK", f"R0:{st.risk['R0']} R2:{st.risk['R2']} R3:{st.risk['R3']}"),
        ]
    )

    sections = welcome_sections(tree)
    blocks = [_section_block(title, nodes, show_counts=True) for title, nodes in sections]

    footer = ascli_footer(
        [
            ("avalia <domínio>", "abrir menu"),
            ("avalia mission open", "Mission Control / Kanban"),
            ("avalia shell", "Smart Shell + autocomplete"),
            ("avalia tools search <termo>", "buscar"),
            ("avalia --help", "ajuda completa"),
        ]
    )

    return Group(
        ascli_banner(version=version, env=env),
        Text(""),
        metrics,
        Text(""),
        two_column_blocks(blocks),
        Text(""),
        footer,
    )


def render_welcome(cli_root: click.Group, version: str, env: str) -> None:
    get_console().print(build_welcome_renderable(cli_root, version=version, env=env))


def build_group_menu_renderable(
    cli_root: click.Group,
    path: Tuple[str, ...],
    env: str = "local",
) -> Optional[RenderableType]:
    """Constrói menu contextual para qualquer nível (`avalia products`, `avalia products media`, etc.)."""
    tree = build_tree(cli_root)
    node = find(tree, path)
    if node is None or not node.is_group:
        return None

    total = len(leaves(node))
    title = short_desc(node.command, node.path) or node.name.title()
    subtitle = f"{total} {'comando' if total == 1 else 'comandos'} registrados"
    crumb_header = ("AVALIA SOLAR",) + tuple(p.upper() for p in path)
    header = ascli_header(title=title, subtitle=subtitle, breadcrumb=crumb_header, env=env)

    sections = group_sections(node)
    parts: List[RenderableType] = [header, Text("")]

    for sec_title, items in sections:
        parts.append(Text(sec_title, style="as.section"))
        tbl = Table.grid(padding=(0, 2))
        tbl.add_column(style="as.cmd", no_wrap=True, min_width=22)
        tbl.add_column(no_wrap=True, min_width=6)
        tbl.add_column(style="as.muted")
        for item in items:
            if item.is_group:
                cnt = len(leaves(item))
                name_txt = Text(f"  {item.name} {glyph('arrow')}", style="as.group")
                badge = Text(f"{cnt} cmds", style="as.subtle")
            else:
                name_txt = Text(f"  {item.name}", style="as.cmd")
                badge = risk_badge(risk_of(item.command))
            tbl.add_row(name_txt, badge, short_desc(item.command, item.path, limit=66))
        parts.append(tbl)
        parts.append(Text(""))

    usage_cmd = " ".join(("avalia",) + path) + " <comando> [opções]"
    parts.append(ascli_breadcrumb(("avalia",) + path))
    parts.append(
        ascli_footer(
            [
                (usage_cmd, ""),
                (f"{' '.join(('avalia',) + path)} <cmd> --help", "detalhes"),
            ]
        )
    )
    return Group(*parts)


def render_group_menu(cli_root: click.Group, path: Tuple[str, ...], env: str = "local") -> bool:
    rend = build_group_menu_renderable(cli_root, path=path, env=env)
    if rend is None:
        return False
    get_console().print(rend)
    return True


def render_command_tree(cli_root: click.Group, domain: Optional[str] = None, max_depth: int = 3) -> None:
    """ASCLITree — exibe hierarquia de grupos e comandos."""
    root = build_tree(cli_root)
    start = find(root, tuple(domain.split())) if domain else root
    if start is None:
        get_console(stderr=True).print(f"[as.error]Domínio não encontrado: {domain}[/as.error]")
        return

    rt = Tree(f"[as.accent]{start.display}[/as.accent] [as.muted]({len(leaves(start))} comandos)[/as.muted]")

    def add_children(parent_tree: Tree, node: Node, depth: int) -> None:
        if depth >= max_depth:
            return
        for child in node.children:
            if child.is_group:
                branch = parent_tree.add(
                    f"[as.group]{child.name}[/as.group] [as.subtle]({len(leaves(child))})[/as.subtle]"
                )
                add_children(branch, child, depth + 1)
            else:
                r = risk_of(child.command)
                parent_tree.add(f"[as.cmd]{child.name}[/as.cmd] [{r}] [as.muted]{short_desc(child.command, child.path, limit=50)}[/as.muted]")

    add_children(rt, start, 0)
    get_console().print(rt)
