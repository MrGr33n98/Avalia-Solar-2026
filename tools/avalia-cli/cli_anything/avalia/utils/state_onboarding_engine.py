"""State-level company curation, SEO enrichment, SQL generation, and Spaces logo attachment engine.

Reuses AvaliaBackend (local Docker or prod SSH) and pure-Python SigV4 DigitalOcean Spaces upload
to onboard entire Brazilian state company cohorts with zero Rails boot and zero OOM risk.
"""

from __future__ import annotations

import base64
import concurrent.futures
import csv
import hashlib
import html
import json
import os
import re
import secrets
import shlex
import ssl
import string
import subprocess
import unicodedata
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path
from typing import Any, Callable, Dict, Iterable, List, Optional, Sequence, Set, Tuple

from cli_anything.avalia.utils.avalia_backend import (
    DEFAULT_PROD_SSH_TARGET,
    AvaliaBackendError,
    AvaliaValidationError,
    get_spaces_url,
    sql_literal,
    upload_spaces_object,
)

UF_NAMES: Dict[str, str] = {
    "AC": "Acre",
    "AL": "Alagoas",
    "AM": "Amazonas",
    "AP": "Amapá",
    "BA": "Bahia",
    "CE": "Ceará",
    "DF": "Distrito Federal",
    "ES": "Espírito Santo",
    "GO": "Goiás",
    "MA": "Maranhão",
    "MG": "Minas Gerais",
    "MS": "Mato Grosso do Sul",
    "MT": "Mato Grosso",
    "PA": "Pará",
    "PB": "Paraíba",
    "PE": "Pernambuco",
    "PI": "Piauí",
    "PR": "Paraná",
    "RJ": "Rio de Janeiro",
    "RN": "Rio Grande do Norte",
    "RO": "Rondônia",
    "RR": "Roraima",
    "RS": "Rio Grande do Sul",
    "SC": "Santa Catarina",
    "SE": "Sergipe",
    "SP": "São Paulo",
    "TO": "Tocantins",
}

RESERVED_NATIONAL_SLUGS: Set[str] = {
    "aldo-solar",
    "byd",
    "byd-brasil",
    "canadian-solar",
    "canadian-solar-brasil",
    "deye",
    "deye-brasil",
    "fronius",
    "fronius-brasil",
    "ge-energias-renovaveis",
    "goodwe",
    "goodwe-brasil",
    "growatt",
    "growatt-brasil",
    "intelbras",
    "jinko-solar",
    "jinko-solar-brasil",
    "longi-solar",
    "neosolar",
    "solis",
    "sungrow",
    "sungrow-brasil",
    "trina-solar",
    "trina-solar-brasil",
    "weg",
    "weg-solar",
}

BAD_LOGO_URL_PATTERNS: Tuple[str, ...] = (
    "static.cdninstagram.com",
    "static.xx.fbcdn.net/rsrc.php",
    "static.licdn.com/aero-v1",
    "instagram.com/static",
    "facebook.com/images",
    "default-avatar",
    "blank",
    "placeholder",
    "1x1",
    "pixel",
)

UA_BROWSER = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
)
UA_PREVIEW = "WhatsApp/2.23.20.0"

_BASE36_ALPHABET = string.digits + string.ascii_lowercase


def slugify(text: str) -> str:
    norm = unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode("ascii")
    cleaned = re.sub(r"[^a-z0-9]+", "-", norm.lower()).strip("-")
    return re.sub(r"-{2,}", "-", cleaned)


def clean_digits(val: Optional[str]) -> str:
    return re.sub(r"\D", "", str(val or ""))


def format_cnpj(digits: str) -> str:
    if len(digits) == 14:
        return f"{digits[:2]}.{digits[2:5]}.{digits[5:8]}/{digits[8:12]}-{digits[12:]}"
    return ""


def parse_year(raw: Optional[str]) -> Optional[int]:
    m = re.search(r"(19\d{2}|20\d{2})", str(raw or ""))
    return int(m.group(1)) if m else None


def normalize_url(url: Optional[str]) -> str:
    cleaned = str(url or "").strip()
    if not cleaned:
        return ""
    if not re.match(r"^https?://", cleaned, re.I):
        cleaned = "https://" + cleaned
    return cleaned


def parse_list_field(raw: Optional[str]) -> List[str]:
    text = str(raw or "").strip()
    if not text:
        return []
    if text.startswith("["):
        try:
            parsed = json.loads(text)
            if isinstance(parsed, list):
                return [str(item).strip() for item in parsed if str(item).strip()]
        except Exception:
            pass
    return [part.strip().strip('"').strip("'") for part in text.split(",") if part.strip()]


def read_csv_rows(path: Path) -> List[Dict[str, str]]:
    if not path.exists():
        raise AvaliaValidationError(f"Arquivo CSV não encontrado: {path}")
    raw_head = path.read_text(encoding="utf-8-sig", errors="replace").splitlines()
    if not raw_head:
        return []
    first_line = raw_head[0]
    delimiter = ";" if first_line.count(";") >= first_line.count(",") else ","
    with path.open(encoding="utf-8-sig", newline="") as handle:
        return [dict(row) for row in csv.DictReader(handle, delimiter=delimiter)]


