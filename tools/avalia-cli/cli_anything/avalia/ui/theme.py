"""Avalia Solar CLI Design System — tema, paleta e fábrica de consoles Rich (Spec 035).

Regras de ouro:
- Nunca criar Console em tempo de import: a detecção de TTY/cor precisa refletir o stdout
  real no momento da renderização (CliRunner, pipes, cron e agentes trocam o stdout).
- `NO_COLOR`, `AVALIA_NO_COLOR` ou `--no-color` desligam ANSI e trocam bordas Unicode por ASCII.
- Risco e ambiente sempre aparecem como TEXTO (R0, R2, PROD), nunca apenas como cor.
"""

from __future__ import annotations

import io
import os
import sys
from dataclasses import dataclass
from typing import Dict, Optional

from rich import box
from rich.console import Console
from rich.text import Text
from rich.theme import Theme


@dataclass(frozen=True)
class Palette:
    primary: str
    accent: str
    success: str
    warning: str
    error: str
    muted: str
    subtle: str
    text: str
    border: str


PALETTES: Dict[str, Palette] = {
    # Azul institucional + amarelo solar sobre fundo escuro
    "dark": Palette(
        primary="#4C9AFF",
        accent="#FFC21A",
        success="#3FB950",
        warning="#E3B341",
        error="#F85149",
        muted="#8B949E",
        subtle="#484F58",
        text="#E6EDF3",
        border="#30507A",
    ),
    # Tons mais densos para terminais claros
    "light": Palette(
        primary="#0B4FB3",
        accent="#9A6700",
        success="#1A7F37",
        warning="#9A6700",
        error="#CF222E",
        muted="#57606A",
        subtle="#8C959F",
        text="#1F2328",
        border="#0B4FB3",
    ),
    # Sem cor: apenas pesos tipográficos
    "mono": Palette(
        primary="bold",
        accent="bold",
        success="bold",
        warning="bold",
        error="bold",
        muted="dim",
        subtle="dim",
        text="default",
        border="default",
    ),
}

RISK_LABELS: Dict[str, str] = {
    "R0": "Somente leitura",
    "R1": "Leitura enriquecida",
    "R2": "Escrita auditada",
    "R3": "Operação crítica",
}


def _truthy(value: Optional[str]) -> bool:
    return bool(value) and value.strip().lower() not in ("0", "false", "no", "off", "")


def theme_name() -> str:
    name = (os.environ.get("AVALIA_THEME") or "dark").strip().lower()
    return name if name in PALETTES else "dark"


def plain_mode() -> bool:
    """True quando o usuário pediu texto simples (sem ANSI, bordas ASCII)."""
    return _truthy(os.environ.get("NO_COLOR")) or _truthy(os.environ.get("AVALIA_NO_COLOR"))


def palette() -> Palette:
    return PALETTES["mono"] if plain_mode() else PALETTES[theme_name()]


def rich_theme() -> Theme:
    p = palette()
    return Theme(
        {
            "as.primary": f"bold {p.primary}" if p.primary not in ("bold",) else "bold",
            "as.accent": f"bold {p.accent}" if p.accent not in ("bold",) else "bold",
            "as.text": p.text,
            "as.muted": p.muted,
            "as.subtle": p.subtle,
            "as.border": p.border,
            "as.success": f"bold {p.success}" if p.success != "bold" else "bold",
            "as.warning": f"bold {p.warning}" if p.warning != "bold" else "bold",
            "as.error": f"bold {p.error}" if p.error != "bold" else "bold",
            "as.cmd": f"bold {p.primary}" if p.primary != "bold" else "bold",
            "as.group": f"bold {p.accent}" if p.accent != "bold" else "bold",
            "as.section": f"bold {p.muted}" if p.muted != "dim" else "bold",
            "as.key": p.muted,
            "as.value": f"bold {p.text}" if p.text != "default" else "bold",
            "as.risk.R0": f"bold {p.success}" if p.success != "bold" else "bold",
            "as.risk.R1": f"bold {p.primary}" if p.primary != "bold" else "bold",
            "as.risk.R2": f"bold {p.warning}" if p.warning != "bold" else "bold",
            "as.risk.R3": f"bold {p.error}" if p.error != "bold" else "bold reverse",
            "as.env.local": f"bold {p.primary}" if p.primary != "bold" else "bold",
            "as.env.prod": f"bold {p.error}" if p.error != "bold" else "bold reverse",
        }
    )


