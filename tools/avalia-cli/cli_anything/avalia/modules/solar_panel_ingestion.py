"""Solar Panel Catalog Ingestion V1 & W16 Entity Reconciliation Engine for Avalia CLI.

Implements W1–W6, W9, W11, W12, W16:
- Immutable CSV ingestion (`documents/dataset_apenas_specs.csv`)
- Deterministic Product Visual Engine parity (8 shared WebP templates)
- Identity Resolution & W16 reconciliation against live `brands` / `companies`
- Technical spec normalization to `solar.painel` SpecTemplate keys (nulls preserved)
- Model-vs-power consistency checks & quarantine routing
- Commercial policy enforcement (`status: draft`, `price: None`, `price_mode: hidden`, `featured: False`)
- Checkpointed Plan/Apply (`validate`, `preview`, `dry-run`, `apply`, `status`, `rollback`, `audit`)
"""

from __future__ import annotations

import csv
import hashlib
import json
import os
import re
import secrets
import stat
import sys
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Optional

import click

from cli_anything.avalia.modules import catalog_seo

# Expected 16 columns from dataset_apenas_specs.csv
EXPECTED_COLUMNS = [
    "ID",
    "Modelo",
    "Fabricante",
    "Potencia_Wp",
    "Eficiencia_Pct",
    "Tecnologia",
    "Spec_Product Warranty",
    "Spec_Power Warranty",
    "Spec_Temperature",
    "Spec_Operating Temperature Range",
    "Spec_Temperature Coefficient of Pmax",
    "Spec_Temperature Coefficient of Voc",
    "Spec_Temperature Coefficient of Isc",
    "Spec_Maximum System Voltage",
    "Spec_Panel Dimension (H/W/D)",
    "Spec_Weight",
]

# Known tier-1 / recognizable brand series prefixes to detect distributor-vs-manufacturer conflicts (W3)
KNOWN_MODEL_BRAND_SIGNATURES: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\b(?:tsm-|vertex\s*s?\+?)\b", re.I), "Trina Solar"),
    (re.compile(r"\b(?:jkm\d|tiger\s*neo|tiger\s*pro)\b", re.I), "JinkoSolar"),
    (re.compile(r"\b(?:lr[4567]-|hi-mo\s*[456789x]?)\b", re.I), "LONGi Solar"),
    (re.compile(r"\b(?:jam\d{2}[sd]|deepblue\s*[34])\b", re.I), "JA Solar"),
    (re.compile(r"\b(?:cs[367][nuwr]?[- ]|bihiku|tophiku|hiku)\b", re.I), "Canadian Solar"),
    (re.compile(r"\b(?:aiko-[ag]|neostar|comet|stellar)\b", re.I), "AIKO"),
    (re.compile(r"\b(?:rsm\d{2,3}|hyper-ion|titan\s*s)\b", re.I), "Risen Energy"),
    (re.compile(r"\b(?:chsm\d{2}|astro\s*n\d?)\b", re.I), "Astronergy"),
    (re.compile(r"\b(?:q\.peak|q\.tron|q\.plus)\b", re.I), "Qcells"),
    (re.compile(r"\b(?:spr-max|maxeon\s*\d)\b", re.I), "Maxeon"),
    (re.compile(r"\b(?:dhn-|dht-)\b", re.I), "DAH Solar"),
]

LEGAL_SUFFIX_RE = re.compile(
    r"\b(?:co\.?|ltd\.?|limited|inc\.?|corp\.?|corporation|gmbh|s\.a\.?|ltda\.?|llc|bv|nv|ag|srl|spa|"
    r"new\s+energy|solar\s+energy|solar\s+technology|photovoltaic|pv\s+technology|energy\s+technology|"
    r"power\s+technology|technology|technologies|industries|group|international|global|brasil|brazil)\b",
    re.I,
)

NUMBER_RE = re.compile(r"([+-]?\d+(?:[.,]\d+)?)")
RANGE_RE = re.compile(r"([+-]?\d+(?:[.,]\d+)?)\s*(?:~|–|-|to)\s*([+-]?\d+(?:[.,]\d+)?)", re.I)
DIMENSION_RE = re.compile(
    r"(\d+(?:[.,]\d+)?)\s*[x×\*]\s*(\d+(?:[.,]\d+)?)\s*[x×\*]\s*(\d+(?:[.,]\d+)?)\s*mm",
    re.I,
)
MODEL_POWER_RANGE_RE = re.compile(r"(?:^|[^0-9])(?=(\d{2,4})\s*[-–~]\s*(\d{2,4})\s*(?:w|wp|m|n|nb|mb|t|b|p)?(?:\b|$))", re.I)
MODEL_SINGLE_POWER_RE = re.compile(r"(?:^|[^0-9])(\d{2,4})\s*wp?\b", re.I)


def normalize_entity_key(name: str | None) -> str:
    """Canonical ASCII lowercase key for entity/brand deduplication (W3/W16)."""
    if not name:
        return ""
    text = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii").lower()
    text = LEGAL_SUFFIX_RE.sub(" ", text)
    text = re.sub(r"[^a-z0-9]+", " ", text).strip()
    return text


def slugify_pt(text: str) -> str:
    ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii").lower()
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_text).strip("-")
    return slug or "produto"


def _to_float(val: str | None) -> Optional[float]:
    if val is None:
        return None
    s = str(val).strip()
    if not s:
        return None
    m = NUMBER_RE.search(s)
    if not m:
        return None
    try:
        return float(m.group(1).replace(",", "."))
    except ValueError:
        return None


def _parse_range(raw: str | None) -> Optional[dict[str, float]]:
    if not raw or not str(raw).strip():
        return None
    s = str(raw).strip()
    m = RANGE_RE.search(s)
    if m:
        lo = float(m.group(1).replace(",", "."))
        hi = float(m.group(2).replace(",", "."))
        if lo <= hi:
            return {"min": lo, "max": hi}
        return None
    val = _to_float(s)
    if val is not None:
        return {"min": val, "max": val}
    return None


def _parse_power_warranty_milestones(raw: str | None) -> Optional[list[dict[str, float]]]:
    if not raw or not str(raw).strip():
        return None
    matches = re.findall(r"(\d+(?:[.,]\d+)?)\s*years?\s*(?:of|at|@)?\s*(\d+(?:[.,]\d+)?)\s*%", str(raw), re.I)
    if not matches:
        return None
    milestones = []
    for yr, pct in matches:
        milestones.append(
            {"years": int(float(yr.replace(",", "."))), "min_output_pct": float(pct.replace(",", "."))}
        )
    return milestones