def trim_sentence(text: str, max_len: int = 158) -> str:
    compact = re.sub(r"\s+", " ", text).strip()
    if len(compact) <= max_len:
        return compact
    cut = compact[: max_len - 1]
    if " " in cut:
        cut = cut.rsplit(" ", 1)[0].rstrip(",;:-")
    return cut.rstrip(".") + "."


def build_seo_title(name: str, city: str, state: str) -> str:
    uf = state.upper()
    candidates = [
        f"{name} | Energia Solar em {city}-{uf}",
        f"{name} | Solar em {city}-{uf}",
        f"{name} em {city}-{uf} | Avalia Solar",
        f"{name} ({city}-{uf})",
    ]
    for cand in candidates:
        if len(cand) <= 60:
            return cand
    suffix = f" ({city}-{uf})"
    max_name = max(12, 60 - len(suffix))
    snippet = name[:max_name]
    short_name = snippet.rsplit(" ", 1)[0] if " " in snippet else snippet
    return f"{short_name}{suffix}"


def build_meta_description(
    *,
    name: str,
    city: str,
    state: str,
    neighborhood: str,
    services: Sequence[str],
    project_types: Sequence[str],
    phone: str,
    whatsapp: str,
    website: str,
    instagram: str,
    founded_year: Optional[int],
) -> str:
    uf = state.upper()
    channels: List[str] = []
    if whatsapp:
        channels.append("WhatsApp")
    elif phone:
        channels.append("telefone")
    if website:
        channels.append("site")
    if instagram:
        channels.append("Instagram")

    loc = f"{city}-{uf} ({neighborhood})" if neighborhood else f"{city}-{uf}"
    if services:
        base = f"{name} em {loc}: {', '.join(services[:3]).lower()} em energia solar."
    elif project_types:
        base = f"{name} em {loc}: soluções fotovoltaicas {', '.join(project_types[:3]).lower()}."
    elif founded_year:
        base = f"{name}: empresa de energia solar em {loc}, fundada em {founded_year}."
    else:
        base = f"{name}: empresa de energia solar em {loc}."

    if channels:
        cta = f" Veja {', '.join(channels[:3])}, dados cadastrais e avaliações no Avalia Solar."
    else:
        cta = " Consulte dados cadastrais, serviços e avaliações de clientes no Avalia Solar."
    return trim_sentence(base + cta, 158)


def build_description(
    *,
    name: str,
    orig_desc: str,
    city: str,
    state: str,
    state_name: str,
    neighborhood: str,
    cep: str,
    address: str,
    founded_year: Optional[int],
    opening_date: str,
    cnpj_fmt: str,
    cnae: str,
    registered_activity: str,
    company_size: str,
    project_types: Sequence[str],
    services: Sequence[str],
    brands: Sequence[str],
) -> str:
    uf = state.upper()
    is_placeholder = "consta em uma base cadastral empresarial" in orig_desc

    parts: List[str] = []
    if orig_desc and not is_placeholder:
        parts.append(orig_desc.rstrip(".") + ".")
    else:
        loc_detail = f"no bairro {neighborhood}, em {city} ({uf})" if neighborhood else f"em {city} ({uf})"
        parts.append(f"{name} é uma empresa do setor de energia solar localizada {loc_detail}.")

    facts: List[str] = []
    if opening_date:
        facts.append(f"aberta em {opening_date}")
    elif founded_year:
        facts.append(f"fundada em {founded_year}")
    if cnpj_fmt:
        facts.append(f"CNPJ {cnpj_fmt}")
    if company_size:
        facts.append(f"porte {company_size}")

    if registered_activity and cnae:
        fact_prefix = f" ({', '.join(facts)})" if facts else ""
        parts.append(
            f"Registrada na Receita Federal{fact_prefix}, tem como atividade principal "
            f"{registered_activity.lower()} (CNAE {cnae})."
        )
    elif facts:
        parts.append(f"Dados cadastrais: {', '.join(facts)}.")

    if project_types:
        parts.append(f"Atende projetos {', '.join(project_types).lower()}.")
    if services:
        parts.append(f"Serviços divulgados: {', '.join(services)}.")
    if brands:
        parts.append(f"Equipamentos citados: {', '.join(brands)}.")
    if cep and cep not in address:
        parts.append(f"Região de atendimento em {city} e {state_name} (CEP {cep}).")

    parts.append(
        f"No Avalia Solar você consulta os canais oficiais de {name} e pode ler ou publicar "
        f"avaliações reais de clientes em {city}-{uf}."
    )
    return " ".join(parts)


