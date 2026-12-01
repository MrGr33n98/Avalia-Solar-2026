"""Avalia Solar ReplSkin — Unified Rich-backed terminal renderer (Spec 035).

Mantém 100% de compatibilidade com a API pública original de `ReplSkin` para que todos
os 197 renderers existentes e `render_generic()` herdem o CLI Design System (Rich)
sem alterações individuais, respeitando `--no-color`, `NO_COLOR`, TTY e temas.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Dict, List, Optional

from rich.text import Text

from cli_anything.avalia.ui.components import ascli_banner, ascli_table
from cli_anything.avalia.ui.theme import get_console, glyph, palette, plain_mode

_SKILL_SOURCE_REPO = os.environ.get("CLI_ANYTHING_SKILL_REPO", "HKUDS/CLI-Anything")


class ReplSkin:
    """Unified REPL & CLI output skin powered by Rich (Spec 035)."""

    def __init__(
        self,
        software: str,
        version: str = "1.0.0",
        history_file: Optional[str] = None,
        skill_path: Optional[str] = None,
    ) -> None:
        self.software = software.lower().replace("-", "_")
        self.display_name = software.replace("_", " ").title()
        self.version = version
        self.skill_slug = self.software.replace("_", "-")
        self.skill_id = f"cli-anything-{self.skill_slug}"
        self.skill_install_cmd = f"npx skills add {_SKILL_SOURCE_REPO} --skill {self.skill_id} -g -y"
        global_skill_root = Path(
            os.environ.get("CLI_ANYTHING_GLOBAL_SKILLS_DIR", str(Path.home() / ".agents" / "skills"))
        ).expanduser()
        self.global_skill_path = str(global_skill_root / self.skill_id / "SKILL.md")

        if skill_path is None:
            package_skill = Path(__file__).resolve().parent.parent / "skills" / "SKILL.md"
            if package_skill.is_file():
                skill_path = str(package_skill)
        self.skill_path = skill_path

        if history_file is None:
            hist_dir = Path.home() / f".cli-anything-{self.software}"
            hist_dir.mkdir(parents=True, exist_ok=True)
            self.history_file = str(hist_dir / "history")
        else:
            self.history_file = history_file

        self._color = not plain_mode() and hasattr(sys.stdout, "isatty") and sys.stdout.isatty()

    # ── Banner ───────────────────────────────────────────────────────────────

    def print_banner(self, env: str = "local") -> None:
        get_console().print(ascli_banner(version=self.version, env=env))

    # ── Prompt ───────────────────────────────────────────────────────────────

    def prompt(self, project_name: str = "", modified: bool = False, context: str = "") -> str:
        ctx = context or project_name
        mod = "*" if modified else ""
        ctx_part = f" [{ctx}{mod}]" if ctx else ""
        return f"{glyph('logo')} {self.software}{ctx_part} {glyph('prompt')} "

    def prompt_tokens(self, project_name: str = "", modified: bool = False, context: str = ""):
        tokens = [
            ("class:icon", f"{glyph('logo')} "),
            ("class:software", self.software),
        ]
        ctx = context or project_name
        if ctx:
            mod = "*" if modified else ""
            tokens.append(("class:bracket", " ["))
            tokens.append(("class:context", f"{ctx}{mod}"))
            tokens.append(("class:bracket", "]"))
        tokens.append(("class:arrow", f" {glyph('prompt')} "))
        return tokens

    def get_prompt_style(self):
        try:
            from prompt_toolkit.styles import Style
        except ImportError:
            return None

        p = palette()
        primary = p.primary if p.primary.startswith("#") else "#4C9AFF"
        accent = p.accent if p.accent.startswith("#") else "#FFC21A"
        return Style.from_dict(
            {
                "icon": f"{accent} bold",
                "software": f"{primary} bold",
                "bracket": "#585858",
                "context": "#E6EDF3",
                "arrow": f"{accent} bold",
                "completion-menu.completion": "bg:#1F2630 #E6EDF3",
                "completion-menu.completion.current": f"bg:{primary} #000000 bold",
                "completion-menu.meta.completion": "bg:#1F2630 #8B949E",
                "completion-menu.meta.completion.current": f"bg:{primary} #000000",
                "auto-suggest": "#6E7681",
                "bottom-toolbar": "bg:#161B22 #E6EDF3",
                "bottom-toolbar.text": "bg:#161B22 #8B949E",
            }
        )

    # ── Messages ─────────────────────────────────────────────────────────────

    def success(self, message: str) -> None:
        t = Text("  ")
        t.append(f"{glyph('ok')} ", style="as.success")
        t.append(str(message), style="as.success")
        get_console().print(t)

    def error(self, message: str) -> None:
        t = Text("  ")
        t.append(f"{glyph('fail')} ", style="as.error")
        t.append(str(message), style="as.error")
        get_console(stderr=True).print(t)

    def warning(self, message: str) -> None:
        t = Text("  ")
        t.append(f"{glyph('warn')} ", style="as.warning")
        t.append(str(message), style="as.warning")
        get_console().print(t)

    def info(self, message: str) -> None:
        t = Text("  ")
        t.append(f"{glyph('info')} ", style="as.primary")
        t.append(str(message), style="as.text")
        get_console().print(t)

    def hint(self, message: str) -> None:
        get_console().print(Text(f"  {message}", style="as.muted"))

    def section(self, title: str) -> None:
        c = get_console()
        c.print()
        t = Text("  ")
        t.append(f"{glyph('logo')} ", style="as.accent")
        t.append(str(title), style="as.primary")
        c.print(t)
        c.print(Text(f"  {'─' * min(len(str(title)) + 2, 72)}", style="as.subtle"))

    # ── Status & Progress ────────────────────────────────────────────────────

    def status(self, label: str, value: str) -> None:
        t = Text(f"  {label}: ", style="as.key")
        t.append(str(value), style="as.value")
        get_console().print(t)

    def status_block(self, items: Dict[str, str], title: str = "") -> None:
        if title:
            self.section(title)
        max_key = max((len(k) for k in items), default=0)
        c = get_console()
        for label, value in items.items():
            t = Text(f"  {label:<{max_key}}  ", style="as.key")
            t.append(str(value), style="as.value")
            c.print(t)

    def progress(self, current: int, total: int, label: str = "") -> None:
        pct = int(current / total * 100) if total > 0 else 0
        bar_width = 24
        filled = int(bar_width * current / total) if total > 0 else 0
        bar = glyph("bar_full") * filled + glyph("bar_empty") * (bar_width - filled)
        t = Text("  ")
        t.append(bar, style="as.accent")
        t.append(f" {pct:3d}%", style="as.value")
        if label:
            t.append(f"  {label}", style="as.muted")
        get_console().print(t)

    # ── Table & Help ─────────────────────────────────────────────────────────

    def table(self, headers: List[str], rows: List[List[str]], max_col_width: int = 40) -> None:
        if not headers:
            return
        get_console().print(ascli_table(headers, rows, max_col_width=max_col_width))

    def help(self, commands: Dict[str, str]) -> None:
        self.section("Comandos")
        rows = [[cmd, desc] for cmd, desc in commands.items()]
        self.table(["COMANDO", "DESCRIÇÃO"], rows, max_col_width=64)

    def print_goodbye(self) -> None:
        t = Text(f"\n  {glyph('arrow')} ", style="as.accent")
        t.append("Até logo!\n", style="as.muted")
        get_console().print(t)

    # ── Prompt Toolkit helpers ───────────────────────────────────────────────

    def create_prompt_session(self):
        try:
            from prompt_toolkit import PromptSession
            from prompt_toolkit.auto_suggest import AutoSuggestFromHistory
            from prompt_toolkit.history import FileHistory

            return PromptSession(
                history=FileHistory(self.history_file),
                auto_suggest=AutoSuggestFromHistory(),
                style=self.get_prompt_style(),
                enable_history_search=True,
            )
        except ImportError:
            return None

    def get_input(
        self,
        pt_session,
        project_name: str = "",
        modified: bool = False,
        context: str = "",
    ) -> str:
        if pt_session is not None:
            from prompt_toolkit.formatted_text import FormattedText

            tokens = self.prompt_tokens(project_name, modified, context)
            return pt_session.prompt(FormattedText(tokens)).strip()
        return input(self.prompt(project_name, modified, context)).strip()

    def bottom_toolbar(self, items: Dict[str, str]):
        def toolbar():
            from prompt_toolkit.formatted_text import FormattedText

            parts = []
            for i, (k, v) in enumerate(items.items()):
                if i > 0:
                    parts.append(("class:bottom-toolbar.text", "  │  "))
                parts.append(("class:bottom-toolbar.text", f" {k}: "))
                parts.append(("class:bottom-toolbar", v))
            return FormattedText(parts)

        return toolbar