def _stream_is_tty(stream) -> bool:
    try:
        return bool(stream.isatty())
    except Exception:  # noqa: BLE001
        return False


def stdout_is_tty() -> bool:
    return _stream_is_tty(sys.stdout)


def interactive() -> bool:
    """True quando stdout e stdin são terminais (spinners, prompts e animações permitidos)."""
    return _stream_is_tty(sys.stdout) and _stream_is_tty(sys.stdin)


def _width_for(stream) -> Optional[int]:
    if _stream_is_tty(stream):
        return None  # Rich detecta o tamanho real do terminal
    try:
        return max(60, int(os.environ.get("COLUMNS", "120")))
    except ValueError:
        return 120


def get_console(stderr: bool = False) -> Console:
    """Console Rich criado sob demanda, respeitando TTY, NO_COLOR e tema."""
    stream = sys.stderr if stderr else sys.stdout
    plain = plain_mode()
    return Console(
        file=stream,
        theme=rich_theme(),
        width=_width_for(stream),
        no_color=plain,
        color_system=None if plain else "auto",
        highlight=False,
        emoji=False,
        soft_wrap=False,
        legacy_windows=False,
    )


def render_to_str(renderable, tty: Optional[bool] = None, width: Optional[int] = None) -> str:
    """Renderiza para string (usado pelo `--help`, que o Click imprime via `echo`)."""
    is_tty = stdout_is_tty() if tty is None else tty
    plain = plain_mode()
    buf = io.StringIO()
    if width is None:
        if is_tty:
            try:
                width = os.get_terminal_size(sys.stdout.fileno()).columns
            except (OSError, ValueError):
                width = 100
        else:
            width = _width_for(io.StringIO()) or 120
    console = Console(
        file=buf,
        theme=rich_theme(),
        width=width,
        force_terminal=bool(is_tty and not plain),
        no_color=plain or not is_tty,
        color_system=("auto" if (is_tty and not plain) else None),
        highlight=False,
        emoji=False,
        legacy_windows=False,
    )
    console.print(renderable)
    return buf.getvalue()


# ── Bordas ──────────────────────────────────────────────────────────────────

def panel_box() -> box.Box:
    return box.ASCII2 if plain_mode() else box.ROUNDED


def table_box() -> Optional[box.Box]:
    return box.ASCII2 if plain_mode() else box.SIMPLE_HEAD


def glyph(name: str) -> str:
    """Glifos com fallback ASCII em modo texto simples."""
    unicode_map = {
        "logo": "◢",
        "ok": "✓",
        "fail": "✗",
        "warn": "▲",
        "info": "●",
        "arrow": "›",
        "prompt": "❯",
        "branch": "├─",
        "last": "└─",
        "dot": "·",
        "bar_full": "━",
        "bar_empty": "╺",
    }
    ascii_map = {
        "logo": "/\\",
        "ok": "OK",
        "fail": "X",
        "warn": "!",
        "info": "*",
        "arrow": ">",
        "prompt": ">",
        "branch": "|-",
        "last": "`-",
        "dot": "-",
        "bar_full": "#",
        "bar_empty": "-",
    }
    return (ascii_map if plain_mode() else unicode_map).get(name, "")


# ── Badges (texto sempre presente) ──────────────────────────────────────────

def risk_badge(risk: str, long: bool = False) -> Text:
    tier = (risk or "R0").upper()
    if tier not in RISK_LABELS:
        tier = "R0"
    label = f" {tier} " if not long else f" {tier} · {RISK_LABELS[tier]} "
    if plain_mode():
        return Text(f"[{label.strip()}]")
    return Text(label, style=f"as.risk.{tier} reverse")


def env_badge(env: str) -> Text:
    name = (env or "local").lower()
    label = f" {name.upper()} "
    if plain_mode():
        return Text(f"[{name.upper()}]")
    style = "as.env.prod" if name == "prod" else "as.env.local"
    return Text(label, style=f"{style} reverse")