def build_seo_description(
    *,
    name: str,
    city: str,
    state: str,
    state_name: str,
    registered_activity: str,
    services: Sequence[str],
) -> str:
    uf = state.upper()
    if services:
        return trim_sentence(
            f"{name} ({city}-{uf}): empresa de energia solar com atuação em {', '.join(services[:4]).lower()}. "
            f"Compare reputação, contato e avaliações de clientes sobre energia fotovoltaica em {city} e {state_name}.",
            260,
        )
    act_txt = f" com atividade principal de {registered_activity.lower()}" if registered_activity else ""
    return trim_sentence(
        f"{name} ({city}-{uf}): empresa de energia solar{act_txt}. "
        f"Confira dados cadastrais, canais de contato e avaliações de clientes sobre energia solar fotovoltaica em {city} e região.",
        260,
    )


def build_seo_keywords(name: str, city: str, state: str, state_name: str) -> str:
    city_l = city.lower()
    uf_l = state.lower()
    kws = [
        name.lower(),
        f"energia solar {city_l}",
        f"energia solar {city_l} {uf_l}",
        f"placa solar {city_l}",
        f"empresa de energia solar em {city_l}",
        f"instalacao de painel solar {city_l}",
        f"energia solar {state_name.lower()}",
    ]
    return ", ".join(dict.fromkeys(kws))


def resolve_segment_and_categories(
    *,
    segment: str,
    registered_activity: str,
    name: str,
    project_types: Sequence[str],
    services: Sequence[str],
) -> Tuple[str, int, List[int]]:
    seg = (segment or "").strip().lower()
    act_l = (registered_activity or "").lower()
    name_l = (name or "").lower()

    if not seg:
        if any(k in act_l for k in ("instalação", "manutenção", "construção", "obras", "arquitetura")):
            seg = "installer"
        elif any(k in act_l for k in ("engenharia", "geração", "geradores")):
            seg = "integrator"
        elif "atacadista" in act_l:
            seg = "distributor"
        elif any(k in act_l for k in ("varejista", "comércio", "aluguel", "locação")):
            seg = "supplier"
        else:
            seg = "installer"

    cats: Set[int] = {70}  # energia-solar
    if seg in ("installer", "integrator") or any(k in name_l for k in ("instaladora", "engenharia")):
        cats.add(71)  # instaladores-energia-solar

    pt_joined = " ".join(p.lower() for p in project_types)
    sv_joined = " ".join(s.lower() for s in services)

    if "residenc" in pt_joined:
        cats.add(72)
    if "comerc" in pt_joined or "industr" in pt_joined:
        cats.add(73)
    if "rural" in pt_joined or "rurais" in pt_joined:
        cats.add(74)
    if any(k in sv_joined or k in name_l for k in ("o&m", "monitoramento", "manutenção", "limpeza", "clean")):
        cats.add(80)
    if "financiamento" in sv_joined:
        cats.add(81)

    primary_category_id = 71 if 71 in cats else 70
    return seg, primary_category_id, sorted(cats)


