"""Official Geographic Engine for Avalia Solar (Spec Geo Definitive Fix — Waves 1 & 2).

Hard safety guarantees (Wave 1):
1. NEVER computes averages/centroids from `companies` table rows.
2. NEVER auto-deactivates any company due to international location or missing UF.
3. NEVER converts a state/country centroid into a company street address.
4. Separates country (ISO-3166-1 alpha-2), state (IBGE UF), municipality, headquarters, and service area.
5. Enforces 8-level precision taxonomy + provenance (source, method, confidence, geocoded_at).
6. Validates spatial consistency via official IBGE state bounding boxes & Haversine municipal distance.
7. Supports optimistic concurrency (`updated_at`) and persistent JSON rollback manifests.
"""

from __future__ import annotations

import datetime
import json
import math
import os
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

# ── 8-Level Precision Taxonomy (Wave 2) ──────────────────────────────────────
PRECISION_LEVELS: Tuple[str, ...] = (
    "unknown",
    "country",
    "state",
    "municipality",
    "postal_code",
    "street",
    "address",
    "verified_coordinates",
)

MAP_EXACT_PRECISIONS = {"postal_code", "street", "address", "verified_coordinates"}
MAP_APPROX_PRECISIONS = {"municipality"}
NON_MAPPABLE_PRECISIONS = {"unknown", "country", "state"}

# ── Official 27 Brazilian IBGE UFs & Official State Bounding Boxes ───────────
# (min_lat, max_lat, min_lng, max_lng) with generous ~0.35 deg border margin
IBGE_STATE_BBOX: Dict[str, Tuple[float, float, float, float]] = {
    "AC": (-11.35, -7.00, -74.15, -66.50),
    "AL": (-10.65, -8.70, -38.35, -35.05),
    "AP": (-1.35, 4.55, -55.00, -49.80),
    "AM": (-9.95, 2.35, -73.95, -56.00),
    "BA": (-18.45, -8.45, -46.75, -37.25),
    "CE": (-7.95, -2.70, -41.55, -37.15),
    "DF": (-16.15, -15.40, -48.35, -47.25),
    "ES": (-21.40, -17.80, -41.95, -39.55),
    "GO": (-19.60, -12.30, -53.35, -45.80),
    "MA": (-10.35, -1.00, -48.85, -41.70),
    "MT": (-18.15, -7.25, -61.75, -50.15),
    "MS": (-24.20, -17.10, -58.25, -50.85),
    "MG": (-23.05, -14.15, -51.15, -39.75),
    "PA": (-9.95, 2.70, -58.95, -46.00),
    "PB": (-8.40, -5.95, -38.85, -34.70),
    "PR": (-26.85, -22.45, -54.70, -47.95),
    "PE": (-9.55, -7.10, -41.45, -34.70),
    "PI": (-11.00, -2.70, -46.05, -40.30),
    "RJ": (-23.45, -20.70, -44.95, -40.85),
    "RN": (-7.05, -4.75, -38.65, -34.90),
    "RS": (-33.85, -27.00, -57.75, -49.60),
    "RO": (-13.75, -7.90, -66.90, -59.75),
    "RR": (-1.65, 5.35, -64.90, -58.80),
    "SC": (-29.45, -25.90, -53.95, -48.20),
    "SP": (-25.40, -19.70, -53.20, -44.10),
    "SE": (-11.65, -9.45, -38.30, -36.30),
    "TO": (-13.55, -5.10, -50.80, -45.60),
}

VALID_IBGE_UFS = set(IBGE_STATE_BBOX.keys())

