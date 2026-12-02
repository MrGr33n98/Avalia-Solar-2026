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


def test_proposal_review_requires_interactive_terminal(monkeypatch):
    mock = MagicMock()
    monkeypatch.setattr(agents, "operator_assignment", mock)
    args = ["mission", "proposal-review", "9", "--decision", "accepted",
            "--version", "2", "--digest", "a" * 64, "--reason", "Revisado"]
    for prefix in ([], ["--json"]):
        result = CliRunner().invoke(cli, prefix + args)
        assert result.exit_code != 0
        assert "terminal interativo" in result.output
    mock.assert_not_called()


def test_review_checks_digest_and_confirmation(monkeypatch):
    import hashlib
    proposal = "Revisar documentos"
    digest = hashlib.sha256(proposal.encode()).hexdigest()
    mock = MagicMock(side_effect=[
        {"data": {"status": "submitted", "task_version": 2, "proposal_digest": digest},
         "proposal": proposal, "execution_enabled": False},
        {"data": {"status": "submitted"}, "review": {"decision": "accepted",
         "execution_authorized": False}, "execution_enabled": False}
    ])
    monkeypatch.setattr(agents, "operator_assignment", mock)
    stream = MagicMock()
    stream.isatty.return_value = True
    monkeypatch.setattr(agents.click, "get_text_stream", lambda *_: stream)
    monkeypatch.setattr(agents.click, "prompt", lambda *a, **kw: digest)
    result = CliRunner().invoke(cli, ["mission", "proposal-review", "9", "--decision", "accepted",
                               "--version", "2", "--digest", digest, "--reason", "Revisado"])
    assert result.exit_code == 0, result.output
    assert mock.call_count == 2
    assert mock.call_args.args[2] == "review"
    assert mock.call_args.args[3]["review"]["expected_digest"] == digest


def test_proposal_queue_only_returns_safe_metadata(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "admin-token")
    mock = MagicMock(return_value={"data": [{"status": "submitted", "task_id": 9,
                                           "proposal": "private", "token_digest": "secret"}],
                                   "meta": {"page": 1, "total": 1}, "execution_enabled": False})
    monkeypatch.setattr(agents, "_request", mock)
    result = agents.proposal_queue("local")
    assert result["items"] == [{"status": "submitted", "task_id": 9}]
    assert result["execution_enabled"] is False
    assert mock.call_args.args[1] == "GET"


def test_review_response_cannot_authorize_execution(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "admin-token")
    monkeypatch.setattr(agents, "_request", lambda *a, **kw: {
        "data": {"status": "submitted"}, "review": {"execution_authorized": True}})
    with pytest.raises(agents.AgentError):
        agents.operator_assignment("local", 9, "show")
