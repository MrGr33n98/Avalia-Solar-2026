"""Componentes visuais reutilizáveis do Avalia Solar CLI Design System (Spec 035)."""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Sequence, Tuple

from rich.columns import Columns
from rich.console import Group, RenderableType
from rich.panel import Panel
from rich.table import Table
from rich.text import Text

from cli_anything.avalia.ui.theme import (
    env_badge,
    glyph,
    panel_box,
    plain_mode,
    risk_badge,
    table_box,
)


def ascli_banner(version: str, env: str, subtitle: str = "Agentic Operating System") -> Panel:
    """ASCLIBanner — identidade institucional Avalia Solar."""
    body = Text()
    body.append(f"{glyph('logo')} ", style="as.accent")
    body.append("AVALIA SOLAR\n", style="as.primary")
    body.append(f"  {subtitle}\n\n", style="as.muted")
    body.append(f"  v{version}", style="as.value")
    body.append(f" {glyph('dot')} ", style="as.subtle")
    body.append("Enterprise CLI", style="as.text")
    body.append(f" {glyph('dot')} ", style="as.subtle")
    body.append_text(env_badge(env))
    return Panel(
        body,
        box=panel_box(),
        border_style="as.border",
        padding=(1, 2),
        expand=False,
    )


def ascli_header(
    title: str,
    subtitle: str = "",
    breadcrumb: Optional[Sequence[str]] = None,
    risk: Optional[str] = None,
    env: Optional[str] = None,
) -> Panel:
    """ASCLIHeader — cabeçalho contextual de domínio ou comando."""
    top = " / ".join(p.upper() for p in breadcrumb) if breadcrumb else "AVALIA SOLAR"
    body = Text()
    body.append(title, style="as.primary")
    if subtitle:
        body.append(f"\n{subtitle}", style="as.muted")
    if risk or env:
        body.append("\n")
        if risk:
            body.append_text(risk_badge(risk, long=True))
        if risk and env:
            body.append("  ")
        if env:
            body.append_text(env_badge(env))
    return Panel(
        body,
        title=f"[as.accent]{top}[/as.accent]" if not plain_mode() else top,
        title_align="left",
        box=panel_box(),
        border_style="as.border",
        padding=(0, 2),
        expand=False,
    )


def ascli_breadcrumb(parts: Sequence[str]) -> Text:
    """ASCLIBreadcrumb — caminho de navegação."""
    t = Text()
    sep = f" {glyph('arrow')} "
    for idx, part in enumerate(parts):
        if idx > 0:
            t.append(sep, style="as.subtle")
        style = "as.accent" if idx == len(parts) - 1 else "as.muted"
        t.append(part, style=style)
    return t


def ascli_metrics(items: Sequence[Tuple[str, str]]) -> Table:
    """ASCLIMetric — faixa horizontal compacta de indicadores."""
    grid = Table.grid(padding=(0, 3))
    for _ in items:
        grid.add_column(justify="left")
    grid.add_row(*[Text(k.upper(), style="as.section") for k, _ in items])
    grid.add_row(*[Text(v, style="as.accent") for _, v in items])
    return grid


def ascli_table(headers: Sequence[str], rows: Sequence[Sequence[str]], max_col_width: int = 44) -> Table:
    """ASCLITable — tabela padronizada com bordas limpas."""
    tbl = Table(
        box=table_box(),
        border_style="as.subtle",
        header_style="as.primary",
        show_edge=False,
        pad_edge=False,
        padding=(0, 1),
    )
    for h in headers:
        tbl.add_column(str(h), overflow="ellipsis", max_width=max_col_width)
    for r in rows:
        cells = [str(r[i]) if i < len(r) else "" for i in range(len(headers))]
        tbl.add_row(*cells)
    return tbl


def ascli_execution_summary(
    command: str,
    duration_ms: int,
    env: str,
    risk_tier: str,
    dry_run: bool = False,
    ok: bool = True,
    error_message: str = "",
    suggestion: str = "",
) -> Panel:
    """ASCLIExecutionSummary / ASCLISuccess / ASCLIError — rodapé/painel padronizado."""
    grid = Table.grid(padding=(0, 2))
    grid.add_column(style="as.key", no_wrap=True)
    grid.add_column(style="as.value")

    if ok:
        status_line = Text()
        status_line.append(f"{glyph('ok')} ", style="as.success")
        status_line.append(
            "Simulação concluída (--dry-run)" if dry_run else "Operação concluída",
            style="as.warning" if dry_run else "as.success",
        )
        grid.add_row("Status", status_line)
        grid.add_row("Command", Text(command, style="as.cmd"))
        grid.add_row("Duration", Text(f"{duration_ms / 1000:.2f}s ({duration_ms}ms)", style="as.muted"))
        meta = Text()
        meta.append_text(env_badge(env))
        meta.append(" ")
        meta.append_text(risk_badge(risk_tier))
        grid.add_row("Context", meta)
        title = "DRY-RUN PREVIEW" if dry_run else "EXECUTION COMPLETE"
        border = "as.warning" if dry_run else "as.success"
    else:
        status_line = Text()
        status_line.append(f"{glyph('fail')} ", style="as.error")
        status_line.append(error_message or "Falha na execução", style="as.error")
        grid.add_row("Erro", status_line)
        grid.add_row("Command", Text(command, style="as.cmd"))
        meta = Text()
        meta.append_text(env_badge(env))
        meta.append(" ")
        meta.append_text(risk_badge(risk_tier))
        grid.add_row("Context", meta)
        if suggestion:
            grid.add_row("Sugestão", Text(suggestion, style="as.accent"))
        title = "EXECUTION FAILED"
        border = "as.error"

    return Panel(
        grid,
        title=f"[{border}]{title}[/{border}]" if not plain_mode() else title,
        title_align="left",
        box=panel_box(),
        border_style=border,
        padding=(0, 2),
        expand=False,
    )


def ascli_diff(before: Dict[str, Any], after: Dict[str, Any]) -> Panel:
    """ASCLIDiff — comparação estruturada antes/depois para Plan/Apply."""
    tbl = Table(box=table_box(), show_edge=False, pad_edge=False, header_style="as.primary")
    tbl.add_column("Campo", style="as.key")
    tbl.add_column("Antes", style="as.error")
    tbl.add_column("Depois", style="as.success")
    keys = sorted(set(before.keys()) | set(after.keys()))
    for k in keys:
        b, a = before.get(k), after.get(k)
        if b != a:
            tbl.add_row(str(k), str(b), str(a))
    return Panel(tbl, title="DIFF PREVIEW", title_align="left", box=panel_box(), border_style="as.warning", expand=False)


def ascli_footer(hints: Sequence[Tuple[str, str]]) -> Text:
    """ASCLIFooter — atalhos e próximos comandos."""
    t = Text()
    for idx, (cmd, desc) in enumerate(hints):
        if idx > 0:
            t.append(f"  {glyph('dot')}  ", style="as.subtle")
        t.append(cmd, style="as.cmd")
        if desc:
            t.append(f" {desc}", style="as.muted")
    return t


def two_column_blocks(blocks: List[RenderableType]) -> RenderableType:
    """Organiza blocos de seções em colunas responsivas quando há espaço."""
    if len(blocks) <= 2:
        return Group(*blocks)
    return Columns(blocks, equal=False, expand=False, padding=(0, 3))