# Official IBGE Municipal Seat Reference Coordinates (IBGE Malha Municipal / Sedes)
# Key: (normalized_city_ascii_lower, UF) -> (ibge_code, lat, lng)
IBGE_MUNICIPALITIES: Dict[Tuple[str, str], Tuple[str, float, float]] = {
    # Santa Catarina (priority)
    ("florianopolis", "SC"): ("4205407", -27.595378, -48.548050),
    ("sao jose", "SC"): ("4216602", -27.613611, -48.627778),
    ("palhoca", "SC"): ("4211900", -27.645278, -48.669722),
    ("biguacu", "SC"): ("4202305", -27.493889, -48.655556),
    ("joinville", "SC"): ("4209102", -26.304444, -48.846389),
    ("blumenau", "SC"): ("4202404", -26.919444, -49.066111),
    ("itajai", "SC"): ("4208203", -26.907778, -48.661944),
    ("balneario camboriu", "SC"): ("4202008", -26.990556, -48.634722),
    ("camboriu", "SC"): ("4203204", -27.025278, -48.654444),
    ("itapema", "SC"): ("4208302", -27.090278, -48.611389),
    ("chapeco", "SC"): ("4204202", -27.100556, -52.615278),
    ("criciuma", "SC"): ("4204608", -28.677500, -49.369722),
    ("jaragua do sul", "SC"): ("4208906", -26.486111, -49.066667),
    ("lages", "SC"): ("4209300", -27.816111, -50.326111),
    ("tubarao", "SC"): ("4218707", -28.466944, -49.006944),
    ("brusque", "SC"): ("4202909", -27.097778, -48.917500),
    ("navegantes", "SC"): ("4211306", -26.898889, -48.654722),
    ("tijucas", "SC"): ("4218004", -27.241389, -48.633611),
    ("rio do sul", "SC"): ("4214805", -27.214167, -49.643056),
    ("concordia", "SC"): ("4204301", -27.234167, -52.027778),
    ("ararangua", "SC"): ("4201406", -28.935556, -49.492222),
    ("icara", "SC"): ("4207007", -28.713333, -49.300278),
    ("indaial", "SC"): ("4207502", -26.897778, -49.231667),
    ("sao bento do sul", "SC"): ("4215802", -26.250278, -49.378611),
    ("cacador", "SC"): ("4203006", -26.775278, -51.015000),
    ("videira", "SC"): ("4219309", -27.008333, -51.151667),
    ("xanxere", "SC"): ("4219507", -26.876944, -52.404167),
    ("imbituba", "SC"): ("4207304", -28.240000, -48.670278),
    ("laguna", "SC"): ("4209409", -28.482500, -48.780833),
    ("gaspar", "SC"): ("4205902", -26.931389, -48.958889),
    # São Paulo (priority)
    ("sao paulo", "SP"): ("3550308", -23.550520, -46.633309),
    ("campinas", "SP"): ("3509502", -22.905556, -47.060833),
    ("santos", "SP"): ("3548500", -23.960833, -46.333889),
    ("sorocaba", "SP"): ("3552205", -23.501530, -47.452594),
    ("ribeirao preto", "SP"): ("3543402", -21.177500, -47.810278),
    ("sao jose dos campos", "SP"): ("3549904", -23.179140, -45.887240),
    ("sao jose do rio preto", "SP"): ("3549805", -20.819722, -49.379444),
    ("barueri", "SP"): ("3505708", -23.511111, -46.876389),
    ("guarulhos", "SP"): ("3518800", -23.454167, -46.533333),
    ("osasco", "SP"): ("3534401", -23.532500, -46.791667),
    ("santo andre", "SP"): ("3547809", -23.663889, -46.538333),
    ("sao bernardo do campo", "SP"): ("3548708", -23.691389, -46.565000),
    ("jundiai", "SP"): ("3525904", -23.185708, -46.897806),
    ("piracicaba", "SP"): ("3538709", -22.725278, -47.649167),
    ("bauru", "SP"): ("3506003", -22.314722, -49.060556),
    ("presidente prudente", "SP"): ("3541406", -22.125556, -51.388889),
    ("indaiatuba", "SP"): ("3520509", -23.090278, -47.218056),
    ("americana", "SP"): ("3501608", -22.739167, -47.331389),
    ("limeira", "SP"): ("3526902", -22.564722, -47.401667),
    ("araraquara", "SP"): ("3503208", -21.794444, -48.175556),
    ("franca", "SP"): ("3516200", -20.538611, -47.400833),
    ("taubate", "SP"): ("3554102", -23.026389, -45.555278),
    ("cotia", "SP"): ("3513009", -23.603889, -46.918889),
    ("valinhos", "SP"): ("3556206", -22.970556, -46.995833),
    ("vinhedo", "SP"): ("3556701", -23.029722, -46.975278),
    # Capitals & Major Brazilian Hubs (IBGE official seats)
    ("curitiba", "PR"): ("4106902", -25.428954, -49.267137),
    ("londrina", "PR"): ("4113700", -23.304452, -51.169582),
    ("maringa", "PR"): ("4115200", -23.420999, -51.933056),
    ("cascavel", "PR"): ("4104808", -24.955500, -53.455200),
    ("ponta grossa", "PR"): ("4119905", -25.091622, -50.166787),
    ("foz do iguacu", "PR"): ("4108304", -25.547778, -54.588056),
    ("porto alegre", "RS"): ("4314902", -30.034647, -51.217658),
    ("caxias do sul", "RS"): ("4305108", -29.167778, -51.179444),
    ("canoas", "RS"): ("4304606", -29.917778, -51.183611),
    ("pelotas", "RS"): ("4314407", -31.765399, -52.337589),
    ("santa maria", "RS"): ("4316907", -29.684167, -53.806944),
    ("novo hamburgo", "RS"): ("4313409", -29.678333, -51.130556),
    ("passo fundo", "RS"): ("4314100", -28.262778, -52.406667),
    ("rio de janeiro", "RJ"): ("3304557", -22.906847, -43.172897),
    ("niteroi", "RJ"): ("3303302", -22.883333, -43.103611),
    ("belo horizonte", "MG"): ("3106200", -19.916681, -43.934493),
    ("uberlandia", "MG"): ("3170206", -18.918611, -48.277222),
    ("juiz de fora", "MG"): ("3136702", -21.764167, -43.350278),
    ("contagem", "MG"): ("3118601", -19.931667, -44.053611),
    ("vitoria", "ES"): ("3205309", -20.315500, -40.312800),
    ("vila velha", "ES"): ("3205200", -20.329722, -40.292500),
    ("serra", "ES"): ("3205002", -20.128611, -40.307778),
    ("brasilia", "DF"): ("5300108", -15.793889, -47.882778),
    ("goiania", "GO"): ("5208707", -16.686891, -49.264794),
    ("anapolis", "GO"): ("5201108", -16.326667, -48.952778),
    ("cuiaba", "MT"): ("5103403", -15.601411, -56.097892),
    ("campo grande", "MS"): ("5002704", -20.469711, -54.620121),
    ("salvador", "BA"): ("2927408", -12.971399, -38.501305),
    ("feira de santana", "BA"): ("2910800", -12.266667, -38.966667),
    ("recife", "PE"): ("2611606", -8.047562, -34.876964),
    ("fortaleza", "CE"): ("2304400", -3.731862, -38.526670),
    ("natal", "RN"): ("2408102", -5.794480, -35.211000),
    ("joao pessoa", "PB"): ("2507507", -7.119496, -34.845012),
    ("maceio", "AL"): ("2704302", -9.665985, -35.735002),
    ("aracaju", "SE"): ("2800308", -10.947247, -37.073082),
    ("teresina", "PI"): ("2211001", -5.089210, -42.801600),
    ("sao luis", "MA"): ("2111300", -2.530730, -44.306800),
    ("belem", "PA"): ("1501402", -1.455833, -48.504444),
    ("manaus", "AM"): ("1302603", -3.119028, -60.021731),
    ("palmas", "TO"): ("1721000", -10.249091, -48.324286),
    ("porto velho", "RO"): ("1100205", -8.761161, -63.900430),
    ("rio branco", "AC"): ("1200401", -9.974990, -67.824300),
    ("macapa", "AP"): ("1600303", 0.034934, -51.069400),
    ("boa vista", "RR"): ("1400100", 2.823510, -60.675833),
}

