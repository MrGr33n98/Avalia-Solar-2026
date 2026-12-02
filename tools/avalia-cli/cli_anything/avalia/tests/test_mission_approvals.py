import json
from unittest.mock import MagicMock

import pytest

from cli_anything.avalia.ui import mission_approvals as approvals


def test_missing_token_fails_closed(monkeypatch):
    monkeypatch.delenv("AVALIA_MISSION_OPERATOR_TOKEN", raising=False)
    with pytest.raises(approvals.ApprovalReadError):
        approvals.list_approvals("local", "pending", 1, 20)


def test_read_only_contract_redacts_payload(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "fake-token")
    opener = MagicMock()
    response = opener.open.return_value.__enter__.return_value
    response.read.return_value = json.dumps({
        "data": [{"request_uuid": "test-id", "status": "pending", "tool_name": "example",
                  "parameters_payload": {"secret": "do-not-output"}, "metadata": {"token": "private"}}],
        "meta": {"page": 1, "total": 1}
    }).encode()
    monkeypatch.setattr(approvals.urllib.request, "build_opener", lambda *args: opener)
    result = approvals.list_approvals("prod", "pending", 1, 20)
    request = opener.open.call_args.args[0]
    assert request.get_method() == "GET"
    assert request.full_url.startswith("https://api.avaliasolar.com.br/api/v1/mcp/approvals?")
    assert result["items"] == [{"request_uuid": "test-id", "status": "pending", "tool_name": "example"}]
    assert result["mutation_enabled"] is False
    assert "do-not-output" not in json.dumps(result)


def test_rejects_redirect():
    assert approvals.NoRedirect().redirect_request(None, None, 302, "", {}, "https://example.org") is None


def test_invalid_environment_never_sends_token(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "fake")
    with pytest.raises(approvals.ApprovalReadError):
        approvals.list_approvals("https://example.org", "pending", 1, 20)
