"""No network, SSH, database or production writes are used by these tests."""
import io
import json
import socket
from email.message import Message
from urllib.error import HTTPError, URLError

import pytest

from cli_anything.avalia.utils.avalia_backend import AvaliaBackend, AvaliaValidationError
from cli_anything.avalia.utils.seo_metadata import (
    attach_gsc, category_proposal, company_proposal, mark_duplicates,
)
from cli_anything.avalia.utils.seo_http import probe_http, inspect_metadata, parse_metadata


@pytest.mark.parametrize("name,description,category,domain", [
    ("Volvo Recharge", "Veículos elétricos", "Mobilidade Elétrica", "electric_vehicles"),
    ("Raízen Power", "Rede de recarga", "Mobilidade Elétrica", "charging_network"),
    ("Zletric", "Operador de recarga", "Mobilidade Elétrica", "charging_network"),
    ("Allego", "Rede de recarga", "Mobilidade Elétrica", "charging_network"),
    ("Ionity", "Charging network", "Mobilidade Elétrica", "charging_network"),
    ("Kempower", "Fabricante de carregadores", "Carregadores Comerciais", "charging_equipment"),
    ("Monta", "Software de recarga", "Mobilidade Elétrica", "charging_software"),
    ("Example Solar", "Instalação fotovoltaica", "Energia Solar", "solar_installation"),
])
def test_semantic_examples_are_synthetic_fixtures(name, description, category, domain):
    row = dict(id=1, name=name, description=description,
               categories=[{"id": 1, "name": category}], city="Curitiba", state="PR")
    result = company_proposal(row)
    assert result["domain"] == domain
    assert result["quality_gate"] == "review_required"
    assert "Curitiba" not in result["generated_seo_title"]
    assert "orçamento" not in result["generated_meta_description"]
    assert "avaliações" not in result["generated_meta_description"]
    if not domain.startswith("solar"):
        assert "Energia Solar" not in result["generated_seo_title"]


def test_no_evidence_does_not_guess_role_or_solar():
    p = company_proposal({"id": 1, "name": "Unknown", "segment": "installer"})
    assert p["domain"] == "unresolved"
    assert p["role_candidates"] == []
    assert "Energia Solar" not in p["generated_seo_title"]


def test_preserve_existing_fields_and_report_conflict():
    row = {"id": 3, "name": "X", "seo_title": "Keep title", "meta_description": "Keep meta",
           "seo_description": "Effective description"}
    p = company_proposal(row)
    assert p["before"] == p["after"]
    assert "description_conflict" in p["review_flags"]
    assert p["rollback"]["restore"] == p["before"]
    assert company_proposal(row)["before_sha256"] == p["before_sha256"]


def test_description_priority():
    p = company_proposal({"id": 4, "name": "X", "seo_description": "Effective"})
    assert p["after"]["meta_description"] == "Effective"
    assert p["after"]["seo_description"] == "Effective"


def test_category_preserves_title_and_exposes_faq_evidence():
    p = category_proposal({"id": 2, "name": "Baterias", "seo_title": "Keep", "faq_questions": ["Qual a capacidade?"]})
    assert p["after"]["seo_title"] == "Keep"
    assert p["quality_gate"] == "review_required"
    assert any(e["field"] == "faq_questions" for e in p["evidence"])


def test_full_manifest_without_writes():
    calls = []
    rows = [{"id": i, "name": "Empresa " + str(i), "description": "Energia solar"}
            for i in range(1, 13)]
    def runner(env, sql):
        calls.append(sql)
        assert env == "prod"
        assert sql.strip().startswith("SELECT")
        assert "UPDATE companies" not in sql
        return json.dumps(rows)
    backend = AvaliaBackend("prod", runner=runner)
    result = backend.seo_autofill_metadata("companies", "test review only", limit=100)
    assert len(calls) == 1
    assert len(result["sample_previews"]) == 10
    assert len(result["manifest"]["proposals"]) == 12
    assert result["records_to_update_count"] == 12
    assert result["publishable_count"] == 0
    assert result["applied"] is False
    assert len(result["manifest_sha256"]) == 64


def test_apply_fails_closed_before_database_access():
    def runner(*args):
        pytest.fail("Blocked legacy apply must not touch the database")
    with pytest.raises(AvaliaValidationError, match="bloqueado"):
        AvaliaBackend("prod", runner=runner).seo_autofill_metadata(
            "companies", "test apply guard", dry_run=False
        )