# Known foreign country code mappings used in legacy international seeds (PT-BR 2-letter -> ISO-3166-1 alpha-2)
LEGACY_FOREIGN_STATE_TO_ISO: Dict[str, Tuple[str, str]] = {
    "HO": ("NL", "Netherlands"),
    "FI": ("FI", "Finland"),
    "SU": ("CH", "Switzerland"),
    "EU": ("US", "United States"),
    "TA": ("TW", "Taiwan"),
    "CH": ("CN", "China"),
    "IT": ("IT", "Italy"),
    "DI": ("DK", "Denmark"),
    "DE": ("DE", "Germany"),
    "FR": ("FR", "France"),
    "UK": ("GB", "United Kingdom"),
    "GB": ("GB", "United Kingdom"),
    "US": ("US", "United States"),
    "CN": ("CN", "China"),
    "NL": ("NL", "Netherlands"),
    # Collision codes (only treated as foreign when coordinates are OUTSIDE Brazil!)
    "AL": ("DE", "Germany"),   # Ionity: Germany (collides with Alagoas!)
    "ES": ("SI", "Slovenia"),  # Etrel: Slovenia (collides with Espírito Santo!)
}


def strip_accents(text: str) -> str:
    if not text:
        return ""
    nfkd = unicodedata.normalize("NFKD", str(text))
    return "".join(ch for ch in nfkd if not unicodedata.combining(ch)).strip().lower()


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1 - a))), 2)


