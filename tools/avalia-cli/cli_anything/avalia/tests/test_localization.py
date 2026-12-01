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
