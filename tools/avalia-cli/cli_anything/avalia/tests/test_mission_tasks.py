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
