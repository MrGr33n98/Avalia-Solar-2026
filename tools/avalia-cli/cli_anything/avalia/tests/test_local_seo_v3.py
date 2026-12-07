"""Tests for SEO Engine V3 local programmatic audit and sitemap drift commands."""

from __future__ import annotations

from cli_anything.avalia.modules.local_seo_v3 import (
    build_local_audit_payload,
    compute_local_quality_score,
    compute_sitemap_drift,
    is_city_indexable,
    publication_tier,
)


def test_quality_score_and_tiers() -> None:
    assert is_city_indexable(1, 1) is False
    assert is_city_indexable(2, 0) is False
    assert is_city_indexable(2, 1) is True
    assert is_city_indexable(3, 0) is True

    gold = compute_local_quality_score(total_count=12, verified_count=4, installers_count=10, reviews_count=8)
    assert gold == 10
    assert publication_tier(True, gold) == "gold"

    bronze = compute_local_quality_score(total_count=3, verified_count=0, installers_count=3, reviews_count=0)
    assert bronze == 4
    assert publication_tier(True, bronze) == "bronze"


def test_build_local_audit_detects_pollution_and_doorways() -> None:
    rows = [
        {
            "state": "SC",
            "city": "Florianópolis",
            "solar_total": 45,
            "installers_count": 38,
            "verified_count": 3,
            "reviews_count": 12,
            "excluded_segment_count": 4,
        },
        {
            "state": "SP",
            "city": "Cidade Unica",
            "solar_total": 1,
            "installers_count": 1,
            "verified_count": 0,
            "reviews_count": 0,
            "excluded_segment_count": 0,
        },
    ]

    result = build_local_audit_payload(rows, min_companies=2)

    assert result["eligible_cities_count"] == 1
    assert result["ineligible_doorway_cities"] == 1
    assert result["segment_pollution_cities_count"] == 1
    assert result["top_eligible_cities"][0]["path"] == "/companies/energia-solar/sc/florianopolis"
    assert result["top_eligible_cities"][0]["publication_tier"] == "gold"


def test_compute_sitemap_drift_reports_missing_and_stale_urls() -> None:
    expected = [
        "/companies/energia-solar/sp",
        "/companies/energia-solar/sp/sao-paulo",
        "/companies/energia-solar/sp/campinas",
    ]
    live = [
        "/companies/energia-solar/sp",
        "/companies/energia-solar/sp/sao-paulo",
        "/companies/energia-solar/ac/rio-branco",
    ]

    drift = compute_sitemap_drift(expected, live)

    assert drift["matched_paths"] == 2
    assert drift["missing_from_sitemap_count"] == 1
    assert drift["missing_sample"] == ["/companies/energia-solar/sp/campinas"]
    assert drift["stale_in_sitemap_count"] == 1
    assert drift["stale_sample"] == ["/companies/energia-solar/ac/rio-branco"]
    assert drift["parity_pct"] == 66.67
