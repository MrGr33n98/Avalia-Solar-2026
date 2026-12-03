from unittest.mock import MagicMock
from click.testing import CliRunner
import pytest

from cli_anything.avalia.avalia_cli import cli
from cli_anything.avalia.ui import mission_plans as plans

DIGEST = "a" * 64


def body():
    return {"data": {"id": 1, "digest": DIGEST, "preview_only": True,
                     "execution_authorized": False, "payload": {
                         "schema_version": 1, "operation": plans.OPERATION, "task_id": 7,
                         "company_id": 9, "changes": [{"field": "seo_title", "before": "Atual",
                                                         "after": "Proposto"}], "secret": "hidden"}},
            "fresh": True, "execution_enabled": False}


def test_plan_build_only_passes_version_and_digest(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "operator")
    mock = MagicMock(return_value=body())
    monkeypatch.setattr(plans, "_request", mock)
    result = plans.request_plan("local", 7, True, 2, DIGEST)
    assert mock.call_args.args[1:3] == ("POST", "/api/v1/admin/mission_control_tasks/7/change_plan")
    assert mock.call_args.args[4] == {"plan": {"expected_version": 2, "expected_proposal_digest": DIGEST}}
    assert "secret" not in result["data"]["payload"]
    assert result["execution_enabled"] is False


def test_show_fails_closed_on_execution_contract(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "operator")
    response = body()
    response["data"]["execution_authorized"] = True
    monkeypatch.setattr(plans, "_request", lambda *a: response)
    with pytest.raises(plans.AgentError):
        plans.request_plan("local", 7)


@pytest.mark.parametrize("operation,spec", list(plans.ADAPTERS.items()))
def test_all_registered_adapter_previews(monkeypatch, operation, spec):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "operator")
    response = body()
    id_key, fields = spec
    response["data"]["payload"].update(operation=operation, **{id_key: 9},
        changes=[{"field": field, "before": None, "after": "value"} for field in fields])
    monkeypatch.setattr(plans, "_request", lambda *args: response)
    result = plans.request_plan("local", 7)
    assert result["data"]["payload"]["operation"] == operation
    assert len(result["data"]["payload"]["changes"]) == len(fields)
    response["data"]["payload"]["changes"][0]["field"] = "password"
    with pytest.raises(plans.AgentError):
        plans.request_plan("local", 7)


def test_cli_preview_and_agent_denial(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "operator")
    mock = MagicMock(return_value=body())
    monkeypatch.setattr(plans, "_request", mock)
    result = CliRunner().invoke(cli, ["--no-color", "mission", "plan-show", "7"])
    assert result.exit_code == 0, result.output
    assert "PREVIEW" in result.output
    assert "Proposto" in result.output
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "mc_agent_" + "a" * 64)
    with pytest.raises(plans.AgentError):
        plans.request_plan("local", 7)
    assert mock.call_count == 1
