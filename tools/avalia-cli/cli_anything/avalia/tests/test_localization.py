import pytest

from cli_anything.avalia.modules.localization import coverage_sql


def test_coverage_uses_current_source_digest_and_public_status():
    sql = coverage_sql("products", "en")
    assert "source_digest" in sql
    assert "e.status = 'published'" in sql
    assert "src.status = 'active'" in sql
    assert "e.locale = 'en'" in sql
    assert "sha256" in sql
    assert "src.sku" not in sql


@pytest.mark.parametrize("resource,locale", [("users", "en"), ("products", "';DROP TABLE products;--")])
def test_coverage_rejects_untrusted_identifiers(resource, locale):
    with pytest.raises(ValueError):
        coverage_sql(resource, locale)


def test_article_coverage_requires_published_date():
    sql = coverage_sql("articles", "zh-CN")
    assert "src.status = 'published'" in sql
    assert "src.published_at <= CURRENT_TIMESTAMP" in sql
    assert "src.content" not in sql


def test_company_coverage_does_not_include_private_fields():
    sql = coverage_sql("companies", "es")
    assert "src.description" in sql
    assert "src.status = 'active'" in sql
    assert "src.email" not in sql
    assert "src.cnpj" not in sql


def test_cli_import_and_registration():
    from click.testing import CliRunner
    from cli_anything.avalia.avalia_cli import cli

    result = CliRunner().invoke(cli, ["i18n", "--help"])
    assert result.exit_code == 0, result.output
    for command in ("locales", "status", "coverage", "audit", "queue", "attempts", "inspect", "generate", "batch", "publish", "revoke", "import", "revise", "history", "costs"):
        assert command in result.output


def test_publish_defaults_to_dry_run(monkeypatch):
    from click.testing import CliRunner
    from cli_anything.avalia.avalia_cli import cli
    from cli_anything.avalia.modules import localization

    calls = []
    def fake(env, payload):
        calls.append(payload)
        return {"action": payload["action"], "applied": payload["apply"]}
    monkeypatch.setattr(localization, "operator_call", fake)
    result = CliRunner().invoke(cli, ["--json", "i18n", "publish", "42"])
    assert result.exit_code == 0, result.output
    assert calls[0]["apply"] is False
    denied = CliRunner().invoke(cli, ["--json", "i18n", "publish", "42", "--apply"])
    assert denied.exit_code == 2
    assert len(calls) == 1


def test_transport_never_embeds_payload_in_shell(monkeypatch):
    import json
    from types import SimpleNamespace
    from cli_anything.avalia.modules import localization_transport as transport

    def fake(command, **kwargs):
        assert "unsafe; command" not in " ".join(command)
        assert json.loads(kwargs["input"])["reason"] == "unsafe; command"
        return SimpleNamespace(returncode=0, stdout='I18N_RESULT={"action":"publish","applied":false}')
    monkeypatch.setattr(transport.subprocess, "run", fake)
    assert transport.operator_call("prod", {"action": "publish", "reason": "unsafe; command"})["applied"] is False


def test_revise_uses_file_and_dry_run(tmp_path, monkeypatch):
    from click.testing import CliRunner
    from cli_anything.avalia.avalia_cli import cli
    from cli_anything.avalia.modules import localization
    path = tmp_path / "translation.txt"
    path.write_text("Rated power 10 kW", encoding="utf-8")
    calls = []
    def fake(env, payload):
        calls.append(payload)
        return {"action": "revise", "applied": False}
    monkeypatch.setattr(localization, "operator_call", fake)
    result = CliRunner().invoke(cli, ["--json", "i18n", "revise", "42", "--file", str(path)])
    assert result.exit_code == 0, result.output
    assert calls[0]["text"] == "Rated power 10 kW"
    assert calls[0]["apply"] is False
    path.write_bytes(b"x" * 4001)
    result = CliRunner().invoke(cli, ["--json", "i18n", "revise", "42", "--file", str(path)])
    assert result.exit_code != 0
    assert len(calls) == 1


@pytest.mark.parametrize("args,expected", [
    (["i18n", "readiness"], {"action": "readiness", "apply": False}),
    (["i18n", "inventory", "--type", "CompanyService", "--locale", "en", "--after-id", "42", "--limit", "10"],
     {"action": "inventory", "apply": False, "type": "CompanyService", "locale": "en", "after_id": 42, "limit": 10}),
])
def test_operational_commands_are_read_only(monkeypatch, args, expected):
    from click.testing import CliRunner
    from cli_anything.avalia.avalia_cli import cli
    from cli_anything.avalia.modules import localization

    calls = []
    def fake(env, payload):
        calls.append(payload)
        return {"action": payload["action"], "applied": False}
    monkeypatch.setattr(localization, "operator_call", fake)
    result = CliRunner().invoke(cli, ["--json", *args])
    assert result.exit_code == 0, result.output
    assert calls == [expected]
    denied = CliRunner().invoke(cli, ["--json", *args, "--apply"])
    assert denied.exit_code != 0
    assert calls == [expected]
