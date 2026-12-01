"""Tests for Spec 035 — Avalia Solar Rich CLI Design System (Phase 1) & Smart Shell (Phase 2)."""

from __future__ import annotations

import json
import re

from click.testing import CliRunner

from cli_anything.avalia.avalia_cli import cli
from cli_anything.avalia.ui.components import ascli_diff, ascli_execution_summary
from cli_anything.avalia.ui.registry import build_tree, stats
from cli_anything.avalia.ui.smart_shell import AvaliaCompleter
from cli_anything.avalia.ui.theme import render_to_str

_ANSI_RE = re.compile(r"\x1b\[[0-9;]*m")


def test_welcome_screen_human_and_json() -> None:
    runner = CliRunner()

    res = runner.invoke(cli, [])
    assert res.exit_code == 0, res.output
    assert "AVALIA SOLAR" in res.output
    assert "MARKETPLACE" in res.output
    assert "OPERATIONS" in res.output or "OPERAÇÕES" in res.output
    assert "avalia shell" in res.output

    res_json = runner.invoke(cli, ["--json"])
    assert res_json.exit_code == 0, res_json.output
    payload = json.loads(res_json.output)
    assert payload["ok"] is True
    assert payload["command"] == "avalia.welcome"
    assert payload["data"]["commands"] >= 480
    assert payload["data"]["groups"] >= 60


def test_contextual_and_multilevel_menus_exit_zero() -> None:
    runner = CliRunner()
    for argv, expected in [
        (["products"], ["list", "media"]),
        (["products", "media"], ["upload", "optimize", "avalia"]),
        (["crm"], ["accounts", "email"]),
        (["crm", "email"], ["threads", "sequences"]),
        (["growth"], ["north-star", "experiments"]),
        (["reviews", "collection"], ["qr", "nfc-provision"]),
    ]:
        res = runner.invoke(cli, argv)
        assert res.exit_code == 0, f"Menu falhou para {argv}: {res.output}"
        for token in expected:
            assert token in res.output, f"'{token}' ausente no menu {argv}"


def test_premium_command_help_structure() -> None:
    runner = CliRunner()
    res = runner.invoke(cli, ["growth", "experiments", "evaluate", "--help"])
    assert res.exit_code == 0, res.output
    for section in ("DESCRIPTION", "USAGE", "OPTIONS", "GOVERNANCE & EXECUTION", "RELATED COMMANDS"):
        assert section in res.output, f"Seção '{section}' ausente no --help"
    assert "--control-visitors" in res.output


def test_no_color_and_non_tty_have_zero_ansi_and_pure_json() -> None:
    runner = CliRunner()

    res_plain = runner.invoke(cli, ["--no-color", "products", "media"])
    assert res_plain.exit_code == 0
    assert not _ANSI_RE.search(res_plain.output), "ANSI vazou em modo --no-color"

    res_json = runner.invoke(
        cli,
        ["--json", "growth", "experiments", "ice-score", "--name", "Test", "--impact", "9", "--confidence", "8", "--ease", "7"],
    )
    assert res_json.exit_code == 0, res_json.output
    assert not _ANSI_RE.search(res_json.output)
    data = json.loads(res_json.output)
    assert data["ok"] is True
    assert data["data"]["ice_score"] == 8.0


def test_human_execution_complete_and_failed_panels() -> None:
    runner = CliRunner()
    res_ok = runner.invoke(
        cli,
        ["growth", "experiments", "ice-score", "--name", "CTA WhatsApp", "--impact", "9", "--confidence", "8", "--ease", "7"],
    )
    assert res_ok.exit_code == 0, res_ok.output
    assert "EXECUTION COMPLETE" in res_ok.output
    assert "growth.experiments.ice-score" in res_ok.output

    res_fail = runner.invoke(
        cli,
        ["growth", "experiments", "ice-score", "--name", "Bad", "--impact", "99", "--confidence", "8", "--ease", "7"],
    )
    assert res_fail.exit_code == 2
    assert "EXECUTION FAILED" in res_fail.output


def test_smart_shell_completer_subcommands_fuzzy_options_and_context() -> None:
    ctx = {"path": ()}
    comp = AvaliaCompleter(cli, lambda: ctx["path"])

    # 1. Multilevel fuzzy completion: `products media up`
    cands = [name for name, _ in comp.complete_candidates("products media up")]
    assert "upload" in cands
    assert "bulk-upload" in cands

    # 2. Option completion from Click contract
    opts = [name for name, _ in comp.complete_candidates("growth experiments ice-score --")]
    assert "--impact" in opts
    assert "--confidence" in opts
    assert "--ease" in opts

    # 3. Context navigation (`cd products`)
    ctx["path"] = ("products",)
    sub_cands = [name for name, _ in comp.complete_candidates("med")]
    assert "media" in sub_cands

    # 4. Builtin `cd` and `env`
    ctx["path"] = ()
    cd_cands = [name for name, _ in comp.complete_candidates("cd gro")]
    assert "growth" in cd_cands
    env_cands = [name for name, _ in comp.complete_candidates("env p")]
    assert env_cands == ["prod"]


def test_menu_tree_completion_and_diff_components() -> None:
    runner = CliRunner()

    res_menu = runner.invoke(cli, ["menu", "products", "media"])
    assert res_menu.exit_code == 0
    assert "upload" in res_menu.output

    res_tree = runner.invoke(cli, ["tree", "growth", "--depth", "2"])
    assert res_tree.exit_code == 0
    assert "north-star" in res_tree.output

    res_comp = runner.invoke(cli, ["completion", "bash", "--install-hint"])
    assert res_comp.exit_code == 0
    assert "_AVALIA_COMPLETE=bash_source" in res_comp.output

    diff_txt = render_to_str(ascli_diff({"plan_id": 1}, {"plan_id": 3}), tty=False)
    assert "DIFF PREVIEW" in diff_txt
    assert "plan_id" in diff_txt

    st = stats(build_tree(cli))
    assert st.commands >= 480
    assert st.groups >= 60
