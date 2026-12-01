"""Deterministic, review-only SEO metadata proposals.

Internal catalogue evidence is not independent fact checking. All proposals
require editorial review. Never turn a missing field into an unsupported claim.
"""
from __future__ import annotations

import hashlib
import json
import re
import unicodedata
from collections import defaultdict
from difflib import SequenceMatcher
from typing import Any


def clean(value: Any) -> str:
    return " ".join(str(value or "").split())


def normalized(value: Any) -> str:
    return "".join(
        c for c in unicodedata.normalize("NFKD", clean(value).casefold())
        if not unicodedata.combining(c)
    )


# Prefer concrete, sector-specific evidence over broad category names. The
# default companies.segment='installer' is not proof of an installation business.
RULES = (
    ("charging_software", "Gestão de recarga elétrica", ("gestao de recarga", "software de recarga", "charging management")),
    ("fleet_software", "Gestão de frotas elétricas", ("gestao de frotas", "fleet management")),
    ("charging_network", "Redes de recarga elétrica", ("operador de recarga", "rede de recarga", "charging network", "eletropostos", "hubs de eletromobilidade")),
    ("charging_equipment", "Carregadores veiculares", ("carregadores", "wallbox", "charging station", "ev charger")),
    ("electric_vehicles", "Mobilidade elétrica", ("veiculos eletricos", "carros eletricos", "electric vehicles", "mobilidade eletrica")),
    ("storage", "Armazenamento de energia", ("armazenamento de energia", "baterias", "bess", "energy storage")),
    ("inverters", "Inversores fotovoltaicos", ("inversores", "microinversores", "inverters")),
    ("modules", "Módulos fotovoltaicos", ("paineis solares", "modulos fotovoltaicos", "solar panels")),
    ("financing", "Financiamento de energia", ("financiamento", "credito solar", "fintech")),
    ("free_market", "Mercado livre de energia", ("mercado livre de energia", "comercializacao de energia")),
    ("maintenance", "Operação e manutenção", ("operacao e manutencao", "monitoramento e o&m")),
    ("solar_installation", "Instalação fotovoltaica", ("instaladores de energia solar", "instalacao fotovoltaica", "integracao fotovoltaica")),
    ("solar", "Energia solar", ("energia solar", "fotovoltaic")),
    ("energy", "Soluções de energia", ("gestao de energia", "energia eletrica", "energy management")),
)
ROLE_RULES = (
    ("manufacturer", ("fabricante", "manufacturer")),
    ("installer", ("instalador", "integrador", "instalacao fotovoltaica")),
    ("distributor", ("distribuidor", "revendedor", "distributor")),
    ("charging_operator", ("operador de recarga", "rede de recarga", "charging network")),
    ("fintech", ("fintech", "instituicao financeira")),
    ("software", ("software", "plataforma de gestao")),
)


def evidence_items(row: dict) -> list[dict]:
    items = []
    for key in ("categories", "products", "services", "description", "services_offered"):
        values = row.get(key) or []
        if not isinstance(values, list):
            values = [values]
        for value in values:
            label = clean(value.get("name")) if isinstance(value, dict) else clean(value)
            if label:
                items.append({"field": key, "id": value.get("id") if isinstance(value, dict) else None, "value": label})
    return items


def fingerprint(value: dict) -> str:
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False, default=str).encode()).hexdigest()