def is_in_brazil_bbox(lat: float, lng: float) -> bool:
    return (-34.0 <= lat <= 5.5) and (-74.5 <= lng <= -32.0)


def is_in_state_bbox(lat: float, lng: float, uf: str) -> bool:
    bbox = IBGE_STATE_BBOX.get((uf or "").strip().upper())
    if not bbox:
        return False
    min_lat, max_lat, min_lng, max_lng = bbox
    return (min_lat <= lat <= max_lat) and (min_lng <= lng <= max_lng)


def lookup_ibge_municipality(city: Optional[str], state: Optional[str]) -> Optional[Dict[str, Any]]:
    """Lookup official IBGE municipal seat coordinates (NEVER averaged from company data)."""
    uf = (state or "").strip().upper()
    ct = strip_accents(city or "")
    if not ct or uf not in VALID_IBGE_UFS:
        return None
    hit = IBGE_MUNICIPALITIES.get((ct, uf))
    if not hit:
        return None
    ibge_code, lat, lng = hit
    return {
        "ibge_code": ibge_code,
        "city": city,
        "state": uf,
        "country_code": "BR",
        "latitude": lat,
        "longitude": lng,
        "precision": "municipality",
        "source": "ibge_official_municipality",
        "method": "ibge_seat_lookup",
        "confidence": 0.85,
    }


def classify_company_geo(row: Dict[str, Any]) -> Dict[str, Any]:
    """Classify a single company record's geographic integrity without ever mutating DB."""
    cid = int(row["id"])
    name = str(row.get("name") or "")
    city = str(row.get("city") or "").strip()
    state = str(row.get("state") or "").strip().upper()
    lat = float(row["latitude"]) if row.get("latitude") is not None else None
    lng = float(row["longitude"]) if row.get("longitude") is not None else None
    geo_status = str(row.get("geocoding_status") or "pending")

    issues: List[str] = []
    country_code = "BR"
    is_international = False
    precision = "unknown"
    suggested_fix: Optional[Dict[str, Any]] = None

    # 1. Check coordinates if present
    if lat is not None and lng is not None:
        if abs(lat) < 0.0001 and abs(lng) < 0.0001:
            issues.append("null_island_zero_coords")
        elif abs(lat - lng) < 0.0001:
            issues.append("duplicated_lat_equals_lng")
            ibge = lookup_ibge_municipality(city, state)
            if ibge:
                suggested_fix = ibge
        elif not is_in_brazil_bbox(lat, lng):
            # Check swapped lat/lng (e.g. Grupo Lethan Cuiabá: -56.115, -15.575)
            if is_in_brazil_bbox(lng, lat) and state in VALID_IBGE_UFS:
                issues.append("swapped_lat_lng")
                suggested_fix = {
                    "latitude": lng,
                    "longitude": lat,
                    "precision": "municipality",
                    "source": "deterministic_lat_lng_swap",
                    "method": "bbox_swap_validation",
                    "confidence": 0.95,
                    "country_code": "BR",
                }
            else:
                # Legitimate international headquarters — PRESERVE!
                is_international = True
                if state in LEGACY_FOREIGN_STATE_TO_ISO:
                    country_code, country_name = LEGACY_FOREIGN_STATE_TO_ISO[state]
                    if state in VALID_IBGE_UFS:
                        issues.append(f"international_uf_collision:{state}_means_{country_name}")
                    else:
                        issues.append(f"legacy_foreign_state_code:{state}_to_{country_code}")
                else:
                    country_code = "INTL"
                    issues.append("international_hq_missing_country_code")
                precision = "municipality" if city else "country"
        else:
            # Inside Brazil bbox: validate state bbox & municipality distance!
            if state in VALID_IBGE_UFS:
                if not is_in_state_bbox(lat, lng, state):
                    issues.append(f"coords_outside_declared_state_bbox:{state}")
                    ibge = lookup_ibge_municipality(city, state)
                    if ibge:
                        suggested_fix = ibge
                else:
                    ibge = lookup_ibge_municipality(city, state)
                    if ibge:
                        dist = haversine_km(lat, lng, ibge["latitude"], ibge["longitude"])
                        if dist > 65.0:
                            issues.append(f"coords_far_from_declared_municipality:{dist}km")
                        elif dist <= 0.5:
                            precision = "municipality"
                        else:
                            precision = "address" if row.get("address") else "municipality"
                    else:
                        precision = "address" if row.get("address") else "municipality"
            elif state:
                issues.append(f"invalid_br_uf_with_br_coords:{state}")
            else:
                issues.append("missing_uf_with_br_coords")
    else:
        issues.append("missing_coordinates")
        if state and state not in VALID_IBGE_UFS:
            if state in LEGACY_FOREIGN_STATE_TO_ISO:
                is_international = True
                country_code = LEGACY_FOREIGN_STATE_TO_ISO[state][0]
                issues.append(f"international_no_coords:{country_code}")
            else:
                issues.append(f"invalid_uf:{state}")
        elif not state or not city:
            issues.append("missing_city_or_state")
        else:
            ibge = lookup_ibge_municipality(city, state)
            if ibge:
                suggested_fix = ibge

    return {
        "id": cid,
        "name": name,
        "city": city,
        "state": state,
        "country_code": country_code,
        "is_international": is_international,
        "latitude": lat,
        "longitude": lng,
        "geocoding_status": geo_status,
        "precision": precision,
        "plan_id": row.get("plan_id"),
        "reviews_count": row.get("reviews_count", 0),
        "updated_at": row.get("updated_at"),
        "issues": issues,
        "valid": len(issues) == 0,
        "suggested_fix": suggested_fix,
    }


