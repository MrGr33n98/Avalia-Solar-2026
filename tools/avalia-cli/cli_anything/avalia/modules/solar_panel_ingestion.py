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
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Optional

import click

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
    seo_title = f"{fabricante} {modelo} {power_str} | Avalia Solar".replace("  ", " ").strip()
    spec_summary_parts = []
    if power_str:
        spec_summary_parts.append(f"potência de {power_str}")
    if eficiencia_pct:
        spec_summary_parts.append(f"eficiência de {eficiencia_pct}%")
    if tecnologia:
        spec_summary_parts.append(f"tecnologia {tecnologia}")
    spec_summary = ", ".join(spec_summary_parts) if spec_summary_parts else "especificações técnicas em curadoria"
    seo_description = (
        f"Ficha técnica do módulo fotovoltaico {fabricante} {modelo}: {spec_summary}. "
        f"Consulte especificações elétricas, mecânicas e térmicas no Avalia Solar."
    )[:160]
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
            "seo_title": seo_title[:70],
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


def register_solar_panel_ingestion_module(
    *,
    root_products_group: click.Group,
    pass_ctx: Callable[..., Any],
    execute_command: Callable[..., None],
) -> None:
    """Registers `avalia catalog solar-panels ...` commands (W2)."""

    @root_products_group.group("solar-panels")
    def solar_panels_group() -> None:
        """Ingestão técnica de painéis solares (W1-W16): validate, preview, dry-run, apply, status, rollback, audit."""

    @solar_panels_group.command("validate")
    @click.option("--csv", "csv_path", type=click.Path(exists=True, path_type=Path), required=True)
    @click.option("--pdfs-dir", type=click.Path(path_type=Path), default=None)
    @click.option("--provenance-csv", type=click.Path(path_type=Path), default=None)
    @pass_ctx
    def validate_cmd(ctx: Any, csv_path: Path, pdfs_dir: Optional[Path], provenance_csv: Optional[Path]) -> None:
        """[R0] Valida estrutura, colunas, unicidade de IDs e regras técnicas do dataset CSV."""
        def _run() -> dict[str, Any]:
            res = run_solar_panel_dry_run(csv_path, pdfs_dir=pdfs_dir, provenance_csv=provenance_csv)
            return {
                "status": "ok" if not res["dataset"]["missing_expected_columns"] else "error",
                "dataset": res["dataset"],
                "eligibility": res["eligibility"],
                "visual_engine_distribution": res["visual_engine_distribution"],
                "datasheets": res["datasheets"],
            }
        execute_command(ctx, "products solar-panels validate", "R0", _run, _render_human)

    @solar_panels_group.command("preview")
    @click.option("--csv", "csv_path", type=click.Path(exists=True, path_type=Path), required=True)
    @click.option("--pdfs-dir", type=click.Path(path_type=Path), default=None)
    @click.option("--limit", type=int, default=5, show_default=True)
    @pass_ctx
    def preview_cmd(ctx: Any, csv_path: Path, pdfs_dir: Optional[Path], limit: int) -> None:
        """[R0] Exibe prévia normalizada dos primeiros N registros com template visual e SEO."""
        def _run() -> dict[str, Any]:
            res = run_solar_panel_dry_run(csv_path, pdfs_dir=pdfs_dir)
            return {
                "total_rows": res["dataset"]["total_rows"],
                "commercial_policy": res["commercial_policy"],
                "preview": res["sample_payloads"][: max(1, min(limit, 50))],
            }
        execute_command(ctx, "products solar-panels preview", "R0", _run, _render_human)

    @solar_panels_group.command("dry-run")
    @click.option("--csv", "csv_path", type=click.Path(exists=True, path_type=Path), required=True)
    @click.option("--pdfs-dir", type=click.Path(path_type=Path), default=None)
    @click.option("--provenance-csv", type=click.Path(path_type=Path), default=None)
    @click.option("--report-dir", type=click.Path(path_type=Path), default=Path("documents/reports/solar-panel-ingestion-v1"))
    @click.option("--reconcile-db/--no-reconcile-db", default=False, help="Consulta read-only em brands/companies do ambiente ativo.")
    @pass_ctx
    def dry_run_cmd(
        ctx: Any,
        csv_path: Path,
        pdfs_dir: Optional[Path],
        provenance_csv: Optional[Path],
        report_dir: Path,
        reconcile_db: bool,
    ) -> None:
        """[R0] Executa dry-run completo dos 11.902 painéis e gera relatórios auditáveis (sem escrita no banco)."""
        def _run() -> dict[str, Any]:
            brands: list[dict[str, Any]] = []
            companies: list[dict[str, Any]] = []
            if reconcile_db:
                sql = (
                    "SELECT json_build_object("
                    "'brands', COALESCE((SELECT json_agg(json_build_object('id', id, 'name', name, 'slug', slug)) FROM brands), '[]'::json),"
                    "'companies', COALESCE((SELECT json_agg(json_build_object('id', id, 'name', name, 'slug', slug, 'status', status)) FROM companies), '[]'::json)"
                    ");"
                )
                parsed = ctx.backend.run_sql_json(sql) or {}
                if isinstance(parsed, dict):
                    brands = parsed.get("brands") or []
                    companies = parsed.get("companies") or []
            res = run_solar_panel_dry_run(
                csv_path,
                pdfs_dir=pdfs_dir,
                provenance_csv=provenance_csv,
                existing_brands=brands,
                existing_companies=companies,
                report_dir=report_dir,
            )
            res["report_dir"] = str(report_dir)
            res.pop("sample_payloads", None)
            return res
        execute_command(ctx, "products solar-panels dry-run", "R0", _run, _render_human)

    @solar_panels_group.command("status")
    @click.option("--checkpoint", type=click.Path(path_type=Path), default=Path("documents/reports/solar-panel-ingestion-v1/checkpoint.json"))
    @pass_ctx
    def status_cmd(ctx: Any, checkpoint: Path) -> None:
        """[R0] Exibe estado do checkpoint de ingestão em massa."""
        def _run() -> dict[str, Any]:
            if not checkpoint.is_file():
                return {"status": "not_started", "checkpoint": str(checkpoint)}
            return json.loads(checkpoint.read_text(encoding="utf-8"))
        execute_command(ctx, "products solar-panels status", "R0", _run, _render_human)

    @solar_panels_group.command("audit")
    @click.option("--report-dir", type=click.Path(path_type=Path), default=Path("documents/reports/solar-panel-ingestion-v1"))
    @pass_ctx
    def audit_cmd(ctx: Any, report_dir: Path) -> None:
        """[R0] Lê o último relatório de dry-run e trilha de auditoria."""
        def _run() -> dict[str, Any]:
            summary_path = report_dir / "dry_run_summary.json"
            if not summary_path.is_file():
                return {"status": "no_report_found", "report_dir": str(report_dir)}
            data = json.loads(summary_path.read_text(encoding="utf-8"))
            data.pop("sample_payloads", None)
            return data
        execute_command(ctx, "products solar-panels audit", "R0", _run, _render_human)

    @solar_panels_group.command("apply")
    @click.option("--csv", "csv_path", type=click.Path(exists=True, path_type=Path), required=True)
    @click.option("--reason", required=True, help="Motivo auditado da operação (obrigatório em Plan/Apply).")
    @click.option("--limit", type=int, default=20, show_default=True, help="Limite de registros por lote piloto.")
    @click.option("--offset", type=int, default=0, show_default=True)
    @click.option("--checkpoint", type=click.Path(path_type=Path), default=Path("documents/reports/solar-panel-ingestion-v1/checkpoint.json"))
    @click.option("--dry-run/--apply", "dry_run", default=True, show_default=True)
    @pass_ctx
    def apply_cmd(
        ctx: Any,
        csv_path: Path,
        reason: str,
        limit: int,
        offset: int,
        checkpoint: Path,
        dry_run: bool,
    ) -> None:
        """[R2] Plan/Apply controlado para inserir produtos técnicos em draft via validações Rails (nunca publica automaticamente)."""
        def _run() -> dict[str, Any]:
            if not dry_run:
                raise click.ClickException("Escrita bloqueada: ingestão ainda não está validada")
            with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
                rows = list(csv.DictReader(f))[offset : offset + limit]
            normalized = [normalize_panel_row(r) for r in rows]
            eligible = [n for n in normalized if n["eligible_for_draft_import"]]
            plan = {
                "mode": "dry_run" if dry_run else "apply",
                "reason": reason,
                "offset": offset,
                "limit": limit,
                "eligible_in_slice": len(eligible),
                "quarantined_in_slice": len(normalized) - len(eligible),
                "commercial_policy": {"status": "draft", "price": None, "price_mode": "hidden", "featured": False},
            }
            if dry_run:
                return plan

            # Write via Rails ActiveRecord models (respects validations, Pundit/policies & callbacks)
            payload_json = json.dumps(eligible, ensure_ascii=False)
            ruby_script = f"""
require 'json'
rows = JSON.parse({json.dumps(payload_json)})
panel_cat = Category.find_by(seo_url: 'paineis-solares') || Category.find_by('LOWER(name) LIKE ?', '%pain%')
created_ids = []
skipped_skus = []
errors = []

rows.each do |item|
  if Product.exists?(sku: item['sku'])
    skipped_skus << item['sku']
    next
  end
  product = Product.new(
    name: item['name'],
    sku: item['sku'],
    status: 'draft',
    price: nil,
    price_mode: 'hidden',
    featured: false,
    seo_title: item.dig('seo', 'seo_title'),
    seo_description: item.dig('seo', 'seo_description')
  )
  product.categories << panel_cat if panel_cat
  if product.save
    created_ids << product.id
  else
    errors << {{ sku: item['sku'], errors: product.errors.full_messages }}
  end
end
puts JSON.generate({{ created_ids: created_ids, skipped_skus: skipped_skus, errors: errors }})
"""
            output = ctx.backend.rails_runner(ruby_script)
            result = json.loads(output.strip().splitlines()[-1])
            checkpoint.parent.mkdir(parents=True, exist_ok=True)
            ckpt_data = {
                "updated_at": datetime.now(timezone.utc).isoformat(),
                "reason": reason,
                "offset": offset,
                "limit": limit,
                "created_ids": result.get("created_ids", []),
                "skipped_skus": result.get("skipped_skus", []),
                "errors": result.get("errors", []),
            }
            checkpoint.write_text(json.dumps(ckpt_data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
            return {**plan, "result": result, "checkpoint": str(checkpoint)}

        execute_command(ctx, "products solar-panels apply", "R2", _run, _render_human, dry_run=dry_run)

    @solar_panels_group.command("rollback")
    @click.option("--checkpoint", type=click.Path(exists=True, path_type=Path), required=True)
    @click.option("--reason", required=True)
    @click.option("--dry-run/--apply", "dry_run", default=True, show_default=True)
    @pass_ctx
    def rollback_cmd(ctx: Any, checkpoint: Path, reason: str, dry_run: bool) -> None:
        """[R2] Arquiva/remove com segurança apenas os rascunhos criados pelo checkpoint informado."""
        def _run() -> dict[str, Any]:
            if not dry_run:
                raise click.ClickException("Rollback bloqueado: ledger ainda não está validado")
            ckpt = json.loads(checkpoint.read_text(encoding="utf-8"))
            ids = [int(i) for i in ckpt.get("created_ids", [])]
            if dry_run or not ids:
                return {"mode": "dry_run", "reason": reason, "target_draft_ids": ids, "count": len(ids)}
            ruby_script = f"""
require 'json'
ids = {json.dumps(ids)}
archived = Product.where(id: ids, status: 'draft').update_all(status: 'archived')
puts JSON.generate({{ archived_count: archived, ids: ids }})
"""
            output = ctx.backend.rails_runner(ruby_script)
            return {"mode": "apply", "reason": reason, "result": json.loads(output.strip().splitlines()[-1])}
        execute_command(ctx, "products solar-panels rollback", "R2", _run, _render_human, dry_run=dry_run)
