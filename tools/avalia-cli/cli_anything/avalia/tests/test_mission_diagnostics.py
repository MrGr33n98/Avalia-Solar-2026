from unittest.mock import MagicMock

import pytest
from click.testing import CliRunner

from cli_anything.avalia.avalia_cli import cli
from cli_anything.avalia.ui import mission_diagnostics as diag


def test_readiness_never_prints_secret_or_claims_release(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "operator")
    body = {"schema_version": 1, "execution_enabled": False, "production_ready": False,
            "blockers": ["missing_devise_otp_columns"], "missing_tables": [],
            "missing_otp_columns": ["otp_secret"], "flags": {"MISSION_CONTROL_TASKS_ENABLED": False},
            "approver_binding_configured": False, "approver_binding_matches_actor": False,
            "approver_account_exists": False, "approver_otp_required": False, "secret": "hidden"}
    mock = MagicMock(return_value=body)
    monkeypatch.setattr(diag, "_request", mock)
    result = CliRunner().invoke(cli, ["--json", "mission", "readiness"])
    assert result.exit_code == 0, result.output
    assert "hidden" not in result.output
    assert mock.call_args.args[1] == "GET"
    body["production_ready"] = True
    with pytest.raises(diag.AgentError):
        diag.readiness("local")


def test_inventory_filters_without_claiming_parity(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "operator")
    body = {"schema_version": 1, "execution_enabled": False, "inventory_type": "runtime_admin_route_candidates",
            "candidate_count": 2, "verified_action_count": 0, "coverage_percent": None,
            "routes": [{"controller": "admin/companies", "action": "index", "verb": "GET",
                        "path": "/admin/companies", "parity": "unverified"},
                       {"controller": "admin/products", "action": "update", "verb": "PATCH",
                        "path": "/admin/products/:id", "parity": "unverified"}]}
    monkeypatch.setattr(diag, "_request", lambda *args: body)
    result = diag.inventory("local", "products")
    assert result["candidate_count"] == 2
    assert result["matched"] == 1
    assert result["coverage_percent"] is None
    assert result["items"][0]["action"] == "update"


def test_agent_denied_before_network(monkeypatch):
    monkeypatch.setenv("AVALIA_MISSION_OPERATOR_TOKEN", "mc_agent_" + "a" * 64)
    mock = MagicMock()
    monkeypatch.setattr(diag, "_request", mock)
    with pytest.raises(diag.AgentError):
        diag.readiness("local")
    mock.assert_not_called()
