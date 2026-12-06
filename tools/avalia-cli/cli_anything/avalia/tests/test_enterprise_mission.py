"""Tests for Enterprise Mission Control CLI, Runtimes, Media, Bulk, Workflows, Cron, Recovery & TUI."""
from __future__ import annotations

import json
import os
from unittest.mock import MagicMock

from click.testing import CliRunner

from cli_anything.avalia.avalia_cli import cli
from cli_anything.avalia.runtimes import AntigravityRuntime, ClaudeCodeRuntime, InternalRuntime, get_runtime
from cli_anything.avalia.ui import mission_agents_mgmt, mission_bulk, mission_media, mission_recovery, mission_tui, mission_workflows


def test_enterprise_cli_commands_registered():
    for group_name in ("mission", "media", "bulk", "agents", "workflow", "cron", "resource"):
        assert group_name in cli.commands
    mission_cmds = cli.commands["mission"].commands
    for cmd in ("recovery", "failed", "retry", "rollback-preview", "rollback-approve",
                "rollback-apply", "rollback-history", "parity", "health", "audit"):
        assert cmd in mission_cmds


def test_runtime_credential_isolation_and_contracts(monkeypatch, tmp_path):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "op-secret")
    monkeypatch.setenv("RAILS_MASTER_KEY", "master-secret")
    monkeypatch.setenv("DATABASE_URL", "postgres://secret")
    monkeypatch.setenv("MISSION_CONTROL_LOCAL_OTP_SECRET", "JBSWY3DPEHPK3PXP")
    monkeypatch.setenv("SAFE_PATH", "/usr/bin")

    env = ClaudeCodeRuntime.sanitized_env(agent_token="mc_agent_" + "a" * 64)
    assert "AVALIA_MISSION_OPERATOR_TOKEN" not in env
    assert "RAILS_MASTER_KEY" not in env
    assert "DATABASE_URL" not in env
    assert "MISSION_CONTROL_LOCAL_OTP_SECRET" not in env
    assert env["AVALIA_MISSION_AGENT_TOKEN"].startswith("mc_agent_")
    assert env["SAFE_PATH"] == "/usr/bin"

    # Antigravity runtime generates secret-free context pack handoff
    ag = AntigravityRuntime(binary_path="/usr/local/bin/antigravity", handoff_dir=str(tmp_path))
    assert ag.discover()["headless_supported"] is False
    res = ag.run_task({"task": {"id": 42, "department": "content"}}, agent_token="mc_agent_" + "a" * 64)
    assert res.status == "manual_handoff_required"
    pack_path = res.metadata["context_pack_path"]
    with open(pack_path, "r", encoding="utf-8") as handle:
        pack_text = handle.read()
    assert "mc_agent_" not in pack_text
    assert "op-secret" not in pack_text

    # Internal runtime succeeds deterministically
    internal = get_runtime("internal")
    assert isinstance(internal, InternalRuntime)
    int_res = internal.run_task({"task": {"id": 7, "department": "companies"}})
    assert int_res.status == "succeeded"


def test_claude_code_runtime_subprocess_mock(monkeypatch):
    rt = ClaudeCodeRuntime(binary_path="/usr/bin/claude")
    fake_proc = MagicMock()
    fake_proc.communicate.return_value = (json.dumps({"operation": "company.approve", "company_id": 5}), "")
    fake_proc.returncode = 0
    monkeypatch.setattr("subprocess.Popen", lambda *a, **kw: fake_proc)
    res = rt.run_task({"task": {"id": 5, "department": "companies"}}, agent_token="mc_agent_" + "b" * 64)
    assert res.status == "succeeded"
    assert res.proposal["operation"] == "company.approve"


