"""Local Programmatic SEO V3 Governance & Sitemap Drift Audit CLI commands.

Commands registered under `avalia seo`:
- `avalia seo local-audit`   [R0] — Audits all-Brazil municipal coverage, quality tiers & segment pollution.
- `avalia seo sitemap-drift` [R0] — Measures API-vs-Sitemap eligibility parity against live sitemap feed.
"""

from __future__ import annotations

import json
import re
import unicodedata
import urllib.request
from typing import Any, Callable, Dict, List, Optional

import click

from cli_anything.avalia.modules.db_helpers import sql_literal


SOLAR_DELIVERY_SEGMENTS = ("installer", "integrator")
SOLAR_EXCLUDED_SEGMENTS = ("mobility", "finance")
VALID_BR_UFS = frozenset({
    "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
    "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
})


def is_valid_br_uf(state: Optional[str]) -> bool:
    return str(state or "").strip().upper() in VALID_BR_UFS


def slugify_city(name: str) -> str:
    raw = unicodedata.normalize("NFKD", name or "").encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", "-", raw.lower()).strip("-")


def compute_local_quality_score(
    total_count: int,
    verified_count: int,
    installers_count: int,
    reviews_count: int,
) -> int:
    if total_count <= 0:
        return 0

    score = 0
    if total_count >= 10:
        score += 4
    elif total_count >= 5:
        score += 3
    elif total_count >= 3:
        score += 2
    else:
        score += 1

    ratio = installers_count / float(total_count)
    if ratio >= 0.7:
        score += 2
    elif ratio >= 0.3:
        score += 1

    if verified_count >= 3:
        score += 2
    elif verified_count >= 1:
        score += 1

    if reviews_count >= 5:
        score += 2
    elif reviews_count >= 1:
        score += 1

    return min(score, 10)


def is_city_indexable(total_count: int, verified_count: int) -> bool:
    if total_count < 2:
        return False
    if verified_count <= 0 and total_count < 3:
        return False
    return True


def publication_tier(indexable: bool, score: int) -> str:
    if not indexable:
        return "ineligible"
    if score >= 8:
        return "gold"
    if score >= 5:
        return "silver"
    return "bronze"