def company_proposal(row: dict) -> dict:
    evidence = evidence_items(row)
    matches = [
        (key, label) for key, label, terms in RULES
        if any(term in normalized(e["value"]) for term in terms for e in evidence)
    ]
    specific = [m for m in matches if m[0] not in ("solar", "energy", "electric_vehicles")]
    selected = specific[0] if len(specific) == 1 else matches[0] if len(matches) == 1 else None
    roles = [role for role, terms in ROLE_RULES if any(
        term in normalized(e["value"]) for term in terms for e in evidence
    )]
    name = clean(row.get("name"))
    label = selected[1] if selected else "Perfil empresarial"
    title = f"{name} — {label} | Avalia Solar"
    description = f"Conheça o perfil de {name} no Avalia Solar."
    if selected:
        description += f" Consulte as informações cadastradas sobre {label.lower()}."
    before = {key: row.get(key) for key in ("seo_title", "meta_description", "seo_description")}
    current_desc = before["seo_description"] if clean(before["seo_description"]) else before["meta_description"] if clean(before["meta_description"]) else None
    after = {
        "seo_title": before["seo_title"] if clean(before["seo_title"]) else title,
        "meta_description": before["meta_description"] if clean(before["meta_description"]) else current_desc or description,
        "seo_description": before["seo_description"] if clean(before["seo_description"]) else current_desc or description,
    }
    flags = ["institutional_research_required", "editorial_approval_required"]
    if not selected:
        flags.append("ambiguous_or_insufficient_domain_evidence")
    if len(roles) != 1:
        flags.append("role_requires_review")
    if normalized(after["meta_description"]) != normalized(after["seo_description"]):
        flags.append("description_conflict")
    if len(after["seo_title"]) > 70 or len(after["meta_description"]) > 160:
        flags.append("editorial_length_review")
    return {
        "id": row["id"], "name": name, "slug": row.get("slug"),
        "city": row.get("city"), "state": row.get("state"),
        "domain": selected[0] if selected else "unresolved",
        "domain_candidates": [m[0] for m in matches], "role_candidates": roles,
        "evidence": evidence, "institutional_source_candidates": [row["website"]] if row.get("website") else [],
        "verified_external_sources": [], "location_used": False,
        "before": before, "after": after, "before_sha256": fingerprint(before),
        "rollback": {"restore": before, "expected_current": after},
        "generated_seo_title": after["seo_title"],
        "generated_meta_description": after["meta_description"],
        "quality_gate": "review_required", "review_flags": flags,
    }


def category_proposal(row: dict) -> dict:
    name = clean(row.get("name"))
    before = {key: row.get(key) for key in ("seo_title", "seo_description")}
    description = f"Explore a categoria {name} no Avalia Solar e consulte as informações disponíveis sobre o segmento."
    after = {
        "seo_title": before["seo_title"] if clean(before["seo_title"]) else f"{name} | Avalia Solar",
        "seo_description": before["seo_description"] if clean(before["seo_description"]) else description,
    }
    return {
        "id": row["id"], "name": name, "slug": row.get("seo_url"),
        "before": before, "after": after, "before_sha256": fingerprint(before),
        "rollback": {"restore": before, "expected_current": after},
        "generated_seo_title": after["seo_title"], "generated_seo_description": after["seo_description"],
        "evidence": [{"field": k, "value": row[k]} for k in ("name", "description", "short_description", "faq_questions") if row.get(k)],
        "verified_external_sources": [], "quality_gate": "review_required",
        "review_flags": ["institutional_research_required", "editorial_approval_required"],
    }


def mark_duplicates(proposals: list[dict]) -> dict:
    """Exact and lexical similarity checks, not an embedding/semantic model."""
    exact = []
    near = []
    for field in ("seo_title", "seo_description"):
        seen = defaultdict(list)
        values = []
        for p in proposals:
            text = normalized(p["after"].get(field))
            if not text:
                continue
            seen[text].append(p["id"])
            values.append((p, text))
        for ids in seen.values():
            if len(ids) > 1:
                exact.append({"field": field, "ids": ids})
        # Bound pairwise work for very large catalogues; report the limitation.
        for i, (left, a) in enumerate(values[:1000]):
            for right, b in values[i+1:1000]:
                if a == b or min(len(a), len(b)) < 20:
                    continue
                matcher = SequenceMatcher(None, a, b, autojunk=False)
                if matcher.real_quick_ratio() >= .92 and matcher.quick_ratio() >= .92 and matcher.ratio() >= .92:
                    near.append({"field": field, "ids": [left["id"], right["id"]]})
    by_id = {p["id"]: p for p in proposals}
    for item in exact + near:
        for identifier in item["ids"]:
            flags = by_id[identifier]["review_flags"]
            if "duplicate_review" not in flags:
                flags.append("duplicate_review")
    return {"exact": exact, "lexical_near": near, "semantic_check": "not_run", "near_check_truncated": len(proposals) > 1000}


def attach_gsc(proposals: list[dict], rows: list[dict]) -> None:
    """Attach only exact company slug path matches; no inferred traffic."""
    from urllib.parse import urlsplit, unquote
    by_path = defaultdict(list)
    for row in rows:
        keys = row.get("keys") or []
        if len(keys) == 2:
            path = unquote(urlsplit(keys[0]).path).rstrip("/")
            by_path[path].append({"page": keys[0], "query": keys[1], **{k: row.get(k) for k in ("clicks", "impressions", "ctr", "position")}})
    for p in proposals:
        p["gsc_rows"] = by_path.get("/companies/" + str(p.get("slug") or ""), [])
