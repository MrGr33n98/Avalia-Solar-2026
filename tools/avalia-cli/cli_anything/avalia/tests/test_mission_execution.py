from unittest.mock import Mock

import pytest

from cli_anything.avalia.ui import mission_execution as execution


def test_production_and_agent_denied_before_network(monkeypatch):
    request = Mock()
    monkeypatch.setattr(execution, "_request", request)
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "operator")
    with pytest.raises(execution.AgentError):
        execution.execution_request("prod", 7)
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "mc_agent_" + "a" * 64)
    with pytest.raises(execution.AgentError):
        execution.execution_request("local", 7)
    request.assert_not_called()


def test_receipt_is_allowlisted_and_read_only(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "operator")
    request = Mock(return_value={"data": {"id": 1, "status": "done", "digest": "a" * 64, "secret": "hidden"}})
    monkeypatch.setattr(execution, "_request", request)
    assert execution.execution_request("local", 7) == {"id": 1, "status": "done", "digest": "a" * 64}
    request.assert_called_once_with("local", "GET", "/api/v1/admin/mission_control_tasks/7/change_plan/receipt", "operator", None)


def test_noninteractive_apply_never_prompts_or_requests(monkeypatch):
    request = Mock()
    monkeypatch.setattr(execution, "request_plan", request)
    stream = Mock()
    stream.isatty.return_value = False
    monkeypatch.setattr(execution.click, "get_text_stream", lambda _: stream)
    with pytest.raises(execution.AgentError):
        execution.interactive_apply("local", 7, "a" * 64, "Reviewed")
    request.assert_not_called()