def resolve_solar_panel_template_py(
    *,
    modelo: str,
    tecnologia: str,
    specs: dict[str, Any],
) -> dict[str, Any]:
    """Deterministic Product Visual Engine resolver (exact parity with W6 TypeScript resolver)."""
    form_factors = " ".join(specs.get("form_factors") or []).lower()
    cell_material = str(specs.get("cell_material") or "").lower()
    tech_lower = (tecnologia or "").lower()
    model_lower = (modelo or "").lower()
    combined = f"{form_factors} {cell_material} {tech_lower}"

    is_flexible = bool(re.search(r"\bflexible\b|\bflex[ií]vel\b", combined) or re.search(r"\bflexible\b|\bflex[ií]vel\b", model_lower))
    is_bipv = bool(re.search(r"\bbipv\b", combined) or re.search(r"\bbipv\b", model_lower))
    is_bifacial = bool(specs.get("bifacial") is True or re.search(r"\bbifacial\b", combined) or re.search(r"\bbifacial\b", model_lower))
    is_full_black = bool(re.search(r"\bfull[\s_-]*black\b|\ball[\s_-]*black\b", combined) or re.search(r"\bfull[\s_-]*black\b|\ball[\s_-]*black\b", model_lower))
    is_thin_film = bool(cell_material == "thin_film" or re.search(r"\bthin[\s_-]*film\b|\bfilme[\s_-]*fino\b|\bcdte\b|\bcigs\b|\ba-si\b|\bamorphous\b", combined))
    is_poly = bool(cell_material == "polycrystalline" or re.search(r"\bpolycrystalline\b|\bpolicristalin[oa]\b|\bmulti[\s_-]*crystalline\b", combined))
    is_mono = bool(cell_material == "monocrystalline" or re.search(r"\bmonocrystalline\b|\bmonocristalin[oa]\b", combined))

    material_matches = sum([is_thin_film, is_poly, is_mono])

    if is_flexible:
        key, reason = "flexible", "physical:flexible"
    elif is_bipv:
        key, reason = "bipv", "physical:bipv"
    elif is_bifacial:
        key, reason = "bifacial", "physical:bifacial"
    elif is_full_black:
        key, reason = "full-black", "physical:full_black"
    elif material_matches > 1:
        key, reason = "generic", "fallback:conflicting_cell_material"
    elif is_thin_film:
        key, reason = "thin-film", "physical:thin_film"
    elif is_poly:
        key, reason = "polycrystalline", "physical:polycrystalline"
    elif is_mono:
        key, reason = "monocrystalline", "physical:monocrystalline"
    elif re.search(r"\b(topcon|hjt|perc|n[\s_-]*type|p[\s_-]*type|back[\s_-]*contact|ibc|abc|hpbc)\b", combined):
        key, reason = "generic", "fallback:architecture_or_substrate_only"
    else:
        key, reason = "generic", "fallback:unknown_physical_construction"

    return {
        "template_key": key,
        "template_path": f"/product-templates/solar-panel/{key}.webp",
        "is_illustrative": True,
        "illustrative_label": "Imagem ilustrativa",
        "reason": reason,
    }


def detect_model_brand_conflict(modelo: str, fabricante: str) -> Optional[str]:
    """Detects when a model unmistakably belongs to a known Tier-1 brand different from Fabricante."""
    fab_key = normalize_entity_key(fabricante)
    for pattern, expected_brand in KNOWN_MODEL_BRAND_SIGNATURES:
        if pattern.search(modelo):
            expected_key = normalize_entity_key(expected_brand)
            if expected_key and expected_key not in fab_key and fab_key not in expected_key:
                return expected_brand
    return None


def detect_power_model_mismatch(modelo: str, potencia_wp: Optional[float]) -> Optional[dict[str, Any]]:
    """Checks if Potencia_Wp diverges from explicit Wp range or rating in Modelo (W4)."""
    if potencia_wp is None or not modelo:
        return None
    for range_match in MODEL_POWER_RANGE_RE.finditer(modelo):
        lo, hi = float(range_match.group(1)), float(range_match.group(2))
        if 10 <= lo < hi <= 1500 and (hi - lo) <= 250:
            if potencia_wp < (lo - 5) or potencia_wp > (hi + 5):
                return {"model_range": [lo, hi], "reported_wp": potencia_wp, "type": "outside_model_range"}
            return None
    single_match = MODEL_SINGLE_POWER_RE.search(modelo)
    if single_match:
        stated = float(single_match.group(1))
        if 10 <= stated <= 1500 and abs(potencia_wp - stated) > 15:
            return {"model_stated_wp": stated, "reported_wp": potencia_wp, "type": "diverges_from_model_wp"}
    return None


def normalize_panel_row(
    row: dict[str, str],
    *,
    provenance_map: dict[str, str] | None = None,
    pdfs_dir: Path | None = None,
) -> dict[str, Any]:
    """Pure normalization of one CSV row following W1, W3, W4, W5, W6, W9."""
    raw_id = (row.get("ID") or "").strip()
    modelo = (row.get("Modelo") or "").strip()
    fabricante = (row.get("Fabricante") or "").strip()
    tecnologia = (row.get("Tecnologia") or "").strip()

    issues: list[str] = []
    quarantine_reasons: list[str] = []

    if not raw_id:
        quarantine_reasons.append("missing_source_id")
    if not modelo:
        quarantine_reasons.append("missing_model")
    if not fabricante:
        quarantine_reasons.append("missing_reported_entity")

    as_pv_code = (provenance_map or {}).get(raw_id) or f"AS-PV-{raw_id}"

    # Technical specs (W4 — missing values stay None, never 0 or false)
    specs: dict[str, Any] = {}
    potencia_wp = _to_float(row.get("Potencia_Wp"))
    if potencia_wp is not None and potencia_wp > 0:
        specs["potencia_wp"] = round(potencia_wp, 2)
    elif (row.get("Potencia_Wp") or "").strip():
        issues.append("invalid:potencia_wp")

    eficiencia_pct = _to_float(row.get("Eficiencia_Pct"))
    if eficiencia_pct is not None and 0 < eficiencia_pct <= 100:
        specs["eficiencia_pct"] = round(eficiencia_pct, 2)
    elif (row.get("Eficiencia_Pct") or "").strip():
        issues.append("invalid:eficiencia_pct")

    # Multidimensional technology taxonomy
    tech_tokens = [t.strip().lower() for t in tecnologia.split(",") if t.strip()]
    arch_map = {"topcon": "topcon", "hjt": "hjt", "perc": "perc", "back contact": "back_contact", "ibc": "back_contact", "abc": "back_contact", "hpbc": "back_contact"}
    architectures = sorted({arch_map[t] for t in tech_tokens if t in arch_map})
    if architectures:
        specs["cell_architectures"] = architectures

    form_map = {"flexible": "flexible", "bipv": "bipv"}
    form_factors = sorted({form_map[t] for t in tech_tokens if t in form_map})
    if form_factors:
        specs["form_factors"] = form_factors

    substrates = [t for t in tech_tokens if t in ("n-type", "p-type")]
    if len(set(substrates)) == 1:
        specs["substrate_type"] = substrates[0].replace("-", "_")
    elif len(set(substrates)) > 1:
        issues.append("conflicting:substrate_type")

    if "bifacial" in tech_tokens:
        specs["bifacial"] = True

    for t in tech_tokens:
        if "monocrystalline" in t or "monocristalino" in t:
            specs["cell_material"] = "monocrystalline"
        elif "polycrystalline" in t or "policristalino" in t:
            specs["cell_material"] = "polycrystalline"
        elif "thin film" in t or "thin-film" in t or "filme fino" in t:
            specs["cell_material"] = "thin_film"

    prod_warranty = _to_float(row.get("Spec_Product Warranty"))
    if prod_warranty is not None and prod_warranty > 0:
        specs["garantia_produto_anos"] = int(round(prod_warranty))

    power_warranty = _parse_power_warranty_milestones(row.get("Spec_Power Warranty"))
    if power_warranty:
        specs["power_warranty_milestones"] = power_warranty

    op_temp = _parse_range(row.get("Spec_Operating Temperature Range"))
    if op_temp:
        specs["operating_temperature_c"] = op_temp

    for csv_col, spec_key in [
        ("Spec_Temperature Coefficient of Pmax", "pmax_temp_coefficient_pct"),
        ("Spec_Temperature Coefficient of Voc", "voc_temp_coefficient_pct"),
        ("Spec_Temperature Coefficient of Isc", "isc_temp_coefficient_pct"),
    ]:
        val = _to_float(row.get(csv_col))
        if val is not None:
            specs[spec_key] = val

    max_v = _to_float(row.get("Spec_Maximum System Voltage"))
    if max_v is not None and max_v > 0:
        specs["max_system_voltage_v"] = max_v

    dim_raw = (row.get("Spec_Panel Dimension (H/W/D)") or "").strip()
    if dim_raw:
        dm = DIMENSION_RE.search(dim_raw)
        if dm:
            h_mm, w_mm, d_mm = (float(dm.group(i).replace(",", ".")) for i in (1, 2, 3))
            if h_mm > 0 and w_mm > 0 and d_mm > 0:
                specs["height_mm"] = h_mm
                specs["width_mm"] = w_mm
                specs["depth_mm"] = d_mm
        else:
            issues.append("invalid:dimensions")

    weight = _to_float(row.get("Spec_Weight"))
    if weight is not None and weight > 0:
        specs["peso_kg"] = weight

    # Consistency & conflict checks (W3/W4)
    brand_conflict = detect_model_brand_conflict(modelo, fabricante)
    if brand_conflict:
        issues.append(f"brand_model_mismatch:{brand_conflict}")
        quarantine_reasons.append(f"brand_model_mismatch:{brand_conflict}")

    power_mismatch = detect_power_model_mismatch(modelo, potencia_wp)
    if power_mismatch:
        issues.append(f"power_model_mismatch:{power_mismatch['type']}")

    # Visual Engine (W6)
    visual = resolve_solar_panel_template_py(modelo=modelo, tecnologia=tecnologia, specs=specs)

    # Datasheet PDF linkage (read-only verification)
    pdf_info: dict[str, Any] = {"available": False, "path": None}
    if pdfs_dir and raw_id:
        candidate = pdfs_dir / f"{raw_id}.pdf"
        if candidate.is_file():
            pdf_info = {
                "available": True,
                "path": str(candidate),
                "bytes": candidate.stat().st_size,
            }

    # Semantic Technical SEO (W9 — zero fake offers/ratings/Brazilian locations)
    power_str = f"{int(potencia_wp) if potencia_wp and potencia_wp.is_integer() else potencia_wp} Wp" if potencia_wp else ""
    display_name = f"Painel Solar {fabricante} {modelo}".strip()
    if power_str and str(int(potencia_wp)) not in modelo:
        h1 = f"{display_name} {power_str}".strip()
    else:
        h1 = display_name
    seo_title = catalog_seo.build_seo_title(fabricante, modelo, potencia_wp)
    seo_description = catalog_seo.build_seo_description(fabricante, modelo, potencia_wp, eficiencia_pct, tecnologia)
    canonical_slug = slugify_pt(f"painel-solar-{fabricante}-{modelo}-{int(potencia_wp)}w" if potencia_wp else f"painel-solar-{fabricante}-{modelo}")

    # Commercial policy (W5): strictly draft, no price, hidden price_mode, not featured
    return {
        "source_id": raw_id,
        "sku": as_pv_code,
        "product_type": "solar.painel",
        "reported_entity": fabricante,
        "entity_key": normalize_entity_key(fabricante),
        "model": modelo,
        "name": h1,
        "status": "draft",
        "price": None,
        "price_mode": "hidden",
        "featured": False,
        "specs": specs,
        "visual": visual,
        "datasheet": pdf_info,
        "seo": {
            "h1": h1,
            "seo_title": seo_title,
            "seo_description": seo_description,
            "slug": canonical_slug,
        },
        "issues": issues,
        "quarantine_reasons": quarantine_reasons,
        "eligible_for_draft_import": len(quarantine_reasons) == 0,
    }