def curate_state_dataset(
    *,
    state: str,
    main_rows: Sequence[Dict[str, str]],
    curadoria_rows: Optional[Sequence[Dict[str, str]]] = None,
    existing_slugs: Optional[Iterable[str]] = None,
    existing_cnpjs: Optional[Iterable[str]] = None,
) -> Dict[str, Any]:
    uf = (state or "").strip().upper()
    if uf not in UF_NAMES:
        raise AvaliaValidationError(f"UF brasileira inválida: '{state}'. Use uma sigla válida (ex: MS, GO, MG, SP).")
    state_name = UF_NAMES[uf]

    cur_by_slug: Dict[str, Dict[str, str]] = {}
    if curadoria_rows:
        for row in curadoria_rows:
            s = (row.get("slug") or "").strip()
            if s:
                cur_by_slug[s] = row

    used_slugs: Set[str] = {s.strip().lower() for s in (existing_slugs or []) if s and s.strip()} | set(
        RESERVED_NATIONAL_SLUGS
    )
    used_cnpjs: Set[str] = {clean_digits(c) for c in (existing_cnpjs or []) if clean_digits(c)}

    name_counts = Counter(re.sub(r"\s+", " ", (r.get("name") or "").strip()).lower() for r in main_rows)

    curated: List[Dict[str, Any]] = []
    logo_targets: List[Dict[str, Any]] = []
    skipped: List[Dict[str, str]] = []
    cities_counter: Counter[str] = Counter()

    for r in main_rows:
        orig_slug = (r.get("slug") or "").strip()
        cur = cur_by_slug.get(orig_slug, {})
        name = re.sub(r"\s+", " ", (r.get("name") or cur.get("name") or "").strip())
        city = re.sub(r"\s+", " ", (r.get("city") or cur.get("city") or "").strip())
        if not name or not city:
            skipped.append({"name": name, "city": city, "reason": "missing_name_or_city"})
            continue

        cnpj = clean_digits(r.get("cnpj") or cur.get("cnpj") or "")
        if cnpj and len(cnpj) != 14:
            cnpj = ""
        if cnpj and cnpj in used_cnpjs:
            skipped.append({"name": name, "city": city, "reason": f"duplicate_cnpj:{cnpj}"})
            continue

        base_slug = slugify(name)
        city_slug = slugify(city)
        if name_counts[name.lower()] > 1 or base_slug in used_slugs:
            candidate_slug = base_slug if base_slug.endswith(f"-{city_slug}") else f"{base_slug}-{city_slug}"
        else:
            candidate_slug = base_slug

        if candidate_slug in used_slugs:
            candidate_slug = f"{candidate_slug}-{uf.lower()}"
        suffix_idx = 2
        while candidate_slug in used_slugs:
            candidate_slug = f"{base_slug}-{city_slug}-{suffix_idx}"
            suffix_idx += 1

        used_slugs.add(candidate_slug)
        if cnpj:
            used_cnpjs.add(cnpj)

        website = normalize_url(r.get("website") or cur.get("website") or "")
        instagram = normalize_url(r.get("instagram") or cur.get("instagram") or "")
        facebook = normalize_url(r.get("facebook") or cur.get("facebook") or "")
        linkedin = normalize_url(r.get("linkedin") or cur.get("linkedin") or "")

        phone = clean_digits(r.get("phone") or cur.get("phone") or cur.get("phone_registered") or "")
        phone_alt = clean_digits(r.get("phone_alt") or cur.get("phone_alt") or cur.get("phone_alt_registered") or "")
        whatsapp = clean_digits(r.get("whatsapp") or cur.get("whatsapp") or "")
        if whatsapp:
            whatsapp_enabled = True
            whatsapp_url = f"https://wa.me/{whatsapp}" if whatsapp.startswith("55") else f"https://wa.me/55{whatsapp}"
        else:
            whatsapp_enabled = False
            whatsapp_url = ""

        email = (r.get("email") or cur.get("email") or "").strip()
        email_public = (r.get("email_public") or cur.get("email_public") or "").strip()

        neighborhood = (cur.get("neighborhood") or "").strip()
        cep = (cur.get("postal_code") or "").strip()
        address = (r.get("address") or cur.get("address_commercial") or cur.get("address_registered") or "").strip()
        if not address:
            addr_parts = [p for p in (neighborhood, f"{city} - {uf}", f"CEP {cep}" if cep else "") if p]
            address = ", ".join(addr_parts)

        opening_date = (cur.get("opening_date") or "").strip()
        founded_year = parse_year(r.get("founded_year") or opening_date)
        working_hours = (r.get("working_hours") or cur.get("working_hours") or "").strip()
        coverage_states = (r.get("coverage_states") or cur.get("coverage_states") or uf).strip() or uf

        lat_raw = (r.get("latitude") or "").strip()
        lng_raw = (r.get("longitude") or "").strip()
        latitude = float(lat_raw) if lat_raw else None
        longitude = float(lng_raw) if lng_raw else None

        project_types = parse_list_field(r.get("project_types") or cur.get("project_types"))
        services_offered = parse_list_field(r.get("services_offered") or cur.get("services_offered"))
        equipment_brands = parse_list_field(r.get("equipment_brands") or cur.get("equipment_brands"))
        niche_tags = parse_list_field(r.get("niche_tags") or cur.get("niche_tags"))

        registered_activity = (cur.get("registered_activity") or "").strip()
        cnae = (cur.get("cnae_principal") or "").strip()
        company_size = (cur.get("company_size") or "").strip()

        segment, primary_cat_id, cat_ids = resolve_segment_and_categories(
            segment=r.get("segment") or cur.get("segment") or "",
            registered_activity=registered_activity,
            name=name,
            project_types=project_types,
            services=services_offered,
        )

        description = build_description(
            name=name,
            orig_desc=(r.get("description") or "").strip(),
            city=city,
            state=uf,
            state_name=state_name,
            neighborhood=neighborhood,
            cep=cep,
            address=address,
            founded_year=founded_year,
            opening_date=opening_date,
            cnpj_fmt=format_cnpj(cnpj),
            cnae=cnae,
            registered_activity=registered_activity,
            company_size=company_size,
            project_types=project_types,
            services=services_offered,
            brands=equipment_brands,
        )
        seo_title = build_seo_title(name, city, uf)
        meta_description = build_meta_description(
            name=name,
            city=city,
            state=uf,
            neighborhood=neighborhood,
            services=services_offered,
            project_types=project_types,
            phone=phone,
            whatsapp=whatsapp,
            website=website,
            instagram=instagram,
            founded_year=founded_year,
        )
        seo_description = build_seo_description(
            name=name,
            city=city,
            state=uf,
            state_name=state_name,
            registered_activity=registered_activity,
            services=services_offered,
        )
        seo_keywords = build_seo_keywords(name, city, uf, state_name)

        if whatsapp_url:
            cta_label, cta_type, cta_url = "Chamar no WhatsApp", "whatsapp", whatsapp_url
        elif phone:
            cta_label, cta_type, cta_url = "Ligar agora", "phone", f"tel:+55{phone}"
        elif website:
            cta_label, cta_type, cta_url = "Visitar site", "website", website
        elif instagram:
            cta_label, cta_type, cta_url = "Ver Instagram", "instagram", instagram
        else:
            cta_label, cta_type, cta_url = "", "", ""

        curated_row: Dict[str, Any] = {
            "name": name,
            "slug": candidate_slug,
            "description": description,
            "website": website,
            "phone": phone,
            "phone_alt": phone_alt,
            "whatsapp": whatsapp,
            "whatsapp_enabled": whatsapp_enabled,
            "whatsapp_url": whatsapp_url,
            "email": email,
            "email_public": email_public,
            "address": address,
            "state": uf,
            "city": city,
            "country_code": "BR",
            "cnpj": cnpj,
            "instagram": instagram,
            "facebook": facebook,
            "linkedin": linkedin,
            "working_hours": working_hours,
            "founded_year": founded_year,
            "coverage_states": coverage_states,
            "latitude": latitude,
            "longitude": longitude,
            "segment": segment,
            "project_types": project_types,
            "services_offered": services_offered,
            "equipment_brands": equipment_brands,
            "niche_tags": niche_tags,
            "seo_title": seo_title,
            "meta_description": meta_description,
            "seo_description": seo_description,
            "seo_keywords": seo_keywords,
            "cta_primary_label": cta_label,
            "cta_primary_type": cta_type,
            "cta_primary_url": cta_url,
            "primary_category_id": primary_cat_id,
            "category_ids": cat_ids,
        }
        curated.append(curated_row)
        cities_counter[city] += 1

        cur_logo = (cur.get("logo_url") or "").strip()
        if cur_logo or website or instagram or facebook or linkedin:
            logo_targets.append(
                {
                    "slug": candidate_slug,
                    "name": name,
                    "city": city,
                    "state": uf,
                    "curated_logo_url": cur_logo,
                    "website": website,
                    "instagram": instagram,
                    "facebook": facebook,
                    "linkedin": linkedin,
                }
            )

    indexable_cities = [city for city, count in cities_counter.items() if count >= 3]
    summary = {
        "state": uf,
        "state_name": state_name,
        "input_count": len(main_rows),
        "curated_count": len(curated),
        "skipped_count": len(skipped),
        "distinct_cities": len(cities_counter),
        "indexable_cities_gte_3": len(indexable_cities),
        "logo_candidates_count": len(logo_targets),
        "max_seo_title_len": max((len(r["seo_title"]) for r in curated), default=0),
        "max_meta_description_len": max((len(r["meta_description"]) for r in curated), default=0),
        "ellipsis_meta_count": sum(1 for r in curated if "…" in r["meta_description"]),
        "with_founded_year": sum(1 for r in curated if r["founded_year"]),
        "with_address": sum(1 for r in curated if r["address"]),
        "with_cta": sum(1 for r in curated if r["cta_primary_url"]),
        "top_cities": [{"city": c, "count": n} for c, n in cities_counter.most_common(15)],
    }
    return {
        "summary": summary,
        "curated": curated,
        "logo_targets": logo_targets,
        "skipped": skipped,
    }


