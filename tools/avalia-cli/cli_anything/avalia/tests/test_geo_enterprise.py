"""Wave 6 Certification Tests — Official Geo Engine, Wave 1 Safety Fixes & 11 `avalia geo` CLI commands."""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

from click.testing import CliRunner

from cli_anything.avalia.avalia_cli import cli
from cli_anything.avalia.modules.governance import _collect_all_tools
from cli_anything.avalia.utils.avalia_backend import AvaliaBackend
from cli_anything.avalia.utils.geo_engine import (
    PRECISION_LEVELS,
    classify_company_geo,
    haversine_km,
    lookup_ibge_municipality,
    save_rollback_manifest,
)


def test_ibge_official_municipality_never_uses_contaminated_average() -> None:
    fln = lookup_ibge_municipality("Florianópolis", "SC")
    assert fln is not None
    assert fln["ibge_code"] == "4205407"
    assert fln["precision"] == "municipality"
    assert fln["source"] == "ibge_official_municipality"
    # Official Florianópolis is ~-27.595, -48.548 (NOT contaminated -26.042, -48.384!)
    assert abs(fln["latitude"] - (-27.595378)) < 0.01
    assert abs(fln["longitude"] - (-48.548050)) < 0.01

    sj = lookup_ibge_municipality("São José", "SC")
    assert sj is not None
    assert sj["ibge_code"] == "4216602"
    assert sj["precision"] == "municipality"


def test_classify_catches_real_prod_anomalies_and_preserves_international() -> None:
    # 1. NeoCharge: lat == lng
    neo = classify_company_geo({"id": 366, "name": "NeoCharge", "city": "Florianópolis", "state": "SC", "latitude": -23.561414, "longitude": -23.561414})
    assert "duplicated_lat_equals_lng" in neo["issues"]
    assert neo["suggested_fix"]["source"] == "ibge_official_municipality"
    assert neo["is_international"] is False

    # 2. Grupo Lethan: swapped lat/lng
    lethan = classify_company_geo({"id": 989, "name": "Grupo Lethan", "city": "Cuiabá", "state": "MT", "latitude": -56.115, "longitude": -15.575})
    assert "swapped_lat_lng" in lethan["issues"]
    assert lethan["suggested_fix"]["latitude"] == -15.575
    assert lethan["suggested_fix"]["longitude"] == -56.115

    # 3. GoodWe Brasil: Barueri/SP coords labeled Florianópolis/SC
    goodwe = classify_company_geo({"id": 944, "name": "GoodWe Brasil", "city": "Florianópolis", "state": "SC", "latitude": -23.4889, "longitude": -46.8461})
    assert any("coords_outside_declared_state_bbox:SC" in i for i in goodwe["issues"])

    # 4. WEG: Jaraguá do Sul coords labeled Florianópolis/SC (>65km)
    weg = classify_company_geo({"id": 372, "name": "WEG", "city": "Florianópolis", "state": "SC", "latitude": -26.4673, "longitude": -49.0396})
    assert any("coords_far_from_declared_municipality" in i for i in weg["issues"])

    # 5. Ionity (AL=Germany) & Etrel (ES=Slovenia): international preserved + UF collision flagged
    ionity = classify_company_geo({"id": 23, "name": "Ionity", "city": "", "state": "AL", "latitude": 49.779352, "longitude": 10.246493})
    assert ionity["is_international"] is True
    assert ionity["country_code"] == "DE"
    assert any("international_uf_collision" in i for i in ionity["issues"])

    etrel = classify_company_geo({"id": 31, "name": "Etrel", "city": "", "state": "ES", "latitude": 45.981815, "longitude": 14.568325})
    assert etrel["is_international"] is True
    assert etrel["country_code"] == "SI"


def test_wave1_legacy_commands_never_auto_deactivate_or_use_state_centroids() -> None:
    backend = AvaliaBackend(env="local")

    # c.1: autofill-coords never resolves unknown city via state centroid
    mock_missing = [
        {"id": 1137, "name": "Kaju Energia Solar", "city": "Florianópolis", "state": "SC", "updated_at": "2026-11-30T10:00:00"},
        {"id": 9999, "name": "Cidade Desconhecida Solar", "city": "MunicipioInexistente", "state": "SC", "updated_at": "2026-11-30T10:00:00"},
    ]
    with patch.object(backend, "run_sql_json", return_value=mock_missing):
        res = backend.company_autofill_coords(reason="Teste unitario oficial IBGE", dry_run=True)
    assert res["resolvable_companies_count"] == 1
    assert res["unresolved_companies_count"] == 1
    assert res["sample_resolutions"][0]["source"] == "ibge_official_municipality"
    assert res["sample_resolutions"][0]["precision"] == "municipality"

    # c.2: fix-corrupted-coords NEVER quarantines international companies
    mock_coords = [
        {"id": 22, "name": "Allego", "city": "", "state": "HO", "latitude": 51.96729, "longitude": 5.939751, "updated_at": "2026-11-30T10:00:00"},
        {"id": 989, "name": "Grupo Lethan", "city": "Cuiabá", "state": "MT", "latitude": -56.115, "longitude": -15.575, "updated_at": "2026-11-30T10:00:00"},
    ]
    with patch.object(backend, "run_sql_json", return_value=mock_coords):
        res_fix = backend.company_fix_corrupted_coords(reason="Teste zero desativacao internacional", quarantine_outside_brazil=True, dry_run=True)
    assert res_fix["foreign_quarantined_count"] == 0
    assert res_fix["international_preserved_count"] == 1
    assert res_fix["coords_fixed_count"] == 1

    # c.3: resolve-invalid-ufs NEVER deactivates
    mock_ufs = [{"id": 22, "name": "Allego", "city": "", "state": "HO", "status": "active", "website": "https://allego.eu", "latitude": 51.9, "longitude": 5.9}]
    with patch.object(backend, "run_sql_json", return_value=mock_ufs):
        res_uf = backend.curation_resolve_invalid_ufs(reason="Teste zero desativacao UF", quarantine_foreign=True, dry_run=False)
    assert res_uf["auto_deactivated_count"] == 0
    assert res_uf["applied"] is False


def test_all_11_geo_commands_registered_and_rollback_manifest_verifiable(tmp_path: Path, monkeypatch) -> None:
    tools = {t["id"] for t in _collect_all_tools(cli)}
    expected = [
        "geo.audit", "geo.validate", "geo.research", "geo.geocode", "geo.reverse",
        "geo.precision-audit", "geo.international-audit", "geo.map-audit",
        "geo.export", "geo.import", "geo.certification",
    ]
    missing = [e for e in expected if e not in tools]
    assert not missing, f"Missing geo CLI commands: {missing}"
    assert len(PRECISION_LEVELS) == 8
    assert haversine_km(-27.595378, -48.548050, -26.4673, -49.0396) > 120.0

    monkeypatch.setenv("XDG_CACHE_HOME", str(tmp_path))
    mpath = save_rollback_manifest("geo.test", [{"id": 1, "before": {"latitude": None}}])
    data = json.loads(Path(mpath).read_text(encoding="utf-8"))
    assert data["records_count"] == 1
    assert data["action"] == "geo.test"

    runner = CliRunner()
    res = runner.invoke(cli, ["geo"])
    assert res.exit_code == 0
    assert "certification" in res.output