def reconcile_entities_against_catalog(
    entities: list[str],
    existing_brands: list[dict[str, Any]],
    existing_companies: list[dict[str, Any]],
) -> dict[str, dict[str, Any]]:
    """W16 Company-Product & Brand reconciliation without creating duplicate companies."""
    brand_index: dict[str, dict[str, Any]] = {}
    for b in existing_brands:
        key = normalize_entity_key(b.get("name"))
        if key:
            brand_index[key] = b

    company_index: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for c in existing_companies:
        key = normalize_entity_key(c.get("name"))
        if key:
            company_index[key].append(c)

    reconciled: dict[str, dict[str, Any]] = {}
    for raw_entity in entities:
        key = normalize_entity_key(raw_entity)
        matched_brand = brand_index.get(key)
        matched_companies = company_index.get(key, [])

        if matched_brand and len(matched_companies) == 1:
            status = "matched_brand_and_company"
        elif matched_brand:
            status = "matched_brand_only"
        elif len(matched_companies) == 1:
            status = "matched_company_brand_pending"
        elif len(matched_companies) > 1:
            status = "ambiguous_company_match_quarantine"
        else:
            status = "new_brand_candidate"

        reconciled[raw_entity] = {
            "reported_entity": raw_entity,
            "normalized_key": key,
            "resolution_status": status,
            "matched_brand_id": matched_brand.get("id") if matched_brand else None,
            "matched_brand_name": matched_brand.get("name") if matched_brand else None,
            "matched_company_ids": [c.get("id") for c in matched_companies],
            "matched_company_names": [c.get("name") for c in matched_companies],
            "auto_create_company": False,  # W3/W16: never auto-create Brazilian suppliers
        }
    return reconciled