def _sql_str(val: Any) -> str:
    if val is None or val == "":
        return "NULL"
    return sql_literal(str(val))


def _sql_num(val: Any) -> str:
    if val is None or val == "":
        return "NULL"
    return str(val)


def build_import_sql(curated_rows: Sequence[Dict[str, Any]]) -> str:
    lines = ["BEGIN;"]
    for row in curated_rows:
        cat_values = ",".join(f"({int(cid)})" for cid in row["category_ids"])
        pt_json = json.dumps(row["project_types"], ensure_ascii=False)
        sv_json = json.dumps(row["services_offered"], ensure_ascii=False)
        br_json = json.dumps(row["equipment_brands"], ensure_ascii=False)
        nt_json = json.dumps(row["niche_tags"], ensure_ascii=False)
        lines.append(
            f"""WITH ins AS (
  INSERT INTO companies (
    name, slug, description, website, phone, phone_alt, whatsapp, whatsapp_enabled, whatsapp_url,
    email, email_public, address, state, city, country_code, cnpj,
    instagram, facebook, linkedin, working_hours, founded_year, coverage_states,
    latitude, longitude,
    segment, project_types, services_offered, equipment_brands, niche_tags,
    seo_title, meta_description, seo_description, seo_keywords,
    cta_primary_label, cta_primary_type, cta_primary_url,
    moderation_status, business_verification_status, status,
    plan_id, intent_tier, primary_category_id,
    submitted_at, approved_at, created_at, updated_at
  ) VALUES (
    {_sql_str(row['name'])}, {_sql_str(row['slug'])}, {_sql_str(row['description'])}, {_sql_str(row['website'])},
    {_sql_str(row['phone'])}, {_sql_str(row['phone_alt'])}, {_sql_str(row['whatsapp'])}, {'TRUE' if row['whatsapp_enabled'] else 'FALSE'}, {_sql_str(row['whatsapp_url'])},
    {_sql_str(row['email'])}, {_sql_str(row['email_public'])}, {_sql_str(row['address'])}, {_sql_str(row['state'])}, {_sql_str(row['city'])}, 'BR', {_sql_str(row['cnpj'])},
    {_sql_str(row['instagram'])}, {_sql_str(row['facebook'])}, {_sql_str(row['linkedin'])}, {_sql_str(row['working_hours'])}, {_sql_num(row['founded_year'])}, {_sql_str(row['coverage_states'])},
    {_sql_num(row['latitude'])}, {_sql_num(row['longitude'])},
    {_sql_str(row['segment'])}, {_sql_str(pt_json)}::jsonb, {_sql_str(sv_json)}::jsonb,
    {_sql_str(br_json)}::jsonb, {_sql_str(nt_json)}::jsonb,
    {_sql_str(row['seo_title'])}, {_sql_str(row['meta_description'])}, {_sql_str(row['seo_description'])}, {_sql_str(row['seo_keywords'])},
    {_sql_str(row['cta_primary_label'])}, {_sql_str(row['cta_primary_type'])}, {_sql_str(row['cta_primary_url'])},
    'approved', 'unverified', 'active',
    1, 'free', {int(row['primary_category_id'])},
    NOW(), NOW(), NOW(), NOW()
  )
  ON CONFLICT (slug) DO NOTHING
  RETURNING id
)
INSERT INTO categories_companies (company_id, category_id)
SELECT ins.id, cid FROM ins CROSS JOIN (VALUES {cat_values}) AS t(cid);"""
        )
    lines.append("COMMIT;")
    return "\n".join(lines) + "\n"