def fetch_sitemap_paths(api_url: str, timeout: int = 15) -> List[str]:
    endpoint = api_url.rstrip("/") + "/api/v1/sitemaps/local_solar_pages"
    req = urllib.request.Request(endpoint, headers={"Accept": "application/json", "User-Agent": "AvaliaCLI/0.15"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    rows = payload.get("data", []) if isinstance(payload, dict) else []
    return [str(item.get("path")) for item in rows if isinstance(item, dict) and item.get("path")]


def build_local_audit_payload(
    rows: List[Dict[str, Any]],
    *,
    state_filter: Optional[str] = None,
    min_companies: int = 3,
    limit: int = 30,
) -> Dict[str, Any]:
    eligible: List[Dict[str, Any]] = []
    ineligible_doorway = 0
    tiers = {"gold": 0, "silver": 0, "bronze": 0, "ineligible": 0}
    polluted_cities: List[Dict[str, Any]] = []

    for row in rows:
        uf = str(row.get("state") or "").strip().upper()
        city = str(row.get("city") or "").strip()
        if not uf or not city:
            continue
        if state_filter and uf != state_filter.strip().upper():
            continue

        solar_total = int(row.get("solar_total") or 0)
        verified_count = int(row.get("verified_count") or 0)
        installers_count = int(row.get("installers_count") or 0)
        reviews_count = int(row.get("reviews_count") or 0)
        excluded_count = int(row.get("excluded_segment_count") or 0)

        if excluded_count > 0:
            polluted_cities.append(
                {
                    "state": uf,
                    "city": city,
                    "excluded_segment_count": excluded_count,
                    "solar_total": solar_total,
                }
            )

        indexable = is_city_indexable(solar_total, verified_count)
        score = compute_local_quality_score(solar_total, verified_count, installers_count, reviews_count)
        tier = publication_tier(indexable, score)
        tiers[tier] += 1

        if indexable and solar_total >= min_companies:
            eligible.append(
                {
                    "state": uf,
                    "city": city,
                    "path": f"/companies/energia-solar/{uf.lower()}/{slugify_city(city)}",
                    "solar_total": solar_total,
                    "installers_count": installers_count,
                    "verified_count": verified_count,
                    "reviews_count": reviews_count,
                    "quality_score": score,
                    "publication_tier": tier,
                }
            )
        elif not indexable:
            ineligible_doorway += 1

    eligible.sort(key=lambda item: (-item["quality_score"], -item["installers_count"], -item["solar_total"], item["city"]))
    polluted_cities.sort(key=lambda item: (-item["excluded_segment_count"], item["city"]))

    return {
        "state_filter": state_filter.upper() if state_filter else None,
        "min_companies": min_companies,
        "total_cities_evaluated": len(rows),
        "eligible_cities_count": len(eligible),
        "ineligible_doorway_cities": ineligible_doorway,
        "tiers": tiers,
        "segment_pollution_cities_count": len(polluted_cities),
        "top_polluted_cities": polluted_cities[:15],
        "top_eligible_cities": eligible[:limit],
    }


def compute_sitemap_drift(eligible_paths: List[str], live_sitemap_paths: List[str]) -> Dict[str, Any]:
    expected_set = set(eligible_paths)
    live_set = set(live_sitemap_paths)
    missing = sorted(expected_set - live_set)
    stale = sorted(live_set - expected_set)
    matched = len(expected_set & live_set)
    parity_pct = round((matched / len(expected_set)) * 100.0, 2) if expected_set else 100.0

    return {
        "expected_eligible_paths": len(expected_set),
        "live_sitemap_paths": len(live_set),
        "matched_paths": matched,
        "missing_from_sitemap_count": len(missing),
        "stale_in_sitemap_count": len(stale),
        "parity_pct": parity_pct,
        "missing_sample": missing[:25],
        "stale_sample": stale[:25],
    }


def register_local_seo_v3_module(
    *,
    seo_group: click.Group,
    pass_ctx: Callable[..., Any],
    execute_command: Callable[..., None],
) -> None:
    """Register SEO Engine V3 local programmatic audit & drift commands under `avalia seo`."""

    @seo_group.command("local-audit")
    @click.option("--state", default=None, help="Filtrar por UF (ex: SP, SC, MS).")
    @click.option("--min-companies", type=int, default=2, show_default=True, help="Mínimo de empresas para listar.")
    @click.option("--limit", type=int, default=30, show_default=True, help="Máximo de cidades no ranking de saída.")
    @pass_ctx
    def seo_local_audit_cmd(ctx: Any, state: Optional[str], min_companies: int, limit: int) -> None:
        """[R0] Audita cobertura municipal, score de publicação e poluição de segmentos (SEO Engine V3)."""

        def run() -> Dict[str, Any]:
            where_uf = f"AND UPPER(state) = {sql_literal(state.strip().upper())}" if state else ""
            sql = f"""
            SELECT COALESCE(json_agg(t), '[]'::json) FROM (
              SELECT
                UPPER(TRIM(state)) AS state,
                TRIM(city) AS city,
                COUNT(*) FILTER (WHERE segment IS NULL OR segment NOT IN ('mobility', 'finance')) AS solar_total,
                COUNT(*) FILTER (WHERE segment IN ('installer', 'integrator')) AS installers_count,
                COUNT(*) FILTER (WHERE verified = TRUE AND (segment IS NULL OR segment NOT IN ('mobility', 'finance'))) AS verified_count,
                COALESCE(SUM(CASE WHEN segment IS NULL OR segment NOT IN ('mobility', 'finance') THEN COALESCE(rating_count, 0) ELSE 0 END), 0) AS reviews_count,
                COUNT(*) FILTER (WHERE segment IN ('mobility', 'finance')) AS excluded_segment_count
              FROM companies
              WHERE status = 'active'
                AND state IS NOT NULL AND TRIM(state) != ''
                AND city IS NOT NULL AND TRIM(city) != ''
                {where_uf}
              GROUP BY 1, 2
            ) t
            """
            rows = ctx.backend.run_sql_json(sql)
            return build_local_audit_payload(
                rows if isinstance(rows, list) else [],
                state_filter=state,
                min_companies=min_companies,
                limit=limit,
            )

        def render(data: Dict[str, Any], skin: Any) -> None:
            skin.section("SEO Engine V3 — Auditoria Programática Local")
            skin.status("Cidades avaliadas", str(data["total_cities_evaluated"]))
            skin.status("Cidades elegíveis", str(data["eligible_cities_count"]))
            skin.status("Doorways bloqueadas", str(data["ineligible_doorway_cities"]))
            skin.status("Cidades com poluição mobility/finance", str(data["segment_pollution_cities_count"]))
            skin.status("Tiers", json.dumps(data["tiers"], ensure_ascii=False))

        execute_command(ctx, "seo.local-audit", "R0", run, render, dry_run=False)

    @seo_group.command("sitemap-drift")
    @click.option("--api-url", default="https://api.avaliasolar.com.br", show_default=True, help="URL base da API.")
    @pass_ctx
    def seo_sitemap_drift_cmd(ctx: Any, api_url: str) -> None:
        """[R0] Compara elegibilidade real no banco contra o sitemap /api/v1/sitemaps/local_solar_pages."""

        def run() -> Dict[str, Any]:
            sql = """
            SELECT COALESCE(json_agg(t), '[]'::json) FROM (
              SELECT
                UPPER(TRIM(c.state)) AS state,
                TRIM(c.city) AS city,
                COUNT(*) FILTER (WHERE c.segment IS NULL OR c.segment NOT IN ('mobility', 'finance')) AS solar_total,
                COUNT(*) FILTER (WHERE c.verified = TRUE AND (c.segment IS NULL OR c.segment NOT IN ('mobility', 'finance'))) AS verified_count
              FROM companies c
              WHERE c.status = 'active'
                AND c.state IS NOT NULL AND TRIM(c.state) != ''
                AND c.city IS NOT NULL AND TRIM(c.city) != ''
                AND EXISTS (
                  SELECT 1
                  FROM categories_companies cc
                  JOIN categories cat ON cat.id = cc.category_id
                  LEFT JOIN categories parent ON parent.id = cat.parent_id
                  WHERE cc.company_id = c.id
                    AND cat.status = 'active'
                    AND (cat.seo_url = 'energia-solar' OR parent.seo_url = 'energia-solar')
                )
              GROUP BY 1, 2
            ) t
            """
            rows = ctx.backend.run_sql_json(sql)
            row_list = rows if isinstance(rows, list) else []

            eligible_paths: List[str] = []
            eligible_states = set()
            for r in row_list:
                uf = str(r.get("state") or "").strip().upper()
                city = str(r.get("city") or "").strip()
                total = int(r.get("solar_total") or 0)
                verified = int(r.get("verified_count") or 0)
                if not is_valid_br_uf(uf) or total <= 0:
                    continue
                eligible_states.add(uf)
                if city and is_city_indexable(total, verified):
                    eligible_paths.append(f"/companies/energia-solar/{uf.lower()}/{slugify_city(city)}")

            cov_sql = """
            SELECT COALESCE(json_agg(t), '[]'::json) FROM (
              SELECT DISTINCT UPPER(TRIM(token)) AS uf
              FROM companies c,
                   LATERAL unnest(regexp_split_to_array(COALESCE(c.coverage_states, ''), '[,;|/]+')) AS token
              WHERE c.status = 'active'
                AND (c.segment IS NULL OR c.segment NOT IN ('mobility', 'finance'))
                AND EXISTS (
                  SELECT 1
                  FROM categories_companies cc
                  JOIN categories cat ON cat.id = cc.category_id
                  LEFT JOIN categories parent ON parent.id = cat.parent_id
                  WHERE cc.company_id = c.id
                    AND cat.status = 'active'
                    AND (cat.seo_url = 'energia-solar' OR parent.seo_url = 'energia-solar')
                )
            ) t
            """
            cov_rows = ctx.backend.run_sql_json(cov_sql)
            for cr in (cov_rows if isinstance(cov_rows, list) else []):
                uf = str(cr.get("uf") or "").strip().upper()
                if is_valid_br_uf(uf):
                    eligible_states.add(uf)

            for uf in sorted(eligible_states):
                eligible_paths.append(f"/companies/energia-solar/{uf.lower()}")

            live_paths = fetch_sitemap_paths(api_url)
            return compute_sitemap_drift(eligible_paths, live_paths)

        def render(data: Dict[str, Any], skin: Any) -> None:
            skin.section("SEO Engine V3 — Sitemap Parity & Drift")
            skin.status("Elegíveis no banco", str(data["expected_eligible_paths"]))
            skin.status("Publicadas no sitemap", str(data["live_sitemap_paths"]))
            skin.status("Paridade", f"{data['parity_pct']}%")
            skin.status("Faltando no sitemap", str(data["missing_from_sitemap_count"]))
            skin.status("Obsoletas no sitemap", str(data["stale_in_sitemap_count"]))

        execute_command(ctx, "seo.sitemap-drift", "R0", run, render, dry_run=False)
