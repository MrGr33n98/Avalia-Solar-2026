import json
from unittest.mock import MagicMock

import pytest

from cli_anything.avalia.ui import mission_tasks as tasks


def test_create_only_sends_backlog_fields(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "fake")
    opener = MagicMock()
    response = opener.open.return_value.__enter__.return_value
    response.read.return_value = json.dumps({"execution_enabled": False, "data": {
        "id": 7, "title": "Auditar catálogo", "status": "backlog", "description": "private"
    }}).encode()
    monkeypatch.setattr(tasks.urllib.request, "build_opener", lambda *args: opener)
    request_id = "00000000-0000-4000-8000-000000000001"
    result = tasks.create_task("local", request_id, "Auditar catálogo", "products", "p1")
    request = opener.open.call_args.args[0]
    assert request.get_method() == "POST"
    assert request.full_url == "http://127.0.0.1:3001/api/v1/admin/mission_control_tasks"
    assert set(json.loads(request.data)["task"]) == {"request_id", "title", "department", "priority"}
    assert result["items"][0]["status"] == "backlog"
    assert "description" not in result["items"][0]


def test_execution_contract_fails_closed(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "fake")
    opener = MagicMock()
    opener.open.return_value.__enter__.return_value.read.return_value = b'{"execution_enabled":true,"data":[]}'
    monkeypatch.setattr(tasks.urllib.request, "build_opener", lambda *args: opener)
    with pytest.raises(tasks.TaskReadError):
        tasks.list_tasks("local")


def test_invalid_uuid_never_requests(monkeypatch):
    mock = MagicMock()
    monkeypatch.setattr(tasks, "_request", mock)
    with pytest.raises(tasks.TaskReadError):
        tasks.create_task("local", "invalid", "Audit", "products", "p1")
    mock.assert_not_called()


def test_no_operator_token(monkeypatch):
    monkeypatch.delenv("AVALIA_MISSION_OPERATOR_TOKEN", raising=False)
    with pytest.raises(tasks.TaskReadError):
        tasks.list_tasks("local")


def test_transition_sends_expected_revision_and_never_executes(monkeypatch):
    mock = MagicMock(return_value={"data": {"id": 7, "status": "planning", "lock_version": 1}})
    monkeypatch.setattr(tasks, "_request", mock)
    result = tasks.transition_task("local", 7, "planning", 0, "Preparar revisão")
    mock.assert_called_once_with("local", "POST", task_id=7, transition=True,
                                 payload={"transition": {"target": "planning", "expected_version": 0,
                                                         "reason": "Preparar revisão"}})
    assert result["execution_enabled"] is False
    assert result["items"][0]["lock_version"] == 1
    with pytest.raises(tasks.TaskReadError):
        tasks.transition_task("local", 7, "running", 1, "Execute")


def test_real_board_columns_and_control_redaction():
    from cli_anything.avalia.ui.theme import render_to_str
    data = {"environment": "local", "items": [
        {"id": 7, "status": "planning", "priority": "p1", "title": "Auditar catálogo",
         "department": "products", "lock_version": 1},
        {"id": 8, "status": "ready", "title": "Unsafe\x1b[2J"}
    ], "pagination": {"page": 1, "total": 55}}
    for width in (80, 160):
        result = render_to_str(tasks.render_task_board(data, width), tty=False, width=width)
        assert "PLANEJAMENTO (1)" in result
        assert "PRONTO P/ REVISÃO (1)" in result
        assert "Total filtrado: 55" in result
        assert "\x1b" not in result


def test_history_allowlist(monkeypatch):
    monkeypatch.setattr(tasks, "_request", lambda *a, **kw: {
        "data": {"id": 7, "status": "planning"},
        "events": [{"task_version": 1, "from_status": "backlog", "to_status": "planning",
                    "secret": "hidden"}]})
    result = tasks.show_task("local", 7)
    assert result["events"] == [{"task_version": 1, "from_status": "backlog", "to_status": "planning"}]


def test_cli_board_filters_and_json_contract(monkeypatch):
    from click.testing import CliRunner
    from cli_anything.avalia.avalia_cli import cli
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "fake")
    opener = MagicMock()
    opener.open.return_value.__enter__.return_value.read.return_value = b'{"execution_enabled":false,"data":[],"meta":{"page":1,"total":0}}'
    monkeypatch.setattr(tasks.urllib.request, "build_opener", lambda *args: opener)
    result = CliRunner().invoke(cli, ["--json", "mission", "board", "--department", "products"])
    assert result.exit_code == 0, result.output
    assert json.loads(result.output)["data"]["execution_enabled"] is False
    assert "department=products" in opener.open.call_args.args[0].full_url
