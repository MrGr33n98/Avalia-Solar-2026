"""Unit & CLI contract tests for State-Level Company Onboarding, SEO Curation & Logo Attachment."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, List, Tuple

from click.testing import CliRunner

from cli_anything.avalia.avalia_cli import cli
from cli_anything.avalia.utils.state_onboarding_engine import (
    attach_logos_to_spaces_and_db,
    build_import_sql,
    collect_verified_logos,
    curate_state_dataset,
    detect_image_format,
    parse_list_field,
)

FAKE_PNG = b"\x89PNG\r\n\x1a\n" + (b"\x01\x02\x03\x04" * 150)
FAKE_JPG = b"\xff\xd8\xff\xe0" + (b"\x05\x06\x07\x08" * 150)
FAKE_GENERIC_JPG = b"\xff\xd8\xff\xe0" + (b"\xaa\xbb\xcc\xdd" * 150)


class _DummyBackend:
    def __init__(self, lookup_rows: List[dict[str, Any]]) -> None:
        self.env = "local"
        self._lookup_rows = lookup_rows
        self.executed_sql: List[str] = []

    def _custom_runner(self, _env: str, sql_text: str) -> str:
        self.executed_sql.append(sql_text)
        return "COMMIT"

    def run_sql_json(self, _sql_expr: str) -> Any:
        return self._lookup_rows


def test_parse_list_field_handles_csv_and_json_arrays() -> None:
    assert parse_list_field("Residenciais, Comerciais") == ["Residenciais", "Comerciais"]
    assert parse_list_field('["Residenciais","Rurais","Industriais"]') == [
        "Residenciais",
        "Rurais",
        "Industriais",
    ]
    assert parse_list_field("") == []


def test_curate_state_enriches_seo_protects_national_brands_and_deduplicates() -> None:
    main_rows = [
        {
            "name": "Aldo Solar",
            "slug": "aldo-solar-aquidauana-ms-53023616",
            "description": "Aldo Solar consta em uma base cadastral empresarial de Aquidauana, MS.",
            "website": "",
            "phone": "",
            "whatsapp": "",
            "address": "",
            "city": "Aquidauana",
            "cnpj": "",
            "instagram": "https://www.instagram.com/aldolocal/",
            "project_types": '["Residenciais","Comerciais"]',
            "services_offered": "Instalação,Financiamento",
            "segment": "",
        },
        {
            "name": "Sol Goiano Engenharia",
            "slug": "sol-goiano-goiania-go-11111111",
            "description": "Sol Goiano oferece projetos fotovoltaicos em Goiânia.",
            "website": "solgoiano.com.br",
            "phone": "62999991111",
            "whatsapp": "62999991111",
            "address": "",
            "city": "Goiânia",
            "cnpj": "11111111000199",
            "instagram": "",
            "project_types": "Rurais",
            "services_offered": "O&M",
            "segment": "integrator",
        },
        {
            "name": "Duplicada CNPJ",
            "slug": "duplicada-cnpj",
            "description": "",
            "city": "Goiânia",
            "cnpj": "22222222000188",
        },
    ]
    curadoria_rows = [
        {
            "slug": "aldo-solar-aquidauana-ms-53023616",
            "opening_date": "10/05/2022",
            "neighborhood": "Centro",
            "postal_code": "79200-000",
            "cnae_principal": "4321-5/00",
            "registered_activity": "Instalação e manutenção elétrica",
            "company_size": "Microempresa",
            "phone_registered": "67988887777",
        },
        {
            "slug": "sol-goiano-goiania-go-11111111",
            "opening_date": "01/03/2019",
            "neighborhood": "Setor Bueno",
            "postal_code": "74210-000",
            "cnae_principal": "7112-0/00",
            "registered_activity": "Serviços de engenharia",
            "company_size": "EPP",
            "logo_url": "https://solgoiano.com.br/logo.png",
        },
    ]

    bundle = curate_state_dataset(
        state="GO",
        main_rows=main_rows,
        curadoria_rows=curadoria_rows,
        existing_cnpjs=["22.222.222/0001-88"],
    )

    assert bundle["summary"]["curated_count"] == 2
    assert bundle["summary"]["skipped_count"] == 1
    assert bundle["summary"]["max_seo_title_len"] <= 60
    assert bundle["summary"]["max_meta_description_len"] <= 158
    assert bundle["summary"]["ellipsis_meta_count"] == 0

    aldo = bundle["curated"][0]
    assert aldo["slug"] == "aldo-solar-aquidauana"  # national slug 'aldo-solar' protected
    assert aldo["founded_year"] == 2022
    assert aldo["phone"] == "67988887777"
    assert aldo["cta_primary_type"] == "phone"
    assert set(aldo["category_ids"]) >= {70, 71, 72, 73, 81}
    assert "goiás" in aldo["seo_keywords"]

    sol = bundle["curated"][1]
    assert sol["website"] == "https://solgoiano.com.br"
    assert sol["whatsapp_url"] == "https://wa.me/5562999991111"
    assert sol["cta_primary_type"] == "whatsapp"
    assert set(sol["category_ids"]) >= {70, 71, 74, 80}

    sql = build_import_sql(bundle["curated"])
    assert "BEGIN;" in sql and "COMMIT;" in sql
    assert "ON CONFLICT (slug) DO NOTHING" in sql
    assert "INSERT INTO categories_companies" in sql


def test_collect_verified_logos_validates_format_and_rejects_generic_hashes(tmp_path: Path) -> None:
    assert detect_image_format(FAKE_PNG) == ("png", "image/png")
    assert detect_image_format(FAKE_JPG) == ("jpg", "image/jpeg")
    assert detect_image_format(b"<html>not an image</html>") is None

    def fake_fetcher(url: str, _ua: str, _timeout: int) -> Tuple[int, str, str, bytes]:
        if "curated.png" in url:
            return 200, "image/png", url, FAKE_PNG
        if "instagram.com/good_ig" in url:
            html_body = '<meta property="og:image" content="https://scontent.cdninstagram.com/good.jpg" />'
            return 200, "text/html", url, html_body.encode("utf-8")
        if "good.jpg" in url:
            return 200, "image/jpeg", url, FAKE_JPG
        if "instagram.com/generic_" in url:
            html_body = '<meta property="og:image" content="https://scontent.cdninstagram.com/gen.jpg" />'
            return 200, "text/html", url, html_body.encode("utf-8")
        if "gen.jpg" in url:
            return 200, "image/jpeg", url, FAKE_GENERIC_JPG
        return 404, "text/plain", url, b"not found"

    targets = [
        {"slug": "emp-curated", "name": "Curated", "curated_logo_url": "https://cdn.test/curated.png"},
        {"slug": "emp-good-ig", "name": "Good IG", "instagram": "https://www.instagram.com/good_ig"},
        {"slug": "emp-gen-1", "name": "Gen 1", "instagram": "https://www.instagram.com/generic_1"},
        {"slug": "emp-gen-2", "name": "Gen 2", "instagram": "https://www.instagram.com/generic_2"},
        {"slug": "emp-gen-3", "name": "Gen 3", "instagram": "https://www.instagram.com/generic_3"},
        {"slug": "emp-gen-4", "name": "Gen 4", "instagram": "https://www.instagram.com/generic_4"},
        {"slug": "emp-missing", "name": "Missing", "website": "https://404.test"},
    ]

    res = collect_verified_logos(targets, out_dir=tmp_path, max_workers=1, fetcher=fake_fetcher)
    found_slugs = {item["slug"] for item in res["found"]}
    assert found_slugs == {"emp-curated", "emp-good-ig"}
    assert len(res["rejected_generic"]) == 4
    assert [m["slug"] for m in res["missing"]] == ["emp-missing"]


def test_attach_logos_plan_and_apply(tmp_path: Path) -> None:
    img_path = tmp_path / "emp-a.png"
    img_path.write_bytes(FAKE_PNG)
    img_b = tmp_path / "emp-b.jpg"
    img_b.write_bytes(FAKE_JPG)

    found = [
        {"slug": "emp-a", "file": str(img_path), "filename": "emp-a.png", "content_type": "image/png", "bytes": len(FAKE_PNG), "source": "website_logo_img"},
        {"slug": "emp-b", "file": str(img_b), "filename": "emp-b.jpg", "content_type": "image/jpeg", "bytes": len(FAKE_JPG), "source": "instagram_preview"},
    ]
    backend = _DummyBackend(
        lookup_rows=[
            {"id": 101, "slug": "emp-a", "has_logo": False},
            {"id": 102, "slug": "emp-b", "has_logo": True},
        ]
    )

    uploaded_keys: List[str] = []

    def fake_uploader(key: str, content_bytes: bytes, content_type: str) -> bool:
        uploaded_keys.append(f"{key}:{content_type}:{len(content_bytes)}")
        return True

    plan = attach_logos_to_spaces_and_db(backend=backend, found_logos=found, dry_run=True, uploader=fake_uploader)
    assert plan["applied"] is False
    assert plan["planned_attach"] == 1
    assert plan["skipped_already_attached"] == 1
    assert uploaded_keys == []

    applied = attach_logos_to_spaces_and_db(backend=backend, found_logos=found, dry_run=False, uploader=fake_uploader)
    assert applied["applied"] is True
    assert applied["attached"] == 1
    assert applied["skipped_already_attached"] == 1
    assert len(uploaded_keys) == 1
    assert len(backend.executed_sql) == 1
    assert "active_storage_blobs" in backend.executed_sql[0]
    assert "active_storage_attachments" in backend.executed_sql[0]


def test_cli_curate_state_and_r2_governance(tmp_path: Path) -> None:
    csv_file = tmp_path / "go.csv"
    csv_file.write_text(
        '"name";"slug";"city";"state";"instagram";"website";"phone";"whatsapp";"description"\n'
        '"Cerrado Solar";"cerrado-solar-goiania-go-99999999";"Goiânia";"GO";"https://instagram.com/cerradosolar";"";"62991234567";"62991234567";"Instalação solar em Goiânia."\n',
        encoding="utf-8",
    )
    out_dir = tmp_path / "out"

    runner = CliRunner()
    res = runner.invoke(
        cli,
        [
            "--json",
            "curation",
            "curate-state",
            "--state",
            "GO",
            "--file",
            str(csv_file),
            "--out-dir",
            str(out_dir),
            "--skip-db-dedup",
        ],
    )
    assert res.exit_code == 0, res.output
    payload = json.loads(res.output)
    assert payload["ok"] is True
    assert payload["data"]["summary"]["curated_count"] == 1
    assert (out_dir / "go_curated.csv").exists()
    assert (out_dir / "go_import.sql").exists()
    assert (out_dir / "go_logo_targets.json").exists()

    # R2 governance: --apply without --reason must fail
    res_no_reason = runner.invoke(
        cli,
        ["--json", "curation", "attach-logos", "--state", "GO", "--apply"],
    )
    assert res_no_reason.exit_code != 0