def run_solar_panel_dry_run(
    csv_path: Path,
    *,
    pdfs_dir: Path | None = None,
    provenance_csv: Path | None = None,
    existing_brands: list[dict[str, Any]] | None = None,
    existing_companies: list[dict[str, Any]] | None = None,
    report_dir: Path | None = None,
) -> dict[str, Any]:
    """Executes full read-only validation, curation, visual mapping, and W16 reconciliation."""
    provenance_map: dict[str, str] = {}
    if provenance_csv and provenance_csv.is_file():
        with provenance_csv.open("r", encoding="utf-8-sig", newline="") as pf:
            for prow in csv.DictReader(pf):
                pid = (prow.get("ID") or prow.get("source_id") or "").strip()
                code = (prow.get("codigo_as_pv") or prow.get("as_pv_code") or prow.get("sku") or "").strip()
                if pid and code:
                    provenance_map[pid] = code

    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        columns = list(reader.fieldnames or [])
        missing_cols = [c for c in EXPECTED_COLUMNS if c not in columns]
        rows = list(reader)

    template_counts: Counter[str] = Counter()
    issue_counts: Counter[str] = Counter()
    quarantine_counts: Counter[str] = Counter()
    entity_row_counts: Counter[str] = Counter()
    spec_coverage: Counter[str] = Counter()
    pdf_linked = 0
    eligible_count = 0
    quarantined_rows: list[dict[str, Any]] = []
    power_mismatch_rows: list[dict[str, Any]] = []
    sample_payloads: list[dict[str, Any]] = []

    seen_ids: set[str] = set()
    duplicate_ids: list[str] = []

    for idx, row in enumerate(rows):
        norm = normalize_panel_row(row, provenance_map=provenance_map, pdfs_dir=pdfs_dir)
        sid = norm["source_id"]
        if sid in seen_ids:
            duplicate_ids.append(sid)
            norm["quarantine_reasons"].append("duplicate_source_id")
            norm["eligible_for_draft_import"] = False
        seen_ids.add(sid)

        entity_row_counts[norm["reported_entity"]] += 1
        template_counts[norm["visual"]["template_key"]] += 1
        if norm["datasheet"]["available"]:
            pdf_linked += 1
        for k in norm["specs"]:
            spec_coverage[k] += 1
        for iss in norm["issues"]:
            issue_counts[iss.split(":")[0]] += 1
            if iss.startswith("power_model_mismatch"):
                power_mismatch_rows.append(
                    {
                        "source_id": sid,
                        "reported_entity": norm["reported_entity"],
                        "model": norm["model"],
                        "potencia_wp": norm["specs"].get("potencia_wp"),
                        "issue": iss,
                    }
                )
        if norm["eligible_for_draft_import"]:
            eligible_count += 1
        else:
            for qr in norm["quarantine_reasons"]:
                quarantine_counts[qr.split(":")[0]] += 1
            quarantined_rows.append(
                {
                    "source_id": sid,
                    "sku": norm["sku"],
                    "reported_entity": norm["reported_entity"],
                    "model": norm["model"],
                    "quarantine_reasons": "; ".join(norm["quarantine_reasons"]),
                }
            )
        if idx < 10:
            sample_payloads.append(norm)

    unique_entities = sorted(entity_row_counts.keys())
    reconciliation = reconcile_entities_against_catalog(
        unique_entities,
        existing_brands or [],
        existing_companies or [],
    )
    reconciliation_summary = Counter(v["resolution_status"] for v in reconciliation.values())

    summary = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "dataset": {
            "path": str(csv_path),
            "sha256": hashlib.sha256(csv_path.read_bytes()).hexdigest(),
            "total_rows": len(rows),
            "unique_source_ids": len(seen_ids),
            "duplicate_source_ids": len(duplicate_ids),
            "columns_found": len(columns),
            "missing_expected_columns": missing_cols,
            "provenance_csv_loaded": bool(provenance_map),
        },
        "commercial_policy": {
            "status": "draft",
            "price": None,
            "price_mode": "hidden",
            "featured": False,
            "auto_publish": False,
        },
        "eligibility": {
            "eligible_for_draft_import": eligible_count,
            "quarantined_records": len(quarantined_rows),
            "quarantine_breakdown": dict(quarantine_counts),
            "power_model_mismatches_for_review": len(power_mismatch_rows),
            "issue_breakdown": dict(issue_counts),
        },
        "visual_engine_distribution": dict(template_counts.most_common()),
        "datasheets": {
            "pdfs_dir": str(pdfs_dir) if pdfs_dir else None,
            "matched_pdfs": pdf_linked,
            "unmatched_pdfs": len(rows) - pdf_linked,
        },
        "spec_coverage": dict(spec_coverage.most_common()),
        "w16_entity_reconciliation": {
            "unique_reported_entities": len(unique_entities),
            "catalog_brands_checked": len(existing_brands or []),
            "catalog_companies_checked": len(existing_companies or []),
            "status_breakdown": dict(reconciliation_summary),
        },
        "sample_payloads": sample_payloads,
    }

    if report_dir:
        report_dir.mkdir(parents=True, exist_ok=True)
        (report_dir / "dry_run_summary.json").write_text(
            json.dumps(summary, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
        # W16 entity reconciliation CSV
        with (report_dir / "w16_entity_reconciliation.csv").open("w", encoding="utf-8", newline="") as ef:
            writer = csv.DictWriter(
                ef,
                fieldnames=[
                    "reported_entity",
                    "normalized_key",
                    "panel_count",
                    "resolution_status",
                    "matched_brand_id",
                    "matched_brand_name",
                    "matched_company_ids",
                    "matched_company_names",
                ],
            )
            writer.writeheader()
            for ent, rec in sorted(reconciliation.items(), key=lambda kv: -entity_row_counts[kv[0]]):
                writer.writerow(
                    {
                        "reported_entity": ent,
                        "normalized_key": rec["normalized_key"],
                        "panel_count": entity_row_counts[ent],
                        "resolution_status": rec["resolution_status"],
                        "matched_brand_id": rec["matched_brand_id"] or "",
                        "matched_brand_name": rec["matched_brand_name"] or "",
                        "matched_company_ids": ",".join(str(i) for i in rec["matched_company_ids"]),
                        "matched_company_names": " | ".join(str(n) for n in rec["matched_company_names"]),
                    }
                )
        # Quarantine CSV
        with (report_dir / "quarantine_records.csv").open("w", encoding="utf-8", newline="") as qf:
            qwriter = csv.DictWriter(
                qf,
                fieldnames=["source_id", "sku", "reported_entity", "model", "quarantine_reasons"],
            )
            qwriter.writeheader()
            qwriter.writerows(quarantined_rows)
        # Power mismatch review CSV
        with (report_dir / "power_model_mismatches.csv").open("w", encoding="utf-8", newline="") as mf:
            mwriter = csv.DictWriter(
                mf,
                fieldnames=["source_id", "reported_entity", "model", "potencia_wp", "issue"],
            )
            mwriter.writeheader()
            mwriter.writerows(power_mismatch_rows)

    return summary


def _render_human(data: dict[str, Any], skin: Any) -> None:
    click.echo(json.dumps(data, indent=2, ensure_ascii=False))


COMMERCIAL_POLICY = {"status": "draft", "price": None, "price_mode": "hidden", "featured": False}
OTP_HELP = ("Código TOTP de 6 dígitos do próprio AdminUser (obrigatório em staging/produção), ou 'ask' para "
            "a CLI pedir o código só quando o Gateway estiver pronto. Senha via AVALIA_ADMIN_PASSWORD ou prompt oculto.")


def register_solar_panel_ingestion_module(
    *,
    root_products_group: click.Group,
    pass_ctx: Callable[..., Any],
    execute_command: Callable[..., None],
) -> None:
    """Registra `avalia products solar-panels ...`; escrita somente via Gateway Rails e plano aprovado."""
    from cli_anything.avalia.modules import catalog_pipeline as pipeline
    from cli_anything.avalia.modules.catalog_gateway import (ASK_OTP, call_gateway, check_production_resources,
                                                             production_plan_sha256)
    from cli_anything.avalia.utils.avalia_backend import AvaliaValidationError, validate_reason

    @root_products_group.group("solar-panels")
    def solar_panels_group() -> None:
        """Ingestão técnica de painéis solares V1.1: validate, preview, dry-run, package, approve, apply, resume, status, audit, rollback."""

    @solar_panels_group.command("validate")
    @click.option("--csv", "csv_path", type=click.Path(exists=True, dir_okay=False, path_type=Path), required=True)
    @click.option("--provenance-csv", type=click.Path(exists=True, dir_okay=False, path_type=Path), default=None)
    @pass_ctx
    def validate_cmd(ctx: Any, csv_path: Path, provenance_csv: Optional[Path]) -> None:
        """[R0] Valida o CSV inteiro: colunas, IDs únicos e correspondência com a proveniência."""
        def _run() -> dict[str, Any]:
            result = pipeline.validate_source(csv_path, provenance_csv)
            if not result["valid"]:
                raise AvaliaValidationError("Fonte inválida: " + json.dumps(result["errors"], ensure_ascii=False))
            return {"status": "valid", **result}
        execute_command(ctx, "products solar-panels validate", "R0", _run, _render_human)

    @solar_panels_group.command("preview")
    @click.option("--csv", "csv_path", type=click.Path(exists=True, dir_okay=False, path_type=Path), required=True)
    @click.option("--limit", type=int, default=5, show_default=True, help="Entre 1 e 50.")
    @pass_ctx
    def preview_cmd(ctx: Any, csv_path: Path, limit: int) -> None:
        """[R0] Amostra determinística (menores IDs) com a mesma normalização do plano."""
        def _run() -> dict[str, Any]:
            try:
                rows = pipeline.preview(csv_path, limit)
            except ValueError as exc:
                raise AvaliaValidationError(str(exc)) from exc
            return {"limit": limit, "commercial_policy": COMMERCIAL_POLICY, "preview": rows}
        execute_command(ctx, "products solar-panels preview", "R0", _run, _render_human)

    @solar_panels_group.command("dry-run")
    @click.option("--csv", "csv_path", type=click.Path(exists=True, dir_okay=False, path_type=Path), required=True)
    @click.option("--provenance-csv", type=click.Path(exists=True, dir_okay=False, path_type=Path), required=True)
    @click.option("--full-source", type=click.Path(exists=True, dir_okay=False, path_type=Path), default=None,
                  help="Dataset completo com Potencia/Eficiencia brutas; sem ele todas as linhas ficam bloqueadas.")
    @click.option("--templates", type=click.Path(exists=True, dir_okay=False, path_type=Path), required=True,
                  help="spec_templates.jsonl do snapshot do ambiente-alvo ou contrato de seeds (JSON).")
    @click.option("--snapshot-dir", type=click.Path(exists=True, file_okay=False, path_type=Path), default=None)
    @click.option("--seed-contract", type=click.Path(exists=True, dir_okay=False, path_type=Path), default=None)
    @click.option("--pdfs-dir", type=click.Path(exists=True, file_okay=False, path_type=Path), default=None)
    @click.option("--decisions", type=click.Path(exists=True, dir_okay=False, path_type=Path), default=None,
                  help="Decisões curadas de marca/categoria (revisor + evidência). Sem elas nada é elegível.")
    @click.option("--target-environment", default="local", show_default=True)
    @click.option("--variant-evidence", type=click.Path(exists=True, dir_okay=False, path_type=Path), default=None,
                  help="JSONL de variantes comprovadas por datasheet (ADR-09); famílias sem evidência seguem bloqueadas.")
    @click.option("--report-dir", type=click.Path(path_type=Path), required=True,
                  help="Diretório novo (fora do Git) para o plano e os 15 artefatos.")
    @pass_ctx
    def dry_run_cmd(ctx: Any, csv_path: Path, provenance_csv: Path, full_source: Optional[Path], templates: Path,
                    snapshot_dir: Optional[Path], seed_contract: Optional[Path], pdfs_dir: Optional[Path],
                    decisions: Optional[Path], target_environment: str, variant_evidence: Optional[Path],
                    report_dir: Path) -> None:
        """[R0] Gera o plano imutável (não autorizado) e os 15 artefatos, sem escrita no banco."""
        def _run() -> dict[str, Any]:
            try:
                result = pipeline.build_plan(dataset=csv_path, provenance=provenance_csv, templates=templates,
                                             output=report_dir, snapshot_dir=snapshot_dir, seed_contract=seed_contract,
                                             pdfs_dir=pdfs_dir, decisions=decisions, full_source=full_source,
                                             target_environment=target_environment,
                                             variant_evidence=variant_evidence)
            except (ValueError, FileExistsError) as exc:
                raise AvaliaValidationError(str(exc)) from exc
            return {"status": "planned", "import_authorized": False, **result}
        execute_command(ctx, "products solar-panels dry-run", "R0", _run, _render_human)

    @solar_panels_group.command("package")
    @click.option("--plan", "plan_dir", type=click.Path(exists=True, file_okay=False, path_type=Path), required=True)
    @click.option("--output", type=click.Path(path_type=Path), required=True,
                  help="Diretório novo (fora do Git) para o pacote de ingestão.")
    @click.option("--category-id", type=int, default=None, help="Categoria canônica validada (vai para os templates).")
    @click.option("--category-evidence", default=None)
    @pass_ctx
    def package_cmd(ctx: Any, plan_dir: Path, output: Path, category_id: Optional[int],
                    category_evidence: Optional[str]) -> None:
        """[R0] Gera o pacote de ingestão: aptos/revisão/quarentena, marcas, lotes e checksums."""
        from cli_anything.avalia.modules import catalog_package

        def _run() -> dict[str, Any]:
            try:
                return catalog_package.build_package(plan_dir, output, category_id=category_id,
                                                     category_evidence=category_evidence)
            except (ValueError, FileExistsError, KeyError) as exc:
                raise AvaliaValidationError(str(exc)) from exc
        execute_command(ctx, "products solar-panels package", "R0", _run, _render_human)

    @solar_panels_group.command("brand-curation")
    @click.option("--package", "package_dir", type=click.Path(exists=True, file_okay=False, path_type=Path), required=True)
    @click.option("--previous-curation", type=click.Path(exists=True, dir_okay=False, path_type=Path), required=True,
                  help="brand_curation.csv das ondas anteriores.")
    @click.option("--existing-brands", type=click.Path(exists=True, dir_okay=False, path_type=Path), required=True,
                  help="brands.jsonl do snapshot do banco.")
    @click.option("--provenance", type=click.Path(exists=True, dir_okay=False, path_type=Path), required=True)
    @click.option("--distributor-manufacturers", type=click.Path(exists=True, dir_okay=False, path_type=Path),
                  default=None, help="Lista pública de fabricantes (corroboração de nome).")
    @click.option("--wave", type=click.IntRange(1), default=5, show_default=True)
    @click.option("--output", type=click.Path(path_type=Path), required=True,
                  help="Diretório novo (fora do Git).")
    @pass_ctx
    def brand_curation_cmd(ctx: Any, package_dir: Path, previous_curation: Path, existing_brands: Path,
                           provenance: Path, distributor_manufacturers: Optional[Path], wave: int,
                           output: Path) -> None:
        """[R0] Gera a onda incremental de curadoria de marcas (payload brand.create + revisão)."""
        from cli_anything.avalia.modules import catalog_brand_curation

        def _run() -> dict[str, Any]:
            try:
                return catalog_brand_curation.build_wave(
                    package_dir=package_dir, previous_curation=previous_curation, existing_brands=existing_brands,
                    provenance=provenance, output=output, wave=wave,
                    distributor_manufacturers=distributor_manufacturers)
            except (ValueError, FileExistsError, KeyError) as exc:
                raise AvaliaValidationError(str(exc)) from exc
        execute_command(ctx, "products solar-panels brand-curation", "R0", _run, _render_human)

    @solar_panels_group.command("seo-preview")
    @click.option("--plan", "plan_dir", type=click.Path(exists=True, file_okay=False, path_type=Path), required=True)
    @click.option("--ready-items", type=click.Path(exists=True, dir_okay=False, path_type=Path), required=True,
                  help="ready_items.csv do pacote de ingestão.")
    @click.option("--output", type=click.Path(path_type=Path), required=True, help="Diretório novo (fora do Git).")
    @pass_ctx
    def seo_preview_cmd(ctx: Any, plan_dir: Path, ready_items: Path, output: Path) -> None:
        """[R0] Prévia de URLs canônicas, títulos/descrições SEO e colisões dos itens aptos."""
        def _run() -> dict[str, Any]:
            try:
                return catalog_seo.build_url_preview(plan_dir=plan_dir, ready_items=ready_items, output=output)
            except (ValueError, FileExistsError, KeyError) as exc:
                raise AvaliaValidationError(str(exc)) from exc
        execute_command(ctx, "products solar-panels seo-preview", "R0", _run, _render_human)

    @solar_panels_group.command("release-package")
    @click.option("--plan", "plan_dir", type=click.Path(exists=True, file_okay=False, path_type=Path), required=True)
    @click.option("--package", "package_dir", type=click.Path(exists=True, file_okay=False, path_type=Path), required=True)
    @click.option("--output", type=click.Path(path_type=Path), required=True, help="Diretório novo (fora do Git).")
    @click.option("--seo-preview", "seo_preview_dir", type=click.Path(exists=True, file_okay=False, path_type=Path))
    @click.option("--recovery", "recovery_dir", type=click.Path(exists=True, file_okay=False, path_type=Path))
    @click.option("--brand-curation", "brand_curation_dirs", multiple=True,
                  type=click.Path(exists=True, file_okay=False, path_type=Path))
    @click.option("--variant-evidence", type=click.Path(exists=True, dir_okay=False, path_type=Path))
    @click.option("--pilot-plan", "pilot_package_dir", type=click.Path(exists=True, file_okay=False, path_type=Path))
    @click.option("--pilot-evidence", multiple=True, type=click.Path(exists=True, dir_okay=False, path_type=Path))
    @click.option("--doc", "docs", multiple=True, type=click.Path(exists=True, dir_okay=False, path_type=Path))
    @pass_ctx
    def release_package_cmd(ctx: Any, plan_dir: Path, package_dir: Path, output: Path, seo_preview_dir: Optional[Path],
                            recovery_dir: Optional[Path], brand_curation_dirs: tuple[Path, ...],
                            variant_evidence: Optional[Path], pilot_package_dir: Optional[Path],
                            pilot_evidence: tuple[Path, ...], docs: tuple[Path, ...]) -> None:
        """[R0] Monta o pacote de release definitivo (somente leitura dos insumos; nada é importado)."""
        from cli_anything.avalia.modules import catalog_release

        def _run() -> dict[str, Any]:
            try:
                return catalog_release.build_release(
                    plan_dir=plan_dir, package_dir=package_dir, output=output, seo_preview_dir=seo_preview_dir,
                    recovery_dir=recovery_dir, brand_curation_dirs=list(brand_curation_dirs),
                    variant_evidence=variant_evidence, pilot_package_dir=pilot_package_dir,
                    pilot_evidence=list(pilot_evidence), docs=list(docs))
            except (ValueError, FileExistsError, KeyError) as exc:
                raise AvaliaValidationError(str(exc)) from exc
        execute_command(ctx, "products solar-panels release-package", "R0", _run, _render_human)

    def _load_plan_or_fail(plan_dir: Path) -> dict[str, Any]:
        try:
            return pipeline.load_plan(plan_dir)
        except (ValueError, OSError, KeyError) as exc:
            raise AvaliaValidationError(str(exc)) from exc

    def _read_wave_file(path: Path) -> dict[str, Any]:
        path = path.expanduser()
        try:
            info = path.stat(follow_symlinks=False)
            if not stat.S_ISREG(info.st_mode) or stat.S_IMODE(info.st_mode) != 0o600:
                raise AvaliaValidationError("Arquivo de autorização deve ser regular e ter permissão 0600")
            if hasattr(os, "getuid") and info.st_uid != os.getuid():
                raise AvaliaValidationError("Arquivo de autorização pertence a outro usuário")
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            raise AvaliaValidationError("Arquivo de autorização de onda inválido ou inacessível") from exc
        if not re.fullmatch(r"cgw_[0-9a-f]{64}", str(data.get("token", ""))):
            raise AvaliaValidationError("Arquivo de autorização de onda inválido")
        if not isinstance(data.get("source_ids"), list) or not data["source_ids"]:
            raise AvaliaValidationError("Arquivo de autorização sem escopo de itens")
        return data

    def _write_wave_file(path: Path, data: dict[str, Any], *, create: bool = False) -> None:
        path = path.expanduser()
        path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        if stat.S_IMODE(path.parent.stat().st_mode) & 0o077:
            raise AvaliaValidationError("Diretório do arquivo de autorização deve ter permissão máxima 0700")
        content = (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
        if create:
            try:
                fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            except FileExistsError:
                existing = _read_wave_file(path)
                if any(existing.get(key) != data.get(key) for key in ("plan_sha256", "operator_email", "source_ids")):
                    raise AvaliaValidationError("Arquivo de autorização existente pertence a outro escopo")
                return
            with os.fdopen(fd, "wb") as file:
                file.write(content)
                file.flush()
                os.fsync(file.fileno())
            return

        temporary = path.with_name(f".{path.name}.{secrets.token_hex(8)}.tmp")
        fd = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "wb") as file:
            file.write(content)
            file.flush()
            os.fsync(file.fileno())
        os.replace(temporary, path)

    def _prepare_wave_file(path: Path, plan_sha256: str, operator_email: str,
                           source_ids: list[str]) -> dict[str, Any]:
        path = path.expanduser()
        if path.exists():
            existing = _read_wave_file(path)
            expected = {"plan_sha256": plan_sha256, "operator_email": operator_email, "source_ids": source_ids}
            if any(existing.get(key) != value for key, value in expected.items()):
                raise AvaliaValidationError("Arquivo de autorização existente pertence a outro escopo")
            return existing
        data = {"token": f"cgw_{secrets.token_hex(32)}", "plan_sha256": plan_sha256,
                "operator_email": operator_email, "source_ids": source_ids, "allowed_actions": ["apply", "resume"]}
        _write_wave_file(path, data, create=True)
        return data

    def _mfa(otp: Optional[str]) -> Optional[dict[str, str]]:
        """ADR-0013: senha + TOTP do próprio AdminUser para approve/apply/rollback --apply.

        A senha vem de AVALIA_ADMIN_PASSWORD ou de prompt oculto (TTY); nunca de argumento, log ou saída.
        """
        if otp is None:
            return None
        if otp == ASK_OTP and not sys.stdin.isatty():
            raise AvaliaValidationError("--otp ask exige terminal interativo")
        if otp != ASK_OTP and not re.fullmatch(r"[0-9]{6}", otp):
            raise AvaliaValidationError("OTP inválido: informe os 6 dígitos do aplicativo autenticador")
        password = os.environ.get("AVALIA_ADMIN_PASSWORD")
        if not password and sys.stdin.isatty():
            password = click.prompt("Senha do AdminUser", hide_input=True)
        if not password:
            raise AvaliaValidationError("Senha ausente: defina AVALIA_ADMIN_PASSWORD ou rode em terminal interativo")
        return {"password": password, "otp": otp}

    def _prompt_otp() -> str:
        click.echo("Servidor pronto. Digite AGORA o código atual do app autenticador.", err=True)
        return click.prompt("Código TOTP", err=True)

    def _with_mfa(request: dict[str, Any], otp: Optional[str]) -> dict[str, Any]:
        mfa = _mfa(otp)
        return {**request, "mfa": mfa} if mfa else request

    def _gateway(ctx: Any, request: dict[str, Any]) -> dict[str, Any]:
        result = call_gateway(ctx.env, request, otp_provider=_prompt_otp)
        if not result.get("ok"):
            error = (result.get("errors") or [{}])[0]
            raise AvaliaValidationError(f"{error.get('code')}: {error.get('message')}")
        return result

    @solar_panels_group.command("approve")
    @click.option("--plan", "plan_dir", type=click.Path(exists=True, file_okay=False, path_type=Path), required=True)
    @click.option("--actor-email", required=True, help="AdminUser que aprova (explícito; nunca automático).")
    @click.option("--operator-email", default=None, help="AdminUser distinto que aplicará a onda autorizada.")
    @click.option("--wave-limit", type=click.IntRange(1, 100), default=None,
                  help="Autoriza exatamente os primeiros N itens elegíveis (1–100).")
    @click.option("--authorization-file", type=click.Path(path_type=Path), default=None,
                  help="Arquivo local 0600 para guardar o token da onda sem imprimi-lo.")
    @click.option("--reason", required=True)
    @click.option("--otp", default=None, help=OTP_HELP)
    @pass_ctx
    def approve_cmd(ctx: Any, plan_dir: Path, actor_email: str, operator_email: Optional[str], wave_limit: Optional[int],
                    authorization_file: Optional[Path], reason: str, otp: Optional[str]) -> None:
        """[R2] Registra no ledger a aprovação do digest do plano para o ambiente atual."""
        def _run() -> dict[str, Any]:
            plan = _load_plan_or_fail(plan_dir)
            if ctx.env == "prod":
                if plan["plan_sha256"] != production_plan_sha256():
                    raise AvaliaValidationError("PRODUCTION_PLAN_NOT_AUTHORIZED: o plano difere do digest autorizado.")
                raise AvaliaValidationError(
                    "ADMIN_PREAUTH_REQUIRED: aprove e autentique a onda em /admin/catalog_ingestion_authorizations; "
                    "a CLI de produção não coleta senha ou TOTP."
                )
            wave = None
            wave_file = None
            if any(value is not None for value in (operator_email, wave_limit, authorization_file)):
                if not operator_email or not wave_limit or not authorization_file:
                    raise AvaliaValidationError("Autorização por onda exige --operator-email, --wave-limit e --authorization-file")
                source_ids = [entry["source_id"] for entry in plan["header"]["items"]
                              if entry["state"] == "eligible"][:wave_limit]
                if len(source_ids) != wave_limit:
                    raise AvaliaValidationError("O plano não contém itens elegíveis suficientes para a onda")
                wave_file = authorization_file.expanduser()
                secret = _prepare_wave_file(wave_file, plan["plan_sha256"], operator_email.strip().lower(), source_ids)
                wave = {"token": secret["token"], "operator_email": operator_email.strip().lower(),
                        "source_ids": source_ids}
            request = _with_mfa({"action": "approve", "actor_email": actor_email, "reason": validate_reason(reason),
                                 "plan_text": plan["plan_text"], "plan_sha256": plan["plan_sha256"],
                                 "wave_authorization": wave}, otp)
            result = _gateway(ctx, request)
            if wave_file:
                authorization = result.get("wave_authorization")
                if not authorization:
                    raise AvaliaValidationError("Servidor não confirmou a autorização de onda")
                secret.update({"run_id": result["run_id"], "authorization_id": authorization["id"],
                               "expires_at": authorization["expires_at"], "claimed_at": None})
                _write_wave_file(wave_file, secret)
                result["authorization_file"] = str(wave_file)
            return result
        execute_command(ctx, "products solar-panels approve", "R2", _run, _render_human)

    def _apply(ctx: Any, plan_dir: Path, run_id: Optional[str], actor_email: Optional[str], reason: str,
               limit: int, dry_run: bool, otp: Optional[str] = None,
               authorization_file: Optional[Path] = None) -> dict[str, Any]:
        if not 1 <= limit <= 100:
            raise AvaliaValidationError("--limit deve estar entre 1 e 100")
        plan = _load_plan_or_fail(plan_dir)
        eligible = [e["source_id"] for e in plan["header"]["items"] if e["state"] == "eligible"]
        if dry_run:
            return {"mode": "dry_run", "plan_sha256": plan["plan_sha256"], "eligible": len(eligible),
                    "batches": [eligible[i:i + limit] for i in range(0, min(len(eligible), limit * 5), limit)],
                    "commercial_policy": COMMERCIAL_POLICY}
        if ctx.env == "prod" and plan["plan_sha256"] != production_plan_sha256():
            raise AvaliaValidationError("PRODUCTION_PLAN_NOT_AUTHORIZED: o plano difere do digest autorizado.")
        if ctx.env == "prod" and not authorization_file:
            raise AvaliaValidationError(
                "WAVE_AUTHORIZATION_REQUIRED: aplique em produção somente com arquivo de onda emitido e aceito no Admin."
            )
        if authorization_file:
            wave_file = authorization_file.expanduser()
            wave = _read_wave_file(wave_file)
            if wave.get("plan_sha256") != plan["plan_sha256"]:
                raise AvaliaValidationError("PLAN_STALE: arquivo de autorização pertence a outro digest")
            if not actor_email or actor_email.strip().lower() != wave.get("operator_email"):
                raise AvaliaValidationError("Ator não corresponde ao operador autorizado")
            run_id = run_id or wave.get("run_id")
            if not wave.get("run_id") or run_id != wave.get("run_id"):
                raise AvaliaValidationError("Arquivo não contém a execução aprovada")
        if not run_id or not actor_email:
            raise AvaliaValidationError("--apply exige --run-id de execução aprovada e --actor-email")
        reason = validate_reason(reason)
        status_request = {"action": "status", "run_id": run_id}
        if authorization_file:
            status_request.update(actor_email=actor_email, wave_authorization_token=wave["token"])
        status = _gateway(ctx, status_request)
        if status.get("plan_sha256") != plan["plan_sha256"]:
            raise AvaliaValidationError("PLAN_STALE: plano local difere do aprovado na execução")
        wave_claimed = status.get("wave_authorization", {}).get("claimed", False)
        if authorization_file and not wave_claimed:
            raise AvaliaValidationError(
                "WAVE_OPERATOR_PREAUTH_REQUIRED: o operador deve aceitar a onda no Admin antes da CLI."
            )
        if authorization_file and otp is not None:
            raise AvaliaValidationError("A onda pré-autenticada não aceita senha ou OTP na CLI; remova --otp")
        mfa = None if authorization_file else _mfa(otp)
        guard = None
        if ctx.env == "prod":
            if plan["plan_sha256"] != production_plan_sha256():
                raise AvaliaValidationError("PRODUCTION_PLAN_NOT_AUTHORIZED: o plano difere do digest autorizado.")
            guard = check_production_resources()
        selected = status.get("processable_source_ids", [])
        if authorization_file:
            authorized = set(wave["source_ids"])
            selected = [source_id for source_id in selected if source_id in authorized]
        selected = selected[:limit]
        if authorization_file and not selected:
            raise AvaliaValidationError("WAVE_SCOPE_EXHAUSTED: não há itens pendentes na onda autorizada")
        payloads = {sid: plan["payloads"][sid] for sid in selected}
        request = {"action": "apply", "run_id": run_id, "actor_email": actor_email, "reason": reason,
                   "limit": limit, "payloads": payloads, "plan_sha256": plan["plan_sha256"]}
        if authorization_file:
            request["wave_authorization_token"] = wave["token"]
        result = _gateway(ctx, {**request, "mfa": mfa} if mfa else request)
        if authorization_file and result.get("wave_authorization", {}).get("claimed"):
            wave["claimed_at"] = datetime.now(timezone.utc).isoformat()
            _write_wave_file(wave_file, wave)
        return {"mode": "apply", **result, **({"resource_guard": guard} if guard else {})}

    for command_name, help_text in (("apply", "[R2] Aplica um lote do plano aprovado via serviço Rails (default dry-run)."),
                                    ("resume", "[R2] Retoma itens pendentes/transitórios da execução (default dry-run).")):
        @solar_panels_group.command(command_name, help=help_text)
        @click.option("--plan", "plan_dir", type=click.Path(exists=True, file_okay=False, path_type=Path), required=True)
        @click.option("--run-id", default=None)
        @click.option("--actor-email", default=None, help="AdminUser que aplica (diferente de quem aprovou).")
        @click.option("--reason", required=True)
        @click.option("--limit", type=int, default=20, show_default=True, help="Entre 1 e 100.")
        @click.option("--dry-run/--apply", "dry_run", default=True, show_default=True)
        @click.option("--otp", default=None, help=OTP_HELP)
        @click.option("--authorization-file", type=click.Path(exists=True, dir_okay=False, path_type=Path), default=None)
        @pass_ctx
        def _cmd(ctx: Any, plan_dir: Path, run_id: Optional[str], actor_email: Optional[str], reason: str, limit: int,
                 dry_run: bool, otp: Optional[str], authorization_file: Optional[Path],
                 _name: str = command_name) -> None:
            execute_command(ctx, f"products solar-panels {_name}", "R2",
                            lambda: _apply(ctx, plan_dir, run_id, actor_email, reason, limit, dry_run, otp,
                                           authorization_file),
                            _render_human, dry_run=dry_run)

    @solar_panels_group.command("revoke-wave")
    @click.option("--authorization-file", type=click.Path(exists=True, dir_okay=False, path_type=Path), required=True)
    @click.option("--actor-email", required=True, help="Aprovador original da onda.")
    @click.option("--reason", required=True)
    @click.option("--otp", default=None, help=OTP_HELP)
    @pass_ctx
    def revoke_wave_cmd(ctx: Any, authorization_file: Path, actor_email: str, reason: str,
                        otp: Optional[str]) -> None:
        """[R2] Revoga a autorização no servidor; a revogação exige MFA do aprovador."""
        def _run() -> dict[str, Any]:
            wave_file = authorization_file.expanduser()
            wave = _read_wave_file(wave_file)
            request = _with_mfa({"action": "revoke_wave", "authorization_id": wave.get("authorization_id"),
                                 "actor_email": actor_email, "reason": validate_reason(reason)}, otp)
            result = _gateway(ctx, request)
            wave["revoked_at"] = result.get("revoked_at")
            _write_wave_file(wave_file, wave)
            return result
        execute_command(ctx, "products solar-panels revoke-wave", "R2", _run, _render_human)

    @solar_panels_group.command("status")
    @click.option("--run-id", default=None)
    @click.option("--plan", "plan_dir", type=click.Path(exists=True, file_okay=False, path_type=Path), default=None)
    @pass_ctx
    def status_cmd(ctx: Any, run_id: Optional[str], plan_dir: Optional[Path]) -> None:
        """[R0] Estado real do ledger (--run-id) ou contagens do plano local (--plan)."""
        def _run() -> dict[str, Any]:
            if run_id:
                return _gateway(ctx, {"action": "status", "run_id": run_id})
            if plan_dir:
                plan = _load_plan_or_fail(plan_dir)
                return {"source": "plan", "plan_sha256": plan["plan_sha256"], "counts": plan["header"]["counts"]}
            raise AvaliaValidationError("Informe --run-id ou --plan")
        execute_command(ctx, "products solar-panels status", "R0", _run, _render_human)

    @solar_panels_group.command("audit")
    @click.option("--run-id", default=None)
    @click.option("--plan", "plan_dir", type=click.Path(exists=True, file_okay=False, path_type=Path), default=None)
    @pass_ctx
    def audit_cmd(ctx: Any, run_id: Optional[str], plan_dir: Optional[Path]) -> None:
        """[R0] Eventos e itens do ledger (--run-id) ou relatório de qualidade do plano (--plan)."""
        def _run() -> dict[str, Any]:
            if run_id:
                return _gateway(ctx, {"action": "audit", "run_id": run_id})
            if plan_dir:
                _load_plan_or_fail(plan_dir)
                return json.loads((plan_dir / "quality_report.json").read_text(encoding="utf-8"))
            raise AvaliaValidationError("Informe --run-id ou --plan")
        execute_command(ctx, "products solar-panels audit", "R0", _run, _render_human)

    @solar_panels_group.command("rollback")
    @click.option("--run-id", required=True)
    @click.option("--actor-email", required=True)
    @click.option("--reason", required=True)
    @click.option("--dry-run/--apply", "dry_run", default=True, show_default=True)
    @click.option("--otp", default=None, help=OTP_HELP)
    @pass_ctx
    def rollback_cmd(ctx: Any, run_id: str, actor_email: str, reason: str, dry_run: bool, otp: Optional[str]) -> None:
        """[R2] Plano (default) ou arquivamento seguro dos drafts próprios e inalterados da execução."""
        def _run() -> dict[str, Any]:
            request = {"action": "rollback", "run_id": run_id, "actor_email": actor_email,
                       "reason": validate_reason(reason), "apply": not dry_run}
            return _gateway(ctx, request if dry_run else _with_mfa(request, otp))
        execute_command(ctx, "products solar-panels rollback", "R2", _run, _render_human, dry_run=dry_run)

    @solar_panels_group.command("snapshot-export")
    @click.option("--output", type=click.Path(path_type=Path), required=True, help="Diretório novo (fora do Git).")
    @click.option("--page-size", type=int, default=500, show_default=True, help="Entre 1 e 1000.")
    @click.option("--confirm-prod-read-only", is_flag=True, default=False,
                  help="Obrigatório em --env prod: leitura autorizada, só transações READ ONLY.")
    @pass_ctx
    def snapshot_export_cmd(ctx: Any, output: Path, page_size: int, confirm_prod_read_only: bool) -> None:
        """[R0] Snapshot integral e verificável do catálogo (paginação, contagem na origem, consistência)."""
        from cli_anything.avalia.modules import catalog_snapshot

        def _run() -> dict[str, Any]:
            if ctx.env == "prod" and not confirm_prod_read_only:
                raise AvaliaValidationError("Leitura de produção exige --confirm-prod-read-only (acesso autorizado)")
            try:
                return catalog_snapshot.export_snapshot(catalog_snapshot.PostgresSource(ctx.backend), output,
                                                        page_size=page_size)
            except (ValueError, FileExistsError) as exc:
                raise AvaliaValidationError(str(exc)) from exc
        execute_command(ctx, "products solar-panels snapshot-export", "R0", _run, _render_human)

    @solar_panels_group.command("snapshot-verify")
    @click.option("--dir", "directory", type=click.Path(exists=True, file_okay=False, path_type=Path), required=True)
    @pass_ctx
    def snapshot_verify_cmd(ctx: Any, directory: Path) -> None:
        """[R0] Revalida sha256, contagens e chaves do snapshot contra o manifesto (offline)."""
        from cli_anything.avalia.modules import catalog_snapshot

        def _run() -> dict[str, Any]:
            report = catalog_snapshot.verify_snapshot(directory)
            if not report["valid"]:
                raise AvaliaValidationError("; ".join(report["errors"]))
            return report
        execute_command(ctx, "products solar-panels snapshot-verify", "R0", _run, _render_human)

    @solar_panels_group.command("brand-review-queue")
    @click.option("--package", "package_dir", type=click.Path(exists=True, file_okay=False, path_type=Path), required=True)
    @click.option("--brand-curation", "curation_dirs", multiple=True,
                  type=click.Path(exists=True, file_okay=False, path_type=Path), help="Diretórios das ondas de curadoria.")
    @click.option("--recovery", "recovery_dir", type=click.Path(exists=True, file_okay=False, path_type=Path), default=None)
    @click.option("--output", type=click.Path(path_type=Path), required=True, help="Diretório novo (fora do Git).")
    @pass_ctx
    def brand_review_queue_cmd(ctx: Any, package_dir: Path, curation_dirs: tuple[Path, ...],
                               recovery_dir: Optional[Path], output: Path) -> None:
        """[R0] Fila de revisão humana das marcas com produtos aptos; não decide nem cadastra nada."""
        from cli_anything.avalia.modules import catalog_brand_review

        def _run() -> dict[str, Any]:
            try:
                return catalog_brand_review.build_brand_review_queue(
                    package_dir=package_dir, curation_dirs=list(curation_dirs), recovery_dir=recovery_dir,
                    output=output)
            except (ValueError, FileExistsError, KeyError) as exc:
                raise AvaliaValidationError(str(exc)) from exc
        execute_command(ctx, "products solar-panels brand-review-queue", "R0", _run, _render_human)

    @solar_panels_group.command("recovery-report")
    @click.option("--plan", "plan_dir", type=click.Path(exists=True, file_okay=False, path_type=Path), required=True)
    @click.option("--package", "package_dir", type=click.Path(exists=True, file_okay=False, path_type=Path), required=True)
    @click.option("--extraction-report", type=click.Path(exists=True, dir_okay=False, path_type=Path), required=True,
                  help="Relatório da extração de variantes (JSONL).")
    @click.option("--pdfs-dir", type=click.Path(exists=True, file_okay=False, path_type=Path), default=None)
    @click.option("--output", type=click.Path(path_type=Path), required=True, help="Diretório novo (fora do Git).")
    @pass_ctx
    def recovery_report_cmd(ctx: Any, plan_dir: Path, package_dir: Path, extraction_report: Path,
                            pdfs_dir: Optional[Path], output: Path) -> None:
        """[R0] Classifica conflitos, lacunas de eficiência e quarentena por evidência disponível."""
        from cli_anything.avalia.modules import catalog_recovery

        def _run() -> dict[str, Any]:
            try:
                return catalog_recovery.build_recovery_report(
                    plan_dir=plan_dir, package_dir=package_dir, extraction_report=extraction_report,
                    pdfs_dir=pdfs_dir, output=output)
            except (ValueError, FileExistsError, KeyError, catalog_recovery.PdfExtractionError) as exc:
                raise AvaliaValidationError(str(exc)) from exc
        execute_command(ctx, "products solar-panels recovery-report", "R0", _run, _render_human)
