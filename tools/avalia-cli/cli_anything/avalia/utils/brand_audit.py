"""Read-only brand-page quality checks. Findings are triage signals, not verdicts.

The existing technical score and Google index status remain separate. Nothing in
this module changes company records, moderation state, schemas or indexation.
"""
from __future__ import annotations

import re
import unicodedata
from collections import Counter
from urllib.parse import quote, urlsplit

BASE = "https://www.avaliasolar.com.br"
UFS = frozenset("AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split())
UF_AT_END = re.compile(r"(?:[-–,/]\s*|\s+)([A-Z]{2})(?=\s*(?:[,;.]|$|CEP\b|\d{5}[- ]?\d{3}))")
TEST_MARKER = re.compile(r"^\s*(?:teste(?:\s+\d+)?|test(?:\s+\d+)?|asdf+|lorem ipsum)(?=\s|[-:.,!]|$)", re.I)


def text(value):
    return value if isinstance(value, str) else ""


def slugify(value):
    value = unicodedata.normalize("NFD", text(value).lower())
    value = "".join(c for c in value if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "-", value).strip("-")


def flag(code, severity="review", **details):
    return {"code": code, "severity": severity, **details}


def address_findings(address, city, state, latitude=None, longitude=None):
    findings = []
    address, city, state = text(address), text(city), text(state).strip().upper()
    candidates = sorted(set(UF_AT_END.findall(address)) & UFS)
    if state and state not in UFS:
        findings.append(flag("UF_NOT_BR_CODE", state=state))
    if state in UFS and len(candidates) == 1 and state != candidates[0]:
        findings.append(flag("ADDRESS_UF_CONFLICT", "blocker", declared_uf=state, address_uf=candidates[0]))
    if len(candidates) > 1:
        findings.append(flag("ADDRESS_UF_AMBIGUOUS", address_ufs=candidates))
    if not address or not city or not state:
        findings.append(flag("ADDRESS_COMPONENT_MISSING"))
    if (latitude is None) != (longitude is None):
        findings.append(flag("PARTIAL_COORDINATES", "blocker"))
    if latitude is not None and longitude is not None:
        try:
            lat, lng = float(latitude), float(longitude)
            if not (-90 <= lat <= 90 and -180 <= lng <= 180):
                findings.append(flag("COORDINATES_OUT_OF_RANGE", "blocker"))
            elif state in UFS and not (-34.5 <= lat <= 5.5 and -74.5 <= lng <= -32):
                findings.append(flag("COORDINATES_OUTSIDE_BR_BOUNDING_BOX"))
        except (TypeError, ValueError, OverflowError):
            findings.append(flag("COORDINATES_INVALID", "blocker"))
    return findings


def nodes(objects):
    """Expand @graph; don't mistake nested reviews for independent entities."""
    for obj in objects:
        if isinstance(obj, dict):
            if "@type" in obj:
                yield obj
            graph = obj.get("@graph")
            if isinstance(graph, list):
                yield from nodes(graph)


def types(obj):
    t = obj.get("@type", [])
    return t if isinstance(t, list) else [t]


def array(value):
    return value if isinstance(value, list) else [value] if isinstance(value, dict) else []


def audit_schema(raw, scope="all"):
    findings = []
    status = raw.get("status")
    if status != 200:
        return {"status": status, "audit_status": "HTTP_NOT_200", "findings": [], "certification": "BLOCKED",
                "scope": scope, "semantic_verification": "not_run"}
    if not raw.get("valid"):
        findings.append(flag("JSON_LD_MISSING_OR_PARSE_ERROR", "blocker"))
    entities = list(nodes(raw.get("objects") or []))
    ids = Counter(o.get("@id") for o in entities if isinstance(o.get("@id"), str))
    for k, count in ids.items():
        if count > 1:
            findings.append(flag("ENTITY_ID_REPEATED", entity_id=k, count=count))
    for entity in entities:
        kinds = types(entity)
        identifier = entity.get("@id")
        if "LocalBusiness" in kinds:
            findings.append(flag("LOCAL_BUSINESS_REQUIRES_LOCATION_EVIDENCE", entity_id=identifier))
        for address in array(entity.get("address")):
            geo = entity.get("geo") if isinstance(entity.get("geo"), dict) else {}
            for f in address_findings(address.get("streetAddress"), address.get("addressLocality"),
                                      address.get("addressRegion"), geo.get("latitude"), geo.get("longitude")):
                findings.append({**f, "entity_id": identifier})
        if entity.get("priceRange") in ("$", "$$", "$$$", "$$$$"):
            findings.append(flag("PRICE_RANGE_EVIDENCE_REQUIRED", entity_id=identifier))
        if entity.get("openingHours") or entity.get("openingHoursSpecification"):
            findings.append(flag("OPENING_HOURS_EVIDENCE_REQUIRED", entity_id=identifier))
        reviews = array(entity.get("review"))
        for index, review in enumerate(reviews):
            if not isinstance(review, dict):
                continue
            if TEST_MARKER.search(text(review.get("reviewBody"))):
                findings.append(flag("REVIEW_TEST_MARKER", "blocker", entity_id=identifier, review_index=index))
        if isinstance(entity.get("aggregateRating"), dict):
            rating = entity["aggregateRating"]
            try:
                if float(rating["reviewCount"]) < 1 or not float(rating.get("worstRating", 1)) <= float(rating["ratingValue"]) <= float(rating.get("bestRating", 5)):
                    findings.append(flag("AGGREGATE_RATING_INVALID", "blocker", entity_id=identifier))
            except (KeyError, TypeError, ValueError):
                findings.append(flag("AGGREGATE_RATING_REQUIRES_REVIEW", entity_id=identifier))
            findings.append(flag("AGGREGATE_RATING_PROVENANCE_REQUIRED", entity_id=identifier))
        if "FAQPage" in kinds:
            seen = set()
            for index, question in enumerate(array(entity.get("mainEntity"))):
                if not isinstance(question, dict):
                    continue
                q = text(question.get("name")).strip()
                answer = question.get("acceptedAnswer")
                a = text(answer.get("text")) if isinstance(answer, dict) else ""
                key = slugify(q)
                if not q or not a.strip():
                    findings.append(flag("FAQ_EMPTY", "blocker", question_index=index))
                if key and key in seen:
                    findings.append(flag("FAQ_DUPLICATE", question_index=index))
                seen.add(key)
                if re.search(r"\batua com\s+(?:a|o)\s+", a, re.I) or ".." in a:
                    findings.append(flag("FAQ_CONCATENATION_REVIEW", question_index=index))
                if re.search(r"garant\w*\s+(?:atendimento|economia|retorno)|clientes auditados|avaliações reais|confiável e verificada", q+" "+a, re.I):
                    findings.append(flag("FAQ_CLAIM_EVIDENCE_REQUIRED", question_index=index))
    prefixes = {
        "geo": ("ADDRESS_", "UF_", "COORDINATES_", "PARTIAL_", "LOCAL_BUSINESS_"),
        "rating": ("REVIEW_", "AGGREGATE_"),
        "entity": ("ENTITY_", "LOCAL_BUSINESS_", "JSON_LD_"),
        "claims": ("PRICE_", "OPENING_", "FAQ_CLAIM_", "AGGREGATE_RATING_PROVENANCE_"),
        "faq": ("FAQ_",),
    }
    selected = findings if scope == "all" else [f for f in findings if f["code"].startswith(prefixes[scope])]
    return {"status": status, "scope": scope, "entity_types": sorted({t for obj in entities for t in types(obj) if isinstance(t, str)}),
            "findings": selected, "finding_count": len(selected),
            "certification": "BLOCKED" if any(f["severity"] == "blocker" for f in selected) else "REVIEW_REQUIRED",
            "semantic_verification": "heuristic_only",
            "limitations": ["Not a Google rich-results test", "No independent geocoding, ownership, claim or review authenticity verification"]}


def company_rows(backend, limit=25, company_id=None):
    limit = int(limit)
    if not 1 <= limit <= 1000:
        raise ValueError("limit: 1..1000")
    predicate = f"AND id = {int(company_id)}" if company_id is not None else ""
    sql = f"""SELECT COALESCE(json_agg(row_to_json(t) ORDER BY t.id), '[]'::json)::text FROM (
      SELECT id, name, slug, city, state, address, latitude, longitude, geocoding_status
      FROM companies WHERE status = 'active' {predicate} ORDER BY id LIMIT {limit}
    ) t;"""
    rows = backend.run_sql_json(sql)
    if not isinstance(rows, list):
        raise ValueError("Inventário de empresas inválido")
    return rows


def company_url(row):
    slug = slugify(row.get("slug") or row.get("name")) or str(int(row["id"]))
    return BASE + "/companies/" + quote(slug, safe="")


def resolve_company(backend, company_id):
    rows = company_rows(backend, 1, company_id)
    if len(rows) != 1:
        raise ValueError("Empresa ativa não encontrada")
    return company_url(rows[0])


def address_audit(backend, limit=1000, company_id=None):
    rows = company_rows(backend, limit, company_id)
    results = []
    for r in rows:
        findings = address_findings(r.get("address"), r.get("city"), r.get("state"), r.get("latitude"), r.get("longitude"))
        if findings:
            results.append({"company_id": r["id"], "name": r["name"], "findings": findings})
    return {"scanned": len(rows), "limit_reached": len(rows) == limit, "candidates": results,
            "candidate_count": len(results), "geocoding": "not_performed", "applied": False}


def test_review_audit(backend, limit=100, company_id=None):
    limit = int(limit)
    if not 1 <= limit <= 1000:
        raise ValueError("limit: 1..1000")
    predicate = f"AND r.company_id = {int(company_id)}" if company_id is not None else ""
    # Status approved=1 verified against Review enum. Do not export reviewer identity.
    sql = f"""SELECT COALESCE(json_agg(row_to_json(t) ORDER BY t.id), '[]'::json)::text FROM (
      SELECT r.id, r.company_id, c.name AS company_name, r.status, r.rating,
             r.verified, r.verification_status,
             CASE WHEN COALESCE(r.comment,'') ~* '^[[:space:]]*(teste|test|asdf+|lorem ipsum)([[:space:][:punct:]]|$)'
               THEN 'test_marker' ELSE 'headline_test_marker' END AS signal
      FROM reviews r JOIN companies c ON c.id = r.company_id
      WHERE r.status = 1 {predicate} AND (
        COALESCE(r.comment,'') ~* '^[[:space:]]*(teste|test|asdf+|lorem ipsum)([[:space:][:punct:]]|$)' OR
        COALESCE(r.headline,'') ~* '^[[:space:]]*(teste|test|asdf+|lorem ipsum)([[:space:][:punct:]]|$)'
      ) ORDER BY r.id LIMIT {limit}
    ) t;"""
    rows = backend.run_sql_json(sql)
    return {"candidates": rows, "candidate_count": len(rows), "limit_reached": len(rows) == limit,
            "scope": "approved_company_reviews", "moderation": "manual_review_required", "applied": False}


def index_queue(backend, limit=25, company_id=None):
    rows = company_rows(backend, limit, company_id)
    return {"candidates": [{"company_id": r["id"], "url": company_url(r), "index_status": "not_inspected"} for r in rows],
            "limit_reached": len(rows) == limit, "scope": "active_company_candidates_not_verified_public",
            "order": "company_id", "submitted": False}


def index_coverage(backend, limit=10, company_id=None):
    if not 1 <= int(limit) <= 25:
        raise ValueError("GSC inspection limit: 1..25 per run")
    queue = index_queue(backend, limit, company_id)
    results = []
    stop = None
    for row in queue["candidates"]:
        try:
            data = backend.gsc_inspect_url(row["url"])
            results.append({**row, "index_status": "indexed_reported" if data.get("verdict") == "PASS" else "review_required",
                            "inspection": data})
        except Exception as exc:
            # Stop on the first service failure; do not burn quota with retries.
            stop = type(exc).__name__
            break
    return {"results": results, "inspected": len(results), "planned": len(queue["candidates"]),
            "remaining": len(queue["candidates"])-len(results), "stopped_on_error": stop,
            "counts": dict(Counter(r["index_status"] for r in results)), "submitted": False,
            "scope": "bounded_sample_not_sitewide_coverage"}


def brand_certification(backend, url, with_gsc=False):
    schema = audit_schema(backend.seo_structured_data(url))
    technical = backend.seo_page_audit(url) if schema["status"] == 200 else None
    indexing = None
    gsc_error = None
    if with_gsc and schema["status"] == 200:
        try:
            indexing = backend.gsc_inspect_url(url)
        except Exception as exc:
            gsc_error = type(exc).__name__
    return {"url": url, "technical": technical, "schema": schema, "indexing": indexing, "gsc_error": gsc_error,
            "certification": "BLOCKED" if schema["certification"] == "BLOCKED" or (technical and technical.get("grade") == "FAIL") else "REVIEW_REQUIRED",
            "scope": "technical_and_heuristic_only", "applied": False}