def test_media_and_bulk_local_validators_and_api_calls(monkeypatch, tmp_path):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "operator-jwt")

    bad_file = tmp_path / "script.sh"
    bad_file.write_text("#!/bin/sh\necho hi", encoding="utf-8")
    res = CliRunner().invoke(cli, ["media", "validate", str(bad_file)])
    assert res.exit_code != 0

    good_png = tmp_path / "logo.png"
    good_png.write_bytes(b"\x89PNG\r\n\x1a\n" + b"\x00" * 32)
    res_ok = CliRunner().invoke(cli, ["--json", "media", "validate", str(good_png)])
    assert res_ok.exit_code == 0
    assert json.loads(res_ok.output)["filename"] == "logo.png"

    csv_file = tmp_path / "batch.csv"
    csv_file.write_text("company_id,seo_title\n1,Titulo Solar Valido Para Teste\n", encoding="utf-8")
    res_bulk = CliRunner().invoke(cli, ["--json", "bulk", "validate", str(csv_file), "--format", "csv"])
    assert res_bulk.exit_code == 0
    assert json.loads(res_bulk.output)["row_count"] == 1

    monkeypatch.setattr(mission_bulk, "_request", lambda *a: {"data": {"id": 10, "status": "previewed"}, "items": []})
    res_prev = CliRunner().invoke(cli, ["--json", "bulk", "preview", str(csv_file), "--operation", "company.update_seo_title", "--format", "csv"])
    assert res_prev.exit_code == 0
    assert json.loads(res_prev.output)["data"]["status"] == "previewed"


def test_workflows_cron_recovery_and_resources_cli(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "operator-jwt")
    monkeypatch.setattr(mission_workflows, "_request", lambda *a: {"data": [{"id": 1, "name": "wf"}]})
    monkeypatch.setattr(mission_recovery, "_request", lambda *a: {
        "discovered_actions": 682, "classified_actions": 682, "inventory_coverage_percent": 100.0,
        "required_authorized_actions": 399, "validated_implementations": 399, "authorized_functional_coverage_percent": 100.0,
        "status": "healthy", "data": [],
    })
    monkeypatch.setattr(mission_agents_mgmt, "_request", lambda *a: {"data": []})

    assert CliRunner().invoke(cli, ["--json", "workflow", "list"]).exit_code == 0
    assert CliRunner().invoke(cli, ["--json", "cron", "validate", "0 3 * * 1"]).exit_code == 0
    assert CliRunner().invoke(cli, ["--json", "cron", "validate", "bad-cron"]).exit_code != 0
    assert CliRunner().invoke(cli, ["--json", "mission", "parity"]).exit_code == 0
    assert CliRunner().invoke(cli, ["--json", "mission", "health"]).exit_code == 0
    assert CliRunner().invoke(cli, ["--json", "resource", "list", "companies"]).exit_code == 0
    assert CliRunner().invoke(cli, ["--json", "agents", "health"]).exit_code == 0


def test_enterprise_tui_renders_20_modules_and_escapes_control_chars():
    rendered = mission_tui.render_command_center(
        env="local",
        width=120,
        active_idx=0,
        health={"counts": {"tasks_open": 5, "agents_active": 14, "dead_letters_pending": 0, "executions_total": 3},
                "components": {"api": True, "database": True, "redis": True, "workers": True}},
        module_payload={"data": [{"name": "Solar\x1b[31mEvil"}]},
    )
    from rich.console import Console
    import io
    buf = io.StringIO()
    Console(file=buf, width=120, no_color=True).print(rendered)
    out = buf.getvalue()
    assert "MISSION CONTROL" in out
    assert "01 Overview" in out
    assert "20 Settings" in out
    assert "\x1b[" not in out

    # Narrow terminal mode (< 90 cols)
    buf_narrow = io.StringIO()
    Console(file=buf_narrow, width=70, no_color=True).print(
        mission_tui.render_command_center(env="local", width=70, active_idx=2)
    )
    assert "03 Agents" in buf_narrow.getvalue()

    # Detail view renders structured columns on module open
    buf_detail = io.StringIO()
    Console(file=buf_detail, width=100, no_color=True).print(
        mission_tui.render_module_detail(
            env="local",
            width=100,
            active_idx=2,
            module_payload={"data": [{"id": 9, "slug": "buyer-intent-agent", "executor": "internal", "department": "analytics", "status": "active"}]},
        )
    )
    detail_out = buf_detail.getvalue()
    assert "03 AGENTS" in detail_out
    assert "buyer-intent-agent" in detail_out


def test_mission_open_enter_opens_selected_module_and_returns(monkeypatch):
    from cli_anything.avalia.ui import mission

    fetched: list[str] = []

    def fake_fetch(env: str, module_key: str, search_query: str = ""):
        fetched.append(module_key)
        if module_key == "overview":
            return {"status": "healthy", "components": {"api": True, "database": True, "redis": True, "workers": True}, "counts": {"agents_active": 14}}
        return {"data": [{"id": 1, "slug": "jev-curator", "executor": "internal", "department": "companies", "status": "active"}]}

    keys = iter(["\x1b[B", "\x1b[B", "\r", "b", "q"])
    monkeypatch.setattr(mission, "interactive", lambda: True)
    monkeypatch.setattr(mission_tui, "fetch_module_data", fake_fetch)
    monkeypatch.setattr("click.getchar", lambda: next(keys))

    res = CliRunner().invoke(cli, ["mission", "open"])
    assert res.exit_code == 0, res.output
    assert fetched[0] == "overview"
    assert "agents" in fetched
    assert "jev-curator" in res.output