def write_curation_artifacts(
    *,
    state: str,
    curated_bundle: Dict[str, Any],
    out_dir: Path,
) -> Dict[str, str]:
    out_dir.mkdir(parents=True, exist_ok=True)
    uf_l = state.strip().lower()
    csv_path = out_dir / f"{uf_l}_curated.csv"
    sql_path = out_dir / f"{uf_l}_import.sql"
    logos_path = out_dir / f"{uf_l}_logo_targets.json"

    curated_rows = curated_bundle["curated"]
    if curated_rows:
        fieldnames = list(curated_rows[0].keys())
        with csv_path.open("w", encoding="utf-8", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=fieldnames)
            writer.writeheader()
            for row in curated_rows:
                flat = dict(row)
                for key in ("project_types", "services_offered", "equipment_brands", "niche_tags", "category_ids"):
                    flat[key] = json.dumps(flat[key], ensure_ascii=False)
                writer.writerow(flat)
    else:
        csv_path.write_text("", encoding="utf-8")

    sql_path.write_text(build_import_sql(curated_rows), encoding="utf-8")
    logos_path.write_text(
        json.dumps(curated_bundle["logo_targets"], ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return {
        "curated_csv": str(csv_path),
        "import_sql": str(sql_path),
        "logo_targets_json": str(logos_path),
    }


def execute_sql_batch(backend: Any, sql_text: str, timeout: int = 120) -> str:
    """Execute a multi-statement transactional SQL script against local or prod Postgres."""
    if getattr(backend, "_custom_runner", None) is not None:
        res = backend._custom_runner(backend.env, sql_text)
        return str(res)

    psql_script = (
        'DB_USER="${POSTGRES_USER:-postgres}"; '
        'DB_NAME="${POSTGRES_DB:-ab0_development}"; '
        'psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" -t -A'
    )
    if backend.env == "local":
        cmd = ["docker", "exec", "-i", "ab0-postgres", "sh", "-c", psql_script]
    else:
        remote_cmd = f"docker exec -i ab0-postgres sh -c {shlex.quote(psql_script)}"
        cmd = [
            "ssh",
            "-o",
            "BatchMode=yes",
            "-o",
            "ConnectTimeout=15",
            DEFAULT_PROD_SSH_TARGET,
            remote_cmd,
        ]

    proc = subprocess.run(
        cmd,
        input=sql_text,
        text=True,
        capture_output=True,
        timeout=timeout,
        check=False,
    )
    if proc.returncode != 0:
        err = (proc.stderr or proc.stdout or "").strip()
        raise AvaliaBackendError(f"Falha ao executar batch SQL no ambiente '{backend.env}': {err}")
    return (proc.stdout or "").strip()


def detect_image_format(data: bytes) -> Optional[Tuple[str, str]]:
    if len(data) < 400 or len(data) > 5_000_000:
        return None
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png", "image/png"
    if data[:3] == b"\xff\xd8\xff":
        return "jpg", "image/jpeg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp", "image/webp"
    return None


def _is_bad_logo_url(url: str) -> bool:
    low = (url or "").lower()
    return any(pattern in low for pattern in BAD_LOGO_URL_PATTERNS)


def _http_fetch_bytes(url: str, ua: str = UA_BROWSER, timeout: int = 12) -> Tuple[int, str, str, bytes]:
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": ua,
            "Accept": "text/html,application/xhtml+xml,image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8",
            "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
        ct = (resp.headers.get("Content-Type") or "").lower()
        return resp.status, ct, resp.geturl(), resp.read(5_000_000)


def _extract_website_logo_candidates(page_url: str, body: str) -> List[Tuple[str, str]]:
    candidates: List[Tuple[str, str]] = []
    for m in re.finditer(r"<img[^>]+>", body, re.I):
        tag = m.group(0)
        if re.search(r"logo", tag, re.I):
            src_m = re.search(r'(?:data-src|src)=["\']([^"\']+)["\']', tag, re.I)
            if src_m:
                u = urllib.parse.urljoin(page_url, html.unescape(src_m.group(1)))
                if not u.lower().endswith(".svg") and not u.startswith("data:"):
                    candidates.append(("website_logo_img", u))
    for m in re.finditer(r'<link[^>]+rel=["\'][^"\']*(?:apple-touch-icon|icon)[^"\']*["\'][^>]*>', body, re.I):
        tag = m.group(0)
        href_m = re.search(r'href=["\']([^"\']+)["\']', tag, re.I)
        if href_m:
            u = urllib.parse.urljoin(page_url, html.unescape(href_m.group(1)))
            if not u.lower().endswith((".svg", ".ico")) and not u.startswith("data:"):
                candidates.append(("website_icon", u))
    for m in re.finditer(r'<meta[^>]+(?:property|name)=["\']og:image["\'][^>]*>', body, re.I):
        tag = m.group(0)
        c_m = re.search(r'content=["\']([^"\']+)["\']', tag, re.I)
        if c_m:
            u = urllib.parse.urljoin(page_url, html.unescape(c_m.group(1)))
            candidates.append(("website_og", u))
    return candidates


def _extract_social_og_image(body: str) -> Optional[str]:
    for pat in (
        r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']',
        r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image["\']',
        r'"profile_pic_url_hd"\s*:\s*"([^"]+)"',
        r'"profile_pic_url"\s*:\s*"([^"]+)"',
    ):
        m = re.search(pat, body, re.I)
        if m:
            u = html.unescape(m.group(1)).replace("\\u0026", "&").replace("\\/", "/")
            if u.startswith("http") and not _is_bad_logo_url(u):
                return u
    return None


def collect_verified_logos(
    targets: Sequence[Dict[str, Any]],
    out_dir: Path,
    *,
    max_workers: int = 8,
    fetcher: Callable[[str, str, int], Tuple[int, str, str, bytes]] = _http_fetch_bytes,
) -> Dict[str, Any]:
    out_dir.mkdir(parents=True, exist_ok=True)

    def try_download(url: str, slug: str, source: str) -> Optional[Dict[str, Any]]:
        if not url or _is_bad_logo_url(url):
            return None
        try:
            status, _ct, final_url, data = fetcher(url, UA_BROWSER, 12)
            if status != 200 or _is_bad_logo_url(final_url):
                return None
            fmt = detect_image_format(data)
            if not fmt:
                return None
            ext, mime = fmt
            filename = f"{slug}.{ext}"
            fpath = out_dir / filename
            fpath.write_bytes(data)
            return {
                "slug": slug,
                "source": source,
                "source_url": url,
                "file": str(fpath),
                "filename": filename,
                "content_type": mime,
                "bytes": len(data),
                "sha256": hashlib.sha256(data).hexdigest(),
            }
        except Exception:
            return None

    def process_one(target: Dict[str, Any]) -> Dict[str, Any]:
        slug = target["slug"]
        if target.get("curated_logo_url"):
            hit = try_download(target["curated_logo_url"], slug, "curated_logo")
            if hit:
                return hit

        if target.get("website"):
            try:
                st, ct, final_u, raw = fetcher(target["website"], UA_BROWSER, 10)
                if st == 200 and "html" in ct:
                    body = raw.decode("utf-8", "replace")
                    for src, img_u in _extract_website_logo_candidates(final_u, body):
                        hit = try_download(img_u, slug, src)
                        if hit:
                            return hit
            except Exception:
                pass

        if target.get("instagram"):
            ig_url = target["instagram"].rstrip("/") + "/"
            for src, ua in (("instagram_preview", UA_PREVIEW), ("instagram_web", UA_BROWSER)):
                try:
                    st, _ct, final_u, raw = fetcher(ig_url, ua, 10)
                    if st == 200 and "login" not in final_u.lower():
                        og = _extract_social_og_image(raw.decode("utf-8", "replace"))
                        if og:
                            hit = try_download(og, slug, src)
                            if hit:
                                return hit
                except Exception:
                    pass

        for field in ("linkedin", "facebook"):
            if target.get(field):
                try:
                    st, _ct, _final_u, raw = fetcher(target[field], UA_PREVIEW, 10)
                    if st == 200:
                        og = _extract_social_og_image(raw.decode("utf-8", "replace"))
                        if og:
                            hit = try_download(og, slug, f"{field}_og")
                            if hit:
                                return hit
                except Exception:
                    pass

        return {
            "slug": slug,
            "name": target.get("name"),
            "source": None,
            "instagram": target.get("instagram"),
            "website": target.get("website"),
        }

    results: List[Dict[str, Any]] = []
    if max_workers <= 1 or len(targets) <= 1:
        results = [process_one(t) for t in targets]
    else:
        with concurrent.futures.ThreadPoolExecutor(max_workers=max_workers) as pool:
            results = list(pool.map(process_one, targets))

    found = [r for r in results if r.get("file")]
    hash_counts = Counter(r["sha256"] for r in found)
    generic_hashes = {h for h, count in hash_counts.items() if count >= 4}

    clean_found: List[Dict[str, Any]] = []
    rejected_generic: List[str] = []
    for item in found:
        if item["sha256"] in generic_hashes:
            try:
                Path(item["file"]).unlink(missing_ok=True)
            except OSError:
                pass
            rejected_generic.append(item["slug"])
        else:
            clean_found.append(item)

    missing = [r for r in results if not r.get("file")]
    return {
        "found": clean_found,
        "rejected_generic": rejected_generic,
        "missing": missing,
        "by_source": dict(Counter(r["source"] for r in clean_found)),
    }


def generate_active_storage_key(length: int = 28) -> str:
    return "".join(secrets.choice(_BASE36_ALPHABET) for _ in range(length))


def attach_logos_to_spaces_and_db(
    *,
    backend: Any,
    found_logos: Sequence[Dict[str, Any]],
    force: bool = False,
    dry_run: bool = True,
    uploader: Callable[..., bool] = upload_spaces_object,
) -> Dict[str, Any]:
    """Attach downloaded logos directly to DigitalOcean Spaces + ActiveStorage tables (zero Rails boot)."""
    if not found_logos:
        return {
            "total": 0,
            "attached": 0,
            "skipped_already_attached": 0,
            "missing_company": 0,
            "errors": [],
            "applied": not dry_run,
        }

    slugs_sql = ", ".join(sql_literal(item["slug"]) for item in found_logos)
    lookup_sql = f"""
    SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
      SELECT c.id, c.slug,
             EXISTS (
               SELECT 1 FROM active_storage_attachments a
               WHERE a.record_type = 'Company' AND a.record_id = c.id AND a.name = 'logo'
             ) AS has_logo
      FROM companies c
      WHERE c.slug IN ({slugs_sql})
    ) t;
    """
    db_rows = backend.run_sql_json(lookup_sql)
    by_slug = {row["slug"]: row for row in (db_rows if isinstance(db_rows, list) else [])}

    plan_attach: List[Dict[str, Any]] = []
    skipped = 0
    missing_company = 0
    errors: List[str] = []

    for item in found_logos:
        slug = item["slug"]
        rec = by_slug.get(slug)
        if not rec:
            missing_company += 1
            continue
        if rec.get("has_logo") and not force:
            skipped += 1
            continue
        plan_attach.append({**item, "company_id": int(rec["id"])})

    if dry_run:
        return {
            "total": len(found_logos),
            "planned_attach": len(plan_attach),
            "attached": 0,
            "skipped_already_attached": skipped,
            "missing_company": missing_company,
            "errors": errors,
            "sample": [
                {"slug": x["slug"], "company_id": x["company_id"], "source": x["source"], "bytes": x["bytes"]}
                for x in plan_attach[:10]
            ],
            "applied": False,
        }

    sql_statements = ["BEGIN;"]
    uploaded_items: List[Dict[str, Any]] = []

    for item in plan_attach:
        fpath = Path(item["file"])
        if not fpath.exists():
            errors.append(f"{item['slug']}: arquivo ausente ({fpath})")
            continue
        try:
            content_bytes = fpath.read_bytes()
            key = generate_active_storage_key(28)
            checksum = base64.b64encode(hashlib.md5(content_bytes).digest()).decode("ascii")
            uploader(
                key=key,
                content_bytes=content_bytes,
                content_type=item["content_type"],
            )
            company_id = item["company_id"]
            if force:
                sql_statements.append(
                    f"DELETE FROM active_storage_attachments WHERE record_type = 'Company' "
                    f"AND record_id = {company_id} AND name = 'logo';"
                )
            sql_statements.append(
                f"""WITH b AS (
  INSERT INTO active_storage_blobs (key, filename, content_type, metadata, service_name, byte_size, checksum, created_at)
  VALUES ({sql_literal(key)}, {sql_literal(item['filename'])}, {sql_literal(item['content_type'])}, '{{"identified":true,"analyzed":true}}', 'spaces', {len(content_bytes)}, {sql_literal(checksum)}, NOW())
  RETURNING id
)
INSERT INTO active_storage_attachments (name, record_type, record_id, blob_id, created_at)
SELECT 'logo', 'Company', {company_id}, b.id, NOW() FROM b;
UPDATE companies SET updated_at = NOW() WHERE id = {company_id};"""
            )
            uploaded_items.append(
                {
                    "slug": item["slug"],
                    "company_id": company_id,
                    "spaces_url": get_spaces_url(key),
                    "source": item["source"],
                }
            )
        except Exception as exc:
            errors.append(f"{item['slug']}: {exc}")

    if uploaded_items:
        sql_statements.append("COMMIT;")
        execute_sql_batch(backend, "\n".join(sql_statements) + "\n")

    return {
        "total": len(found_logos),
        "attached": len(uploaded_items),
        "skipped_already_attached": skipped,
        "missing_company": missing_company,
        "errors_count": len(errors),
        "errors": errors[:15],
        "sample_attached": uploaded_items[:10],
        "applied": True,
    }

