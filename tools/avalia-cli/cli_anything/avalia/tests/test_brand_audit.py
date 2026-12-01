"""Synthetic regression fixtures; no database, HTTP, GSC or production writes."""
from click.testing import CliRunner
from cli_anything.avalia.avalia_cli import cli
from cli_anything.avalia.utils import brand_audit as audit


def fixture():
    return {"status": 200, "valid": True, "objects": [
        {"@type": "LocalBusiness", "@id": "example#business",
         "address": {"streetAddress": "Avenida Exemplo, Barueri - SP, CEP 06473-073",
                     "addressLocality": "Florianópolis", "addressRegion": "SC"},
         "geo": {"latitude": -27.59, "longitude": -48.54},
         "priceRange": "$$", "aggregateRating": {"ratingValue": 3.7, "reviewCount": 1},
         "review": [{"reviewBody": "teste 123 - exemplo", "author": {"name": "private"}}]},
        {"@type": "FAQPage", "mainEntity": [
            {"name": "É confiável e verificada?", "acceptedAnswer": {"text": "Avaliações reais de clientes auditados."}},
            {"name": "O que oferece?", "acceptedAnswer": {"text": "Atua com A empresa fabricante.."}},
            {"name": "Como solicitar?", "acceptedAnswer": {"text": "Garantindo atendimento rápido."}},
        ]},
    ]}


def test_schema_detects_signals_without_exporting_author():
    result = audit.audit_schema(fixture())
    codes = {f["code"] for f in result["findings"]}
    assert {"ADDRESS_UF_CONFLICT", "REVIEW_TEST_MARKER", "FAQ_CONCATENATION_REVIEW",
            "FAQ_CLAIM_EVIDENCE_REQUIRED", "PRICE_RANGE_EVIDENCE_REQUIRED"} <= codes
    assert result["certification"] == "BLOCKED"
    assert "private" not in str(result)


def test_non_200_is_blocked_and_no_editorial_result():
    result = audit.audit_schema({"status": 404, "valid": True})
    assert result["certification"] == "BLOCKED"
    assert not result["findings"]


def test_clean_is_review_required_not_certified():
    result = audit.audit_schema({"status": 200, "valid": True, "objects": [{"@type": "Organization"}]})
    assert result["certification"] == "REVIEW_REQUIRED"


def test_scope_and_graph():
    f = fixture()
    f["objects"] = [{"@graph": f["objects"]}]
    result = audit.audit_schema(f, "rating")
    assert {x["code"] for x in result["findings"]} == {"REVIEW_TEST_MARKER", "AGGREGATE_RATING_PROVENANCE_REQUIRED"}


def test_address_consistency():
    assert not audit.address_findings("Rua Exemplo, Florianópolis - SC", "Florianópolis", "SC", -27.5, -48.5)
    assert audit.address_findings("Rua Exemplo", "Cidade", "SC", -27.5, None)[0]["code"] == "PARTIAL_COORDINATES"
    assert audit.company_url({"id": 944, "slug": "goodwe-brasil"}).endswith("/companies/goodwe-brasil")


class Fake:
    def __init__(self): self.calls = []
    def run_sql_json(self, sql):
        assert sql.strip().startswith("SELECT")
        self.calls.append(sql)
        return [{"id": 944, "name": "Example", "slug": "example", "address": "Barueri - SP", "city": "Florianópolis", "state": "SC"}]
    def gsc_inspect_url(self, url):
        self.calls.append(url)
        return {"verdict": "NEUTRAL", "coverage_state": "Detected"}
    def seo_structured_data(self, url): return fixture()
    def seo_page_audit(self, url): return {"grade": "PASS", "score": 100}


def test_read_only_inventory_and_index_inspection():
    backend = Fake()
    assert audit.address_audit(backend, company_id=944)["candidate_count"] == 1
    assert audit.index_queue(backend)["submitted"] is False
    data = audit.index_coverage(backend, company_id=944)
    assert data["inspected"] == 1
    assert data["counts"] == {"review_required": 1}
    assert audit.brand_certification(backend, audit.BASE+"/companies/example", True)["certification"] == "BLOCKED"


def test_stop_on_gsc_failure():
    backend = Fake()
    def fail(url): raise RuntimeError("quota")
    backend.gsc_inspect_url = fail
    result = audit.index_coverage(backend)
    assert result["inspected"] == 0
    assert result["remaining"] == 1
    assert result["stopped_on_error"] == "RuntimeError"


def test_review_query_is_read_only():
    b = Fake()
    audit.test_review_audit(b, company_id=944)
    assert "r.status = 1" in b.calls[0]
    assert "user_id" not in b.calls[0]


def test_all_eleven_commands_registered():
    expected = {"seo": ["schema-audit", "schema-geo-audit", "schema-rating-audit", "schema-entity-audit",
                        "schema-claims-audit", "faq-quality", "brand-certification", "index-queue", "index-coverage"],
                "company": ["address-consistency"], "reputation": ["detect-test-reviews"]}
    for group, commands in expected.items():
        for command in commands:
            assert command in cli.commands[group].commands
            result = CliRunner().invoke(cli, [group, command, "--help"])
            assert result.exit_code == 0, result.output