def test_crm_email_governed_send_and_template_cli(monkeypatch):
    from cli_anything.avalia.ui import crm_email_send, mission_agents, mission_tasks

    # 1. Dry-run direct send produces canonical R3 irreversible_external proposal
    res = CliRunner().invoke(
        cli,
        [
            "--json",
            "crm",
            "email",
            "send",
            "--company-id",
            "1",
            "--to",
            "cliente@solar.com",
            "--from-email",
            "comercial@avaliasolar.com.br",
            "--subject",
            "Proposta Solar",
            "--body",
            "Olá, segue proposta.",
            "--cc",
            "gestor@solar.com",
            "--reason",
            "Follow-up comercial",
        ],
    )
    assert res.exit_code == 0, res.output
    data = json.loads(res.output)["data"]
    assert data["mode"] == "dry_run"
    assert data["operation"] == "crm_email.send"
    assert data["risk_tier"] == "R3"
    assert data["reversibility"] == "irreversible_external"
    assert data["execution_enabled"] is False
    assert data["payload"]["from_email"] == "comercial@avaliasolar.com.br"
    assert data["payload"]["cc"] == ["gestor@solar.com"]
    assert len(data["proposal_digest"]) == 64

    # 2. Non-official sender domain is blocked locally
    bad_sender = CliRunner().invoke(
        cli,
        [
            "--json",
            "crm",
            "email",
            "send",
            "--company-id",
            "1",
            "--to",
            "cliente@solar.com",
            "--from-email",
            "spoof@evil.com",
            "--subject",
            "Proposta",
            "--body",
            "Corpo",
            "--reason",
            "Teste",
        ],
    )
    assert bad_sender.exit_code != 0

    # 3. Template dry-run works
    tpl = CliRunner().invoke(
        cli,
        [
            "--json",
            "crm",
            "email",
            "send-template",
            "--template-id",
            "7",
            "--to",
            "lead@solar.com",
            "--reason",
            "Envio de template",
        ],
    )
    assert tpl.exit_code == 0, tpl.output
    tpl_data = json.loads(tpl.output)["data"]
    assert tpl_data["operation"] == "crm_email.send_template"
    assert tpl_data["payload"]["sales_email_template_id"] == 7

    # 4. --propose submits governed proposal via Mission Control without leaking agent token
    secret_agent_token = "mc_agent_" + "f" * 64
    monkeypatch.setattr(
        mission_tasks,
        "create_task",
        lambda env, req_id, title, dept, prio: {"items": [{"id": 99, "lock_version": 0}]},
    )
    versions = iter([1, 2])
    monkeypatch.setattr(
        mission_tasks,
        "transition_task",
        lambda env, tid, target, ver, reason: {"items": [{"id": tid, "lock_version": next(versions)}]},
    )
    monkeypatch.setattr(
        mission_agents,
        "operator_assignment",
        lambda env, tid, action, payload=None: {"data": {"id": 55}, "agent_token": secret_agent_token},
    )
    monkeypatch.setattr(
        mission_agents,
        "_request",
        lambda env, method, path, tok, payload=None: {"data": {"proposal_digest": "a" * 64}},
    )
    prop = CliRunner().invoke(
        cli,
        [
            "--json",
            "crm",
            "email",
            "send",
            "--company-id",
            "1",
            "--to",
            "cliente@solar.com",
            "--subject",
            "Proposta Solar",
            "--body",
            "Conteúdo aprovado",
            "--reason",
            "Follow-up comercial",
            "--propose",
        ],
    )
    assert prop.exit_code == 0, prop.output
    assert secret_agent_token not in prop.output
    prop_data = json.loads(prop.output)["data"]
    assert prop_data["mode"] == "propose"
    assert prop_data["task_id"] == 99
    assert prop_data["assignment_id"] == 55
    assert len(prop_data["next_commands"]) == 3


