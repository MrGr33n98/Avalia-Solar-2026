"""Mission Control deve ser somente leitura e honesto sobre dados indisponíveis."""
import json

from click.testing import CliRunner

from cli_anything.avalia.avalia_cli import cli
from cli_anything.avalia.ui.mission import snapshot
from cli_anything.avalia.utils.avalia_backend import AvaliaBackend


def test_offline_does_not_call_backend(monkeypatch):
    def forbidden(*args, **kwargs):
        raise AssertionError("backend não deve ser chamado")
    monkeypatch.setattr(AvaliaBackend, "founder_briefing", forbidden)
    for command in ("dashboard", "kanban", "open"):
        result = CliRunner().invoke(cli, ["--json", "mission", command])
        assert result.exit_code == 0, result.output
        data = json.loads(result.output)["data"]
        assert data["source"] == "offline"
        assert all(c["count"] is None and c["state"] == "unknown" for c in data["queues"])
        assert data["mutation_enabled"] is False
        assert data["human_approval_engine"] == "not_implemented"


def test_live_uses_existing_read_only_briefing(monkeypatch):
    monkeypatch.setattr(AvaliaBackend, "founder_briefing",
                        lambda self: {"queues": {"pending_claims": 3, "pending_reviews": 0}})
    result = CliRunner().invoke(cli, ["--json", "mission", "kanban", "--live"])
    assert result.exit_code == 0, result.output
    data = json.loads(result.output)["data"]
    assert data["source"] == "founder.briefing"
    assert [(c["state"], c["count"]) for c in data["queues"]] == [
        ("pending", 3), ("empty", 0), ("unknown", None)]


def test_live_error_is_redacted(monkeypatch):
    def fail(self):
        raise RuntimeError("sensitive-internal-detail")
    monkeypatch.setattr(AvaliaBackend, "founder_briefing", fail)
    result = CliRunner().invoke(cli, ["mission", "kanban", "--live"])
    assert result.exit_code != 0
    assert "sensitive-internal-detail" not in result.output


def test_command_inventory_is_not_authorization():
    result = CliRunner().invoke(cli, ["--json", "mission", "commands", "--query", "products", "--limit", "10"])
    assert result.exit_code == 0, result.output
    data = json.loads(result.output)["data"]
    assert data["items"]
    assert len(data["items"]) <= 10
    assert data["authorization"] == "not_evaluated"
    assert all(item["agent_authorized"] is False for item in data["items"])


def test_narrow_and_plain_rendering(monkeypatch):
    monkeypatch.setenv("COLUMNS", "80")
    result = CliRunner().invoke(cli, ["--no-color", "mission", "kanban"])
    assert result.exit_code == 0, result.output
    assert "MISSION CONTROL" in result.output
    assert "NÃO CONSULTADO" in result.output
    assert "\x1b[" not in result.output


def test_invalid_count_does_not_become_zero():
    data = snapshot(cli, "local", {"queues": {"pending_claims": True, "pending_reviews": -1}})
    assert all(c["count"] is None for c in data["queues"])
