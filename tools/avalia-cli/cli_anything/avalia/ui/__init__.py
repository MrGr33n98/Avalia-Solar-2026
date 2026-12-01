"""Avalia Solar CLI Design System & Smart Shell (Spec 035)."""

from cli_anything.avalia.ui.help_formatter import attach_rich_ui_to_tree
from cli_anything.avalia.ui.menus import render_command_tree, render_group_menu, render_welcome
from cli_anything.avalia.ui.smart_shell import AvaliaCompleter, run_smart_shell

__all__ = [
    "AvaliaCompleter",
    "attach_rich_ui_to_tree",
    "render_command_tree",
    "render_group_menu",
    "render_welcome",
    "run_smart_shell",
]