def nominatim_forward(query: str, country_code: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """Authorized Nominatim OSM forward geocoder with rate limit & precision classification."""
    params = {"q": query, "format": "jsonv2", "addressdetails": "1", "limit": "1"}
    if country_code:
        params["countrycodes"] = country_code.lower()
    url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": "AvaliaSolar-GeoEngine/1.0 (engenharia@avaliasolar.com.br)"})
    time.sleep(1.1)
    with urllib.request.urlopen(req, timeout=12) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    if not data:
        return None
    top = data[0]
    addresstype = str(top.get("addresstype") or top.get("type") or "").lower()
    precision_map = {
        "house": "address",
        "building": "address",
        "road": "street",
        "postcode": "postal_code",
        "suburb": "municipality",
        "city": "municipality",
        "town": "municipality",
        "municipality": "municipality",
        "village": "municipality",
        "state": "state",
        "country": "country",
    }
    precision = precision_map.get(addresstype, "municipality")
    addr = top.get("address") or {}
    return {
        "latitude": round(float(top["lat"]), 6),
        "longitude": round(float(top["lon"]), 6),
        "display_name": top.get("display_name"),
        "country_code": str(addr.get("country_code") or "").upper(),
        "state": addr.get("state"),
        "city": addr.get("city") or addr.get("town") or addr.get("municipality"),
        "precision": precision,
        "source": "nominatim_osm",
        "method": "forward_geocode",
        "confidence": round(min(0.99, float(top.get("importance") or 0.5)), 2),
        "geocoded_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }


def nominatim_reverse(lat: float, lng: float) -> Optional[Dict[str, Any]]:
    """Authorized Nominatim OSM reverse geocoder."""
    params = {"lat": str(lat), "lon": str(lng), "format": "jsonv2", "addressdetails": "1"}
    url = "https://nominatim.openstreetmap.org/reverse?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": "AvaliaSolar-GeoEngine/1.0 (engenharia@avaliasolar.com.br)"})
    time.sleep(1.1)
    with urllib.request.urlopen(req, timeout=12) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    if not data or data.get("error"):
        return None
    addr = data.get("address") or {}
    return {
        "latitude": lat,
        "longitude": lng,
        "display_name": data.get("display_name"),
        "country_code": str(addr.get("country_code") or "").upper(),
        "country": addr.get("country"),
        "state": addr.get("state"),
        "city": addr.get("city") or addr.get("town") or addr.get("municipality"),
        "postcode": addr.get("postcode"),
        "source": "nominatim_osm",
        "method": "reverse_geocode",
    }


def save_rollback_manifest(action: str, records: List[Dict[str, Any]]) -> str:
    """Persist verifiable rollback manifest JSON before any geographic mutation."""
    base = Path(os.environ.get("XDG_CACHE_HOME") or str(Path.home() / ".cache")) / "avalia-cli" / "geo-manifests"
    base.mkdir(parents=True, exist_ok=True)
    ts = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    path = base / f"{ts}_{action.replace('.', '_')}.json"
    payload = {
        "action": action,
        "created_at": ts,
        "records_count": len(records),
        "rollback_records": records,
    }
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return str(path)