def test_duplicate_and_exact_gsc_path():
    proposals = [company_proposal({"id": i, "name": "Same", "slug": "same" if i == 1 else "other"})
                 for i in (1, 2)]
    assert mark_duplicates(proposals)["exact"]
    attach_gsc(proposals, [{"keys": ["https://www.avaliasolar.com.br/companies/same", "query"], "clicks": 3}])
    assert proposals[0]["gsc_rows"][0]["clicks"] == 3
    assert not proposals[1]["gsc_rows"]


class FakeResponse:
    status = 200
    headers = Message()
    headers["Content-Type"] = "text/html; charset=utf-8"
    def __enter__(self): return self
    def __exit__(self, *args): return False
    def geturl(self): return "https://example.com/companies/test"
    def read(self, size): return b'<title>Test</title><meta name="description" content="D"><link rel="canonical" href="https://example.com/companies/test">'


class FakeOpener:
    def __init__(self, exc=None): self.exc = exc
    def open(self, req, timeout):
        if self.exc: raise self.exc
        return FakeResponse()


def test_http_success_and_html_inspect():
    assert probe_http("https://example.com", "/api", opener=FakeOpener())["ok"]
    data = inspect_metadata("https://example.com", "/companies/test", opener=FakeOpener())
    assert data["ok"]
    assert data["metadata"]["checks"]["one_nonempty_canonical"]


@pytest.mark.parametrize("code", [404, 503])
def test_http_error_preserves_status(code):
    error = HTTPError("https://example.com/api", code, "error", {}, io.BytesIO())
    result = probe_http("https://example.com", "/api", opener=FakeOpener(error))
    assert result["ok"] is False
    assert result["status_code"] == code


def test_dns_error_and_invalid_path():
    result = probe_http("https://example.com", "/api", opener=FakeOpener(URLError(socket.gaierror())))
    assert result["error"] == "dns_error"
    with pytest.raises(ValueError):
        probe_http("https://example.com", "//external.example", opener=FakeOpener())


def test_metadata_duplicates_and_noindex():
    result = parse_metadata('<title>A</title><title>B</title><meta name="robots" content="noindex,follow">')
    assert not result["checks"]["one_nonempty_title"]
    assert result["checks"]["noindex_in_meta"]


def test_live_url_probe_uses_new_method(monkeypatch):
    backend = AvaliaBackend("local")
    monkeypatch.setattr(backend, "check_http_endpoint", lambda path, timeout: {"ok": "badges" not in path, "status_code": 200 if "badges" not in path else 503})
    result = backend.seo_verify_live_urls()
    assert result["checked_count"] == 4
    assert not result["all_endpoints_healthy"]


def test_combined_launch_apply_fails_before_any_side_effect():
    def runner(*args):
        pytest.fail("Launch plan apply must fail before any database access")
    with pytest.raises(AvaliaValidationError, match="bloqueado antes"):
        AvaliaBackend("prod", runner=runner).founder_execute_launch_plan(
            "test launch guard", dry_run=False
        )


def test_gsc_optional_query_is_attached_without_inventing_traffic(monkeypatch):
    backend = AvaliaBackend("prod", runner=lambda env, sql: json.dumps([
        {"id": 1, "name": "Example", "slug": "example", "description": "Energia solar"}
    ]))
    monkeypatch.setattr(backend, "_gsc_date_window", lambda days: ("2026-11-01", "2026-11-28", "", ""))
    def query(site_url, start, end, dimensions, row_limit):
        assert dimensions == ["page", "query"]
        return [{"keys": ["https://www.avaliasolar.com.br/companies/example", "energia solar"],
                 "clicks": 2, "impressions": 30, "ctr": 2 / 30, "position": 7}]
    monkeypatch.setattr(backend, "_gsc_search_analytics", query)
    result = backend.seo_autofill_metadata("companies", "test gsc integration", with_gsc=True)
    assert result["manifest"]["gsc"]["status"] == "queried"
    assert result["manifest"]["proposals"][0]["gsc_rows"][0]["clicks"] == 2


def test_gsc_unavailable_is_reported(monkeypatch):
    backend = AvaliaBackend("prod", runner=lambda env, sql: "[]")
    def fail(*args, **kwargs):
        raise RuntimeError("credential unavailable")
    monkeypatch.setattr(backend, "_gsc_search_analytics", fail)
    result = backend.seo_autofill_metadata("companies", "test gsc unavailable", with_gsc=True)
    assert result["manifest"]["gsc"]["status"] == "unavailable"
    assert result["publishable_count"] == 0
