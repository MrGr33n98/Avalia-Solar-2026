import json
from unittest.mock import MagicMock

import pytest
from click.testing import CliRunner

from cli_anything.avalia.ui import mission_agents as agents
from cli_anything.avalia.avalia_cli import cli

TOKEN = "mc_agent_" + "a" * 64


def test_agent_uses_only_assignment_token(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "admin-secret")
    monkeypatch.setenv("AVALIA_MISSION_AGENT_TOKEN", TOKEN)
    opener = MagicMock()
    opener.open.return_value.__enter__.return_value.read.return_value = json.dumps({
        "data": {"status": "claimed", "id": 1, "token_digest": "hidden"},
        "task": {"id": 9, "status": "ready"}, "execution_enabled": False
    }).encode()
    monkeypatch.setattr(agents.urllib.request, "build_opener", lambda *a: opener)
    result = agents.agent_action("local", "claim")
    request = opener.open.call_args.args[0]
    assert request.get_header("Authorization") == "Bearer " + TOKEN
    assert request.full_url.endswith("/api/v1/mission_control/agent/claim")
    assert result["execution_enabled"] is False
    assert "hidden" not in json.dumps(result)


def test_no_fallback_to_admin_credentials(monkeypatch):
    monkeypatch.delenv("AVALIA_MISSION_AGENT_TOKEN", raising=False)
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "admin-secret")
    mock = MagicMock()
    monkeypatch.setattr(agents, "_request", mock)
    with pytest.raises(agents.AgentError):
        agents.agent_action("local", "claim")
    mock.assert_not_called()


def test_no_execute_or_approve_actions(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_AGENT_TOKEN", TOKEN)
    mock = MagicMock()
    monkeypatch.setattr(agents, "_request", mock)
    for action in ("execute", "approve", "shell"):
        with pytest.raises(agents.AgentError):
            agents.agent_action("local", action)
    mock.assert_not_called()


def test_issue_writes_private_file_not_stdout(monkeypatch, tmp_path):
    mock = MagicMock(return_value={"data": {"status": "assigned"}, "execution_enabled": False,
                                   "agent_token": TOKEN})
    monkeypatch.setattr(agents, "operator_assignment", mock)
    path = tmp_path / "credential"
    args = ["--json", "mission", "agent-assign", "9", "--executor", "claude-code",
            "--name", "Product", "--version", "1", "--credential-file", str(path)]
    result = CliRunner().invoke(cli, args)
    assert result.exit_code == 0, result.output
    assert TOKEN not in result.output
    assert path.read_text().strip() == TOKEN
    assert path.stat().st_mode & 0o777 == 0o600
    assert CliRunner().invoke(cli, args).exit_code != 0
    assert mock.call_count == 1


def test_submit_payload_limit(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_AGENT_TOKEN", TOKEN)
    mock = MagicMock()
    monkeypatch.setattr(agents, "_request", mock)
    with pytest.raises(agents.AgentError):
        agents.agent_action("local", "submit", "x" * 16385)
    mock.assert_not_called()
