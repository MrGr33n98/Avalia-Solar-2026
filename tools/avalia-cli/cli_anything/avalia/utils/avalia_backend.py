"""Zero-Boot backend connector and business logic for cli-anything-avalia.

Executes parameterized SQL returning JSON directly via ab0-postgres (local Docker
or remote SSH) in ~20-80ms without booting a 300MB Rails process for R0/R1 reads,
and enforces Plan/Apply (--dry-run + mandatory --reason + audit records) for R2/R3 mutations.
"""

from __future__ import annotations

import base64
import csv
import datetime
import hashlib
import hmac
import io
import json
import mimetypes
import os
import secrets
import shlex
import subprocess
import time
import urllib.error
import urllib.request
from typing import Any, Callable, Dict, List, Optional, Tuple


VERSION = "0.15.0"
SPACES_DEFAULT_ENDPOINT = os.getenv("SPACES_ENDPOINT", "https://nyc3.digitaloceanspaces.com")
SPACES_DEFAULT_BUCKET = os.getenv("SPACES_BUCKET", "avalia-backups")
SPACES_DEFAULT_REGION = os.getenv("SPACES_REGION", "nyc3")
SPACES_DEFAULT_KEY_ID = os.getenv("SPACES_ACCESS_KEY_ID", "")
SPACES_DEFAULT_SECRET = os.getenv("SPACES_SECRET_ACCESS_KEY", "")
ALLOWED_IMAGE_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}
IMAGE_MAX_SIZE = 5 * 1024 * 1024  # 5MB
IMAGE_TIER_LIMITS = {"free": 1, "pro": 5, "enterprise": 10, "canonical": 20}
ANATEL_DDD_TO_UF_CITY = {
    "11": ("SP", "São Paulo"), "12": ("SP", "São José dos Campos"), "13": ("SP", "Santos"),
    "14": ("SP", "Bauru"), "15": ("SP", "Sorocaba"), "16": ("SP", "Ribeirão Preto"),
    "17": ("SP", "São José do Rio Preto"), "18": ("SP", "Presidente Prudente"), "19": ("SP", "Campinas"),
    "21": ("RJ", "Rio de Janeiro"), "22": ("RJ", "Campos dos Goytacazes"), "24": ("RJ", "Volta Redonda"),
    "27": ("ES", "Vitória"), "28": ("ES", "Cachoeiro de Itapemirim"),
    "31": ("MG", "Belo Horizonte"), "32": ("MG", "Juiz de Fora"), "33": ("MG", "Governador Valadares"),
    "34": ("MG", "Uberlândia"), "35": ("MG", "Poços de Caldas"), "37": ("MG", "Divinópolis"), "38": ("MG", "Montes Claros"),
    "41": ("PR", "Curitiba"), "42": ("PR", "Ponta Grossa"), "43": ("PR", "Londrina"),
    "44": ("PR", "Maringá"), "45": ("PR", "Cascavel"), "46": ("PR", "Francisco Beltrão"),
    "47": ("SC", "Joinville"), "48": ("SC", "Florianópolis"), "49": ("SC", "Chapecó"),
    "51": ("RS", "Porto Alegre"), "53": ("RS", "Pelotas"), "54": ("RS", "Caxias do Sul"), "55": ("RS", "Santa Maria"),
    "61": ("DF", "Brasília"), "62": ("GO", "Goiânia"), "63": ("TO", "Palmas"), "64": ("GO", "Rio Verde"),
    "65": ("MT", "Cuiabá"), "66": ("MT", "Sinop"), "67": ("MS", "Campo Grande"),
    "68": ("AC", "Rio Branco"), "69": ("RO", "Porto Velho"),
    "71": ("BA", "Salvador"), "73": ("BA", "Itabuna"), "74": ("BA", "Juazeiro"),
    "75": ("BA", "Feira de Santana"), "77": ("BA", "Vitória da Conquista"), "79": ("SE", "Aracaju"),
    "81": ("PE", "Recife"), "82": ("AL", "Maceió"), "83": ("PB", "João Pessoa"), "84": ("RN", "Natal"),
    "85": ("CE", "Fortaleza"), "86": ("PI", "Teresina"), "87": ("PE", "Petrolina"),
    "88": ("CE", "Juazeiro do Norte"), "89": ("PI", "Picos"),
    "91": ("PA", "Belém"), "92": ("AM", "Manaus"), "93": ("PA", "Santarém"), "94": ("PA", "Marabá"),
    "95": ("RR", "Boa Vista"), "96": ("AP", "Macapá"), "97": ("AM", "Tefé"),
    "98": ("MA", "São Luís"), "99": ("MA", "Imperatriz"),
}
KNOWN_CITY_COORDS = {
    ("florianópolis", "SC"): (-27.5954, -48.5480),
    ("são josé", "SC"): (-27.6136, -48.6366),
    ("blumenau", "SC"): (-26.9194, -49.0661),
    ("joinville", "SC"): (-26.3044, -48.8464),
    ("são paulo", "SP"): (-23.5505, -46.6333),
    ("campinas", "SP"): (-22.9099, -47.0626),
    ("rio de janeiro", "RJ"): (-22.9068, -43.1729),
    ("belo horizonte", "MG"): (-19.9167, -43.9345),
    ("cuiabá", "MT"): (-15.6014, -56.0979),
    ("curitiba", "PR"): (-25.4284, -49.2733),
    ("porto alegre", "RS"): (-30.0346, -51.2177),
    ("goiânia", "GO"): (-16.6869, -49.2648),
    ("salvador", "BA"): (-12.9777, -38.5016),
    ("brasília", "DF"): (-15.7975, -47.8919),
    ("fortaleza", "CE"): (-3.7172, -38.5433),
    ("recife", "PE"): (-8.0476, -34.8770),
}
VALID_IBGE_UFS = (
    "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
    "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
)
CITY_ACCENT_FIXES = {
    "cuiaba": "Cuiabá",
    "sao paulo": "São Paulo",
    "florianopolis": "Florianópolis",
    "goiania": "Goiânia",
    "belem": "Belém",
    "brasilia": "Brasília",
    "sao jose": "São José",
    "sao carlos": "São Carlos",
    "sao goncalo": "São Gonçalo",
    "teofilo otoni": "Teófilo Otoni",
    "jaragua do sul": "Jaraguá do Sul",
}
CANONICAL_SOLAR_BRANDS = ("WEG", "GoodWe", "Growatt", "Deye", "Fronius", "Sungrow", "Canadian", "Jinko", "Trina", "BYD", "Intelbras", "Solis", "Huawei", "Enphase")
DEFAULT_PROD_SSH_TARGET = os.environ.get("AVALIA_PROD_SSH", "root@64.225.59.107")
DEFAULT_LOCAL_API_URL = os.environ.get("AVALIA_LOCAL_API_URL", "http://127.0.0.1:3001")
DEFAULT_PROD_API_URL = os.environ.get("AVALIA_PROD_API_URL", "https://api.avaliasolar.com.br")


class AvaliaBackendError(RuntimeError):
    """Raised when a backend operation fails."""


class AvaliaValidationError(ValueError):
    """Raised when command arguments or safety gates fail validation."""


def validate_reason(reason: Optional[str]) -> str:
    """Enforce mandatory audit reason on R2/R3 mutations."""
    cleaned = (reason or "").strip()
    if len(cleaned) < 5:
        raise AvaliaValidationError(
            "Operações mutáveis (R2/R3) exigem --reason com pelo menos 5 caracteres para auditoria."
        )
    return cleaned


def sql_literal(val: Any) -> str:
    """Safely format a Python scalar as a PostgreSQL literal."""
    if val is None:
        return "NULL"
    if isinstance(val, bool):
        return "TRUE" if val else "FALSE"
    if isinstance(val, int):
        return str(val)
    if isinstance(val, float):
        return str(val)
    text = str(val).replace("'", "''")
    return f"'{text}'"


def sign_s3_v4(key: bytes, msg: str) -> bytes:
    return hmac.new(key, msg.encode("utf-8"), hashlib.sha256).digest()


def get_signature_key(key: str, date_stamp: str, region_name: str, service_name: str) -> bytes:
    k_date = sign_s3_v4(("AWS4" + key).encode("utf-8"), date_stamp)
    k_region = sign_s3_v4(k_date, region_name)
    k_service = sign_s3_v4(k_region, service_name)
    k_signing = sign_s3_v4(k_service, "aws4_request")
    return k_signing


def get_spaces_url(key: str) -> str:
    bucket = os.getenv("SPACES_BUCKET", SPACES_DEFAULT_BUCKET)
    region = os.getenv("SPACES_REGION", SPACES_DEFAULT_REGION)
    return f"https://{bucket}.{region}.digitaloceanspaces.com/{key}"


_SPACES_CRED_CACHE: Dict[str, str] = {}


def resolve_spaces_credentials(
    access_key: Optional[str] = None,
    secret_key: Optional[str] = None,
    allow_vm_lookup: bool = True,
) -> Tuple[str, str]:
    """Resolve DigitalOcean Spaces credentials from args, env, or ephemerally from prod VM in memory."""
    ak = (access_key or os.getenv("SPACES_ACCESS_KEY_ID") or _SPACES_CRED_CACHE.get("key_id") or "").strip()
    sk = (secret_key or os.getenv("SPACES_SECRET_ACCESS_KEY") or _SPACES_CRED_CACHE.get("secret") or "").strip()
    if ak and sk:
        return ak, sk

    if allow_vm_lookup:
        try:
            proc = subprocess.run(
                [
                    "ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=6",
                    DEFAULT_PROD_SSH_TARGET,
                    "docker exec ab0-backend sh -c 'printf \"%s\\n%s\\n\" \"$SPACES_ACCESS_KEY_ID\" \"$SPACES_SECRET_ACCESS_KEY\"'",
                ],
                capture_output=True, text=True, timeout=12, check=False,
            )
            if proc.returncode == 0:
                lines = [ln.strip() for ln in proc.stdout.splitlines() if ln.strip()]
                if len(lines) >= 2:
                    ak, sk = lines[0], lines[1]
                    _SPACES_CRED_CACHE["key_id"] = ak
                    _SPACES_CRED_CACHE["secret"] = sk
                    return ak, sk
        except Exception:
            pass

    raise AvaliaValidationError(
        "Credenciais DigitalOcean Spaces ausentes. Exporte SPACES_ACCESS_KEY_ID e SPACES_SECRET_ACCESS_KEY "
        "ou execute com acesso SSH à VM de produção (ab0-backend)."
    )


def upload_spaces_object(
    key: str,
    content_bytes: bytes,
    content_type: str = "image/png",
    bucket: Optional[str] = None,
    region: Optional[str] = None,
    access_key: Optional[str] = None,
    secret_key: Optional[str] = None,
) -> bool:
    bucket = bucket or os.getenv("SPACES_BUCKET", SPACES_DEFAULT_BUCKET)
    region = region or os.getenv("SPACES_REGION", SPACES_DEFAULT_REGION)
    access_key, secret_key = resolve_spaces_credentials(access_key, secret_key)
    endpoint = f"{region}.digitaloceanspaces.com"

    now = datetime.datetime.now(datetime.timezone.utc)
    amz_date = now.strftime("%Y%m%dT%H%M%SZ")
    date_stamp = now.strftime("%Y%m%d")

    payload_hash = hashlib.sha256(content_bytes).hexdigest()
    host = f"{bucket}.{endpoint}"
    canonical_uri = f"/{key}"
    canonical_querystring = ""
    canonical_headers = (
        f"content-type:{content_type}\n"
        f"host:{host}\n"
        f"x-amz-acl:public-read\n"
        f"x-amz-content-sha256:{payload_hash}\n"
        f"x-amz-date:{amz_date}\n"
    )
    signed_headers = "content-type;host;x-amz-acl;x-amz-content-sha256;x-amz-date"
    canonical_request = (
        f"PUT\n{canonical_uri}\n{canonical_querystring}\n"
        f"{canonical_headers}\n{signed_headers}\n{payload_hash}"
    )

    algorithm = "AWS4-HMAC-SHA256"
    credential_scope = f"{date_stamp}/{region}/s3/aws4_request"
    string_to_sign = (
        f"{algorithm}\n{amz_date}\n{credential_scope}\n"
        f"{hashlib.sha256(canonical_request.encode('utf-8')).hexdigest()}"
    )

    signing_key = get_signature_key(secret_key, date_stamp, region, "s3")
    signature = hmac.new(signing_key, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()
    auth_header = (
        f"{algorithm} Credential={access_key}/{credential_scope}, "
        f"SignedHeaders={signed_headers}, Signature={signature}"
    )

    url = f"https://{host}{canonical_uri}"
    req = urllib.request.Request(url, data=content_bytes, method="PUT")
    req.add_header("Host", host)
    req.add_header("Content-Type", content_type)
    req.add_header("x-amz-acl", "public-read")
    req.add_header("x-amz-date", amz_date)
    req.add_header("x-amz-content-sha256", payload_hash)
    req.add_header("Authorization", auth_header)

    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            return resp.status in (200, 201)
    except Exception as e:
        raise AvaliaBackendError(f"Falha ao enviar arquivo para DigitalOcean Spaces: {e}")


def delete_spaces_object(
    key: str,
    bucket: Optional[str] = None,
    region: Optional[str] = None,
    access_key: Optional[str] = None,
    secret_key: Optional[str] = None,
) -> bool:
    bucket = bucket or os.getenv("SPACES_BUCKET", SPACES_DEFAULT_BUCKET)
    region = region or os.getenv("SPACES_REGION", SPACES_DEFAULT_REGION)
    access_key, secret_key = resolve_spaces_credentials(access_key, secret_key)
    endpoint = f"{region}.digitaloceanspaces.com"

    now = datetime.datetime.now(datetime.timezone.utc)
    amz_date = now.strftime("%Y%m%dT%H%M%SZ")
    date_stamp = now.strftime("%Y%m%d")

    payload_hash = hashlib.sha256(b"").hexdigest()
    host = f"{bucket}.{endpoint}"
    canonical_uri = f"/{key}"
    canonical_querystring = ""
    canonical_headers = (
        f"host:{host}\n"
        f"x-amz-content-sha256:{payload_hash}\n"
        f"x-amz-date:{amz_date}\n"
    )
    signed_headers = "host;x-amz-content-sha256;x-amz-date"
    canonical_request = (
        f"DELETE\n{canonical_uri}\n{canonical_querystring}\n"
        f"{canonical_headers}\n{signed_headers}\n{payload_hash}"
    )

    algorithm = "AWS4-HMAC-SHA256"
    credential_scope = f"{date_stamp}/{region}/s3/aws4_request"
    string_to_sign = (
        f"{algorithm}\n{amz_date}\n{credential_scope}\n"
        f"{hashlib.sha256(canonical_request.encode('utf-8')).hexdigest()}"
    )

    signing_key = get_signature_key(secret_key, date_stamp, region, "s3")
    signature = hmac.new(signing_key, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()
    auth_header = (
        f"{algorithm} Credential={access_key}/{credential_scope}, "
        f"SignedHeaders={signed_headers}, Signature={signature}"
    )

    url = f"https://{host}{canonical_uri}"
    req = urllib.request.Request(url, method="DELETE")
    req.add_header("Host", host)
    req.add_header("x-amz-date", amz_date)
    req.add_header("x-amz-content-sha256", payload_hash)
    req.add_header("Authorization", auth_header)

    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status in (200, 204)
    except Exception as e:
        raise AvaliaBackendError(f"Falha ao remover arquivo do DigitalOcean Spaces: {e}")


def download_spaces_object(key: str) -> bytes:
    """Download binary asset from DigitalOcean Spaces object key."""
    url = get_spaces_url(key)
    req = urllib.request.Request(url, headers={"User-Agent": "AvaliaSolar-CLI/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            return resp.read()
    except Exception as e:
        raise AvaliaBackendError(f"Falha ao descarregar objeto do Spaces ({key}): {e}")


def compute_image_dhash(content_bytes: bytes) -> str:
    """Compute 64-bit perceptual difference hash (dHash) using PIL."""
    try:
        from PIL import Image
        with Image.open(io.BytesIO(content_bytes)) as img:
            g = img.convert("L").resize((9, 8), Image.Resampling.LANCZOS)
            px = list(g.getdata())
            diff = [px[r * 9 + c] > px[r * 9 + c + 1] for r in range(8) for c in range(8)]
            decimal_val = sum(int(b) << i for i, b in enumerate(diff))
            return hex(decimal_val)[2:].zfill(16)
    except Exception:
        # Fallback to MD5 head if image processing fails
        return hashlib.md5(content_bytes).hexdigest()[:16]


def transform_image_pillow(
    content_bytes: bytes,
    target_format: Optional[str] = None,
    quality: int = 85,
    width: Optional[int] = None,
    height: Optional[int] = None,
    aspect_ratio: Optional[str] = None,
    background_color: Optional[str] = None,
) -> Tuple[bytes, str, int, int]:
    """Transform, resize, crop, convert or compress image bytes using Pillow."""
    try:
        from PIL import Image
    except ImportError:
        raise AvaliaBackendError("Pillow (PIL) não está disponível no ambiente.")

    with Image.open(io.BytesIO(content_bytes)) as img:
        orig_format = (img.format or "PNG").lower()
        if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
            if target_format in ("jpeg", "jpg"):
                bg = Image.new("RGB", img.size, (255, 255, 255))
                bg.paste(img, mask=img.split()[3])
                img = bg
        elif img.mode != "RGB":
            img = img.convert("RGB")

        if aspect_ratio == "1:1":
            w, h = img.size
            min_dim = min(w, h)
            left = (w - min_dim) // 2
            top = (h - min_dim) // 2
            img = img.crop((left, top, left + min_dim, top + min_dim))

        if width and height:
            img = img.resize((width, height), Image.Resampling.LANCZOS)

        out_fmt = (target_format or orig_format).upper()
        if out_fmt == "JPG":
            out_fmt = "JPEG"

        buf = io.BytesIO()
        if out_fmt == "WEBP":
            img.save(buf, format="WEBP", quality=quality, method=6)
            mime = "image/webp"
        elif out_fmt == "JPEG":
            img.save(buf, format="JPEG", quality=quality, optimize=True)
            mime = "image/jpeg"
        else:
            img.save(buf, format="PNG", optimize=True)
            mime = "image/png"

        result_bytes = buf.getvalue()
        w_final, h_final = img.size
        return result_bytes, mime, w_final, h_final




from cli_anything.avalia.utils.intel_backend import IntelligenceBackendMixin


class AvaliaBackend(IntelligenceBackendMixin):
    """Zero-Boot connector for Avalia Solar local and production environments."""

    def __init__(
        self,
        env: str = "local",
        runner: Optional[Callable[[str, str], str]] = None,
    ) -> None:
        if env not in ("local", "prod"):
            raise AvaliaValidationError(f"Ambiente inválido: {env}. Use 'local' ou 'prod'.")
        self.env = env
        self._custom_runner = runner

    def run_sql_json(self, sql_expr: str) -> Any:
        """Wrap a SQL query or JSON expression and parse its JSON result."""
        if self._custom_runner is not None:
            raw = self._custom_runner(self.env, sql_expr)
            return json.loads(raw) if isinstance(raw, str) else raw

        psql_script = (
            'DB_USER="${POSTGRES_USER:-postgres}"; '
            'DB_NAME="${POSTGRES_DB:-ab0_development}"; '
            'psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" -t -A'
        )
        if self.env == "local":
            cmd = ["docker", "exec", "-i", "ab0-postgres", "sh", "-c", psql_script]
        else:
            remote_cmd = f"docker exec -i ab0-postgres sh -c {shlex.quote(psql_script)}"
            cmd = [
                "ssh",
                "-o",
                "BatchMode=yes",
                "-o",
                "ConnectTimeout=10",
                DEFAULT_PROD_SSH_TARGET,
                remote_cmd,
            ]

        proc = subprocess.run(
            cmd,
            input=sql_expr,
            text=True,
            capture_output=True,
            timeout=30,
            check=False,
        )
        if proc.returncode != 0:
            err = (proc.stderr or proc.stdout or "").strip()
            raise AvaliaBackendError(f"Falha ao executar SQL no ambiente '{self.env}': {err}")

        raw_out = (proc.stdout or "").strip()
        if not raw_out:
            return {}
        try:
            return json.loads(raw_out)
        except Exception:
            pass

        lines = [line.strip() for line in raw_out.splitlines() if line.strip()]
        for line in reversed(lines):
            if line.startswith("{") or line.startswith("["):
                try:
                    return json.loads(line)
                except Exception:
                    continue
        return json.loads(lines[-1])

    # -------------------------------------------------------------------------
    # 1. FOUNDER BRIEFING (R0)
    # -------------------------------------------------------------------------
    def founder_briefing(self) -> Dict[str, Any]:
        sql = """
        SELECT json_build_object(
          'queues', json_build_object(
            'pending_claims', (SELECT COUNT(*) FROM company_access_requests WHERE status = 'pending'),
            'pending_reviews', (SELECT COUNT(*) FROM reviews WHERE status = 0),
            'pending_changes', (SELECT COUNT(*) FROM pending_changes WHERE status = 'pending'),
            'leads_last_24h', (SELECT COUNT(*) FROM leads WHERE created_at >= NOW() - INTERVAL '24 hours'),
            'leads_total', (SELECT COUNT(*) FROM leads)
          ),
          'companies', json_build_object(
            'total', (SELECT COUNT(*) FROM companies),
            'active', (SELECT COUNT(*) FROM companies WHERE status = 'active'),
            'verified', (SELECT COUNT(*) FROM companies WHERE verified = TRUE),
            'with_paid_plan', (SELECT COUNT(*) FROM companies c JOIN plans p ON p.id = c.plan_id WHERE p.price > 0)
          ),
          'plans_distribution', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT COALESCE(p.name, 'Sem Plano (NULL)') AS plan_name,
                     p.id AS plan_id,
                     COUNT(c.id) AS companies_count
              FROM companies c
              LEFT JOIN plans p ON p.id = c.plan_id
              GROUP BY p.id, p.name
              ORDER BY companies_count DESC
            ) t
          ), '[]'::json)
        )::text;
        """
        data = self.run_sql_json(sql)
        queues = data.get("queues", {})
        action_items: List[str] = []
        if queues.get("pending_claims", 0) > 0:
            action_items.append(
                f"Aprovar/analisar {queues['pending_claims']} reivindicação(ões) de empresa (avalia company claims-list)"
            )
        if queues.get("pending_reviews", 0) > 0:
            action_items.append(
                f"Moderar {queues['pending_reviews']} avaliação(ões) na fila (avalia reputation queue)"
            )
        if queues.get("pending_changes", 0) > 0:
            action_items.append(
                f"Revisar {queues['pending_changes']} alteração(ões) cadastral(is) pendente(s)"
            )
        if not action_items:
            action_items.append("Filas críticas zeradas. Focar em conversão Free -> Pago (avalia revenue upgrade-candidates).")
        data["recommended_founder_actions"] = action_items
        return data

    # -------------------------------------------------------------------------
    # 2. SYSTEM DOCTOR & GLOBAL COUNTER SYNC (R0 / R2)
    # -------------------------------------------------------------------------
    def system_doctor(self) -> Dict[str, Any]:
        t0 = time.monotonic()
        sql = """
        SELECT json_build_object(
          'postgres_ok', TRUE,
          'database_name', current_database(),
          'server_version', version(),
          'active_connections', (SELECT COUNT(*) FROM pg_stat_activity),
          'companies_count', (SELECT COUNT(*) FROM companies),
          'plans_count', (SELECT COUNT(*) FROM plans)
        )::text;
        """
        db_info = self.run_sql_json(sql)
        db_latency_ms = round((time.monotonic() - t0) * 1000, 1)

        api_url = DEFAULT_LOCAL_API_URL if self.env == "local" else DEFAULT_PROD_API_URL
        api_ok = False
        api_status = None
        try:
            req = urllib.request.Request(f"{api_url}/api/v1/billing/plans", method="GET")
            with urllib.request.urlopen(req, timeout=5) as resp:
                api_status = resp.status
                api_ok = 200 <= resp.status < 300
        except Exception:
            api_ok = False

        return {
            "status": "healthy" if db_info.get("postgres_ok") else "degraded",
            "database": {
                **db_info,
                "query_latency_ms": db_latency_ms,
            },
            "http_api": {
                "url": api_url,
                "reachable": api_ok,
                "http_status": api_status,
            },
        }

    def system_sync_all_counters(self, reason: str, dry_run: bool = True) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        audit_sql = """
        SELECT json_build_object(
          'categories_drifted', (
            SELECT COUNT(*) FROM categories cat
            WHERE COALESCE(cat.companies_count, 0) <> (
              SELECT COUNT(*) FROM categories_companies cc WHERE cc.category_id = cat.id
            )
          ),
          'companies_reviews_drifted', (
            SELECT COUNT(*) FROM companies c
            WHERE COALESCE(c.reviews_count, 0) <> (
              SELECT COUNT(*) FROM reviews r WHERE r.company_id = c.id AND r.status = 1
            )
          ),
          'companies_leads_drifted', (
            SELECT COUNT(*) FROM companies c
            WHERE COALESCE(c.leads_count, 0) <> (
              SELECT COUNT(*) FROM leads l WHERE l.company_id = c.id
            )
          )
        )::text;
        """
        counts = self.run_sql_json(audit_sql)
        preview = {
            "action": "system.sync-all-counters",
            "drifted_counts": counts,
            "total_drifted_records": sum(int(v or 0) for v in counts.values()),
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or preview["total_drifted_records"] == 0:
            return preview

        mutate_sql = """
        BEGIN;
        UPDATE categories cat
        SET companies_count = (SELECT COUNT(*) FROM categories_companies cc WHERE cc.category_id = cat.id),
            updated_at = NOW()
        WHERE COALESCE(cat.companies_count, 0) <> (
          SELECT COUNT(*) FROM categories_companies cc WHERE cc.category_id = cat.id
        );

        UPDATE companies c
        SET reviews_count = (SELECT COUNT(*) FROM reviews r WHERE r.company_id = c.id AND r.status = 1),
            rating_avg = COALESCE((SELECT ROUND(AVG(r.rating)::numeric, 2) FROM reviews r WHERE r.company_id = c.id AND r.status = 1), 0),
            updated_at = NOW()
        WHERE COALESCE(c.reviews_count, 0) <> (
          SELECT COUNT(*) FROM reviews r WHERE r.company_id = c.id AND r.status = 1
        );

        UPDATE companies c
        SET leads_count = (SELECT COUNT(*) FROM leads l WHERE l.company_id = c.id),
            updated_at = NOW()
        WHERE COALESCE(c.leads_count, 0) <> (
          SELECT COUNT(*) FROM leads l WHERE l.company_id = c.id
        );
        COMMIT;
        SELECT json_build_object('synced_all', TRUE)::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    # -------------------------------------------------------------------------
    # 3. BILLING DRIFT AUDIT, PLANS, BACKFILL & ENTITLEMENTS (R0 / R2 / R3)
    # -------------------------------------------------------------------------
    def billing_plans_list(self, public_only: bool = False) -> Dict[str, Any]:
        where_clause = "WHERE is_public = TRUE" if public_only else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT id, name, price::float AS price, is_public, display_order,
                 stripe_product_id, stripe_price_id_monthly, stripe_price_id_yearly,
                 (SELECT COUNT(*) FROM companies c WHERE c.plan_id = plans.id) AS companies_count
          FROM plans
          {where_clause}
          ORDER BY id ASC
        ) t;
        """
        plans = self.run_sql_json(sql)
        return {"plans": plans, "count": len(plans)}

    def billing_drift_audit(self) -> Dict[str, Any]:
        sql = """
        SELECT json_build_object(
          'plans', COALESCE((
            SELECT json_agg(row_to_json(p)) FROM (
              SELECT id, name, price::float AS price, is_public,
                     stripe_product_id, stripe_price_id_monthly, stripe_price_id_yearly
              FROM plans ORDER BY id ASC
            ) p
          ), '[]'::json),
          'paid_companies_without_stripe_sub', COALESCE((
            SELECT json_agg(row_to_json(c)) FROM (
              SELECT comp.id, comp.name, comp.plan_id, pl.name AS plan_name
              FROM companies comp
              JOIN plans pl ON pl.id = comp.plan_id
              LEFT JOIN billing_company_subscriptions bcs
                ON bcs.company_id = comp.id AND bcs.status IN ('active', 'trialing')
              WHERE pl.price > 0 AND bcs.id IS NULL
              ORDER BY comp.id ASC
            ) c
          ), '[]'::json)
        )::text;
        """
        raw = self.run_sql_json(sql)
        plans = raw.get("plans", [])
        paid_without_sub = raw.get("paid_companies_without_stripe_sub", [])

        issues: List[Dict[str, Any]] = []
        seen_prices: Dict[str, int] = {}

        for p in plans:
            pid = p["id"]
            is_pub = p.get("is_public", False)
            price_val = float(p.get("price") or 0)
            m_id = (p.get("stripe_price_id_monthly") or "").strip()
            y_id = (p.get("stripe_price_id_yearly") or "").strip()

            if is_pub and price_val > 0:
                if not m_id or not y_id:
                    issues.append({
                        "severity": "high",
                        "code": "MISSING_STRIPE_PRICE_ID",
                        "plan_id": pid,
                        "message": f"Plano público pago '{p['name']}' (ID {pid}) está sem stripe_price_id_monthly ou yearly.",
                    })
                elif m_id == y_id:
                    issues.append({
                        "severity": "critical",
                        "code": "IDENTICAL_6M_12M_PRICE_ID",
                        "plan_id": pid,
                        "message": f"Plano '{p['name']}' (ID {pid}) usa o mesmo Stripe Price ID ({m_id}) para 6m e 12m.",
                    })

            for label, val in (("monthly", m_id), ("yearly", y_id)):
                if val:
                    if val in seen_prices and seen_prices[val] != pid:
                        issues.append({
                            "severity": "critical",
                            "code": "DUPLICATE_STRIPE_PRICE_ACROSS_PLANS",
                            "plan_id": pid,
                            "message": f"Stripe Price ID {val} ({label}) duplicado entre os planos {seen_prices[val]} e {pid}.",
                        })
                    seen_prices[val] = pid

        return {
            "status": "healthy" if not issues else "drift_detected",
            "issues_count": len(issues),
            "issues": issues,
            "public_plans_count": sum(1 for p in plans if p.get("is_public")),
            "plans": plans,
            "paid_companies_without_stripe_subscription": paid_without_sub,
        }

    def billing_grant_plan(
        self,
        company_id: int,
        plan_id: int,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        check_sql = f"""
        SELECT json_build_object(
          'company', (SELECT row_to_json(c) FROM (SELECT id, name, plan_id, status FROM companies WHERE id = {int(company_id)}) c),
          'target_plan', (SELECT row_to_json(p) FROM (SELECT id, name, price::float AS price FROM plans WHERE id = {int(plan_id)}) p)
        )::text;
        """
        state = self.run_sql_json(check_sql)
        comp = state.get("company")
        tplan = state.get("target_plan")
        if not comp:
            raise AvaliaValidationError(f"Empresa ID {company_id} não encontrada.")
        if not tplan:
            raise AvaliaValidationError(f"Plano ID {plan_id} não encontrado.")

        plan_preview = {
            "action": "billing.grant-plan",
            "company_id": comp["id"],
            "company_name": comp["name"],
            "before": {"plan_id": comp.get("plan_id"), "status": comp.get("status")},
            "after": {"plan_id": tplan["id"], "plan_name": tplan["name"], "status": comp.get("status") or "active"},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return plan_preview

        mutate_sql = f"""
        BEGIN;
        UPDATE companies
        SET plan_id = {int(plan_id)},
            updated_at = NOW()
        WHERE id = {int(company_id)};
        COMMIT;
        SELECT json_build_object('updated_company_id', {int(company_id)}, 'new_plan_id', {int(plan_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return plan_preview

    def billing_backfill_free_plan(
        self,
        reason: str,
        batch_size: int = 200,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = f"""
        SELECT json_build_object(
          'free_plan', (SELECT row_to_json(p) FROM (SELECT id, name, price::float AS price FROM plans WHERE COALESCE(price, 0) = 0 ORDER BY id ASC LIMIT 1) p),
          'total_null_plan_companies', (SELECT COUNT(*) FROM companies WHERE plan_id IS NULL),
          'sample_ids', COALESCE((
            SELECT json_agg(id) FROM (
              SELECT id FROM companies WHERE plan_id IS NULL ORDER BY id ASC LIMIT {int(batch_size)}
            ) s
          ), '[]'::json)
        )::text;
        """
        info = self.run_sql_json(sql)
        free_plan = info.get("free_plan")
        if not free_plan:
            raise AvaliaValidationError("Nenhum Plano Free (price = 0) encontrado na tabela plans.")

        target_ids = info.get("sample_ids") or []
        preview = {
            "action": "billing.backfill-free-plan",
            "free_plan_id": free_plan["id"],
            "free_plan_name": free_plan["name"],
            "total_null_plan_companies": info.get("total_null_plan_companies", 0),
            "batch_size": batch_size,
            "companies_to_update_in_batch": len(target_ids),
            "sample_company_ids": target_ids[:15],
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not target_ids:
            return preview

        mutate_sql = f"""
        BEGIN;
        UPDATE companies
        SET plan_id = {int(free_plan['id'])},
            updated_at = NOW()
        WHERE id IN (
          SELECT id FROM companies WHERE plan_id IS NULL ORDER BY id ASC LIMIT {int(batch_size)}
        );
        COMMIT;
        SELECT json_build_object('backfilled_count', {len(target_ids)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def billing_check_entitlements(self, company_id: int) -> Dict[str, Any]:
        sql = f"""
        SELECT COALESCE((
          SELECT row_to_json(t) FROM (
            SELECT c.id, c.name, c.status, c.verified, c.social_proof_enabled,
                   c.cta_whatsapp_enabled, c.financing_enabled, c.p2p_chat_enabled,
                   c.plan_id,
                   p.name AS plan_name, COALESCE(p.price, 0)::float AS plan_price,
                   p.features AS plan_features_raw,
                   (SELECT COUNT(*) FROM company_projects cp WHERE cp.company_id = c.id AND cp.status = 'published') AS published_projects_count,
                   (SELECT COUNT(*) FROM reviews r WHERE r.company_id = c.id AND r.status = 1) AS approved_reviews_count,
                   (SELECT COUNT(*) FROM billing_company_subscriptions bcs WHERE bcs.company_id = c.id AND bcs.status IN ('active', 'trialing')) AS active_stripe_subs_count
            FROM companies c
            LEFT JOIN plans p ON p.id = c.plan_id
            WHERE c.id = {int(company_id)}
          ) t
        ), '{{}}'::json)::text;
        """
        c = self.run_sql_json(sql)
        if not c or not c.get("id"):
            raise AvaliaValidationError(f"Empresa ID {company_id} não encontrada.")

        features: Dict[str, Any] = {}
        if isinstance(c.get("plan_features_json"), dict) and c["plan_features_json"]:
            features = c["plan_features_json"]
        elif c.get("plan_features_raw"):
            try:
                raw_f = c["plan_features_raw"]
                features = json.loads(raw_f) if isinstance(raw_f, str) else (raw_f or {})
            except Exception:
                features = {}

        warnings: List[str] = []
        if features.get("verified_product") and not c.get("verified"):
            warnings.append(
                "Plano inclui 'verified_product', mas company.verified = FALSE (aguardando verificação documental)."
            )
        if features.get("social_proof") and not c.get("social_proof_enabled"):
            warnings.append(
                "Plano inclui 'social_proof', mas company.social_proof_enabled = FALSE na empresa."
            )
        if features.get("projects_showcase") and int(c.get("published_projects_count") or 0) == 0:
            warnings.append(
                "Plano libera vitrine de projetos ('projects_showcase'), mas a empresa possui 0 projetos publicados."
            )
        if float(c.get("plan_price") or 0) > 0 and int(c.get("active_stripe_subs_count") or 0) == 0:
            warnings.append(
                "Empresa está em plano pago sem assinatura ativa em billing_company_subscriptions (cortesia/manual)."
            )

        return {
            "company_id": c["id"],
            "company_name": c["name"],
            "plan_id": c.get("plan_id"),
            "plan_name": c.get("plan_name") or "Free / Sem Plano",
            "plan_price": c.get("plan_price", 0.0),
            "company_flags": {
                "status": c.get("status"),
                "verified": bool(c.get("verified")),
                "social_proof_enabled": bool(c.get("social_proof_enabled")),
                "cta_whatsapp_enabled": bool(c.get("cta_whatsapp_enabled")),
                "financing_enabled": bool(c.get("financing_enabled")),
                "p2p_chat_enabled": bool(c.get("p2p_chat_enabled")),
            },
            "usage_counts": {
                "published_projects": c.get("published_projects_count", 0),
                "approved_reviews": c.get("approved_reviews_count", 0),
                "active_stripe_subscriptions": c.get("active_stripe_subs_count", 0),
            },
            "enabled_plan_features": [k for k, v in features.items() if v is True or (isinstance(v, int) and v > 0)],
            "plan_features_raw": features,
            "entitlement_warnings": warnings,
        }

    # -------------------------------------------------------------------------
    # 4. COMPANY HEALTH & CLAIMS (R0 / R2)
    # -------------------------------------------------------------------------
    def company_health(self, company_id: int, with_actions: bool = True) -> Dict[str, Any]:
        sql = f"""
        SELECT COALESCE((
          SELECT row_to_json(t) FROM (
            SELECT c.id, c.name, c.slug, c.status, c.verified, c.description,
                   c.website, c.phone, c.whatsapp, c.email_public, c.cnpj,
                   c.state, c.city, c.address, c.latitude, c.longitude,
                   c.working_hours, c.payment_methods, c.certifications,
                   c.founded_year, c.employees_count, c.social_proof_enabled,
                   c.cta_whatsapp_enabled, c.ga4_property_id, c.plan_id,
                   p.name AS plan_name,
                   COALESCE(c.reviews_count, 0) AS reviews_count,
                   COALESCE(c.rating_avg, 0)::float AS rating_avg,
                   (SELECT COUNT(*) FROM categories_companies cc WHERE cc.company_id = c.id) AS categories_count,
                   (SELECT COUNT(*) FROM reviews r WHERE r.company_id = c.id AND r.reply IS NULL) AS unreplied_reviews_count,
                   (SELECT COUNT(*) FROM active_storage_attachments a WHERE a.record_type = 'Company' AND a.record_id = c.id AND a.name = 'logo') AS has_logo,
                   (SELECT COUNT(*) FROM active_storage_attachments a WHERE a.record_type = 'Company' AND a.record_id = c.id AND a.name = 'banner') AS has_banner
            FROM companies c
            LEFT JOIN plans p ON p.id = c.plan_id
            WHERE c.id = {int(company_id)}
          ) t
        ), '{{}}'::json)::text;
        """
        c = self.run_sql_json(sql)
        if not c or not c.get("id"):
            raise AvaliaValidationError(f"Empresa ID {company_id} não encontrada.")

        profile_checks = [
            ("profile_name_present", bool(c.get("name"))),
            ("profile_description_present", bool(c.get("description"))),
            ("profile_logo_present", (c.get("has_logo") or 0) > 0),
            ("profile_banner_present", (c.get("has_banner") or 0) > 0),
            ("profile_contact_present", any(bool(c.get(k)) for k in ("website", "phone", "whatsapp", "email_public"))),
            ("profile_address_present", bool(c.get("city")) and bool(c.get("state"))),
            ("profile_cnpj_present", bool(c.get("cnpj"))),
            ("profile_categories_present", (c.get("categories_count") or 0) > 0),
        ]
        profile_score = round((sum(1 for _, ok in profile_checks if ok) / len(profile_checks)) * 100)

        rev_count = int(c.get("reviews_count") or 0)
        rating_avg = float(c.get("rating_avg") or 0.0)
        reputation_pts = (
            (35 if rev_count >= 1 else 0)
            + (25 if rev_count >= 5 else 0)
            + (20 if rating_avg >= 4.0 else 0)
            + (20 if c.get("verified") else 0)
        )

        discoverability_pts = (
            (40 if (c.get("categories_count") or 0) > 0 else 0)
            + (30 if bool(c.get("city")) and bool(c.get("state")) else 0)
            + (30 if c.get("latitude") is not None and c.get("longitude") is not None else 0)
        )

        integration_pts = (
            (50 if c.get("cta_whatsapp_enabled") or bool(c.get("whatsapp")) else 0)
            + (50 if bool(c.get("ga4_property_id")) else 0)
        )

        content_pts = (
            (50 if bool(c.get("description")) and len(str(c.get("description"))) >= 60 else 0)
            + (50 if bool(c.get("working_hours")) or bool(c.get("certifications")) else 0)
        )

        dimensions = {
            "profile": profile_score,
            "reputation": reputation_pts,
            "content": content_pts,
            "discoverability": discoverability_pts,
            "integration": integration_pts,
        }
        overall_score = round(sum(dimensions.values()) / 5.0)
        missing_items = [name.replace("_present", "_missing") for name, ok in profile_checks if not ok]

        actions: List[Dict[str, Any]] = []
        if with_actions:
            if (c.get("categories_count") or 0) == 0:
                actions.append({"id": "add_categories", "priority": 95, "severity": "high", "title": "Associe a empresa a categorias"})
            if not any(bool(c.get(k)) for k in ("website", "phone", "whatsapp", "email_public")):
                actions.append({"id": "add_contact_info", "priority": 90, "severity": "high", "title": "Adicione canais de contato (WhatsApp/Telefone)"})
            if (c.get("unreplied_reviews_count") or 0) > 0:
                actions.append({"id": "reply_to_reviews", "priority": 85, "severity": "medium", "title": f"Responda a {c['unreplied_reviews_count']} avaliação(ões) pendente(s)"})
            if not c.get("description"):
                actions.append({"id": "add_description", "priority": 80, "severity": "medium", "title": "Escreva uma descrição institucional da empresa"})
            if (c.get("has_logo") or 0) == 0:
                actions.append({"id": "add_logo", "priority": 75, "severity": "medium", "title": "Adicione a logo da empresa"})
            if rev_count < 5:
                actions.append({"id": "invite_reviews", "priority": 70, "severity": "medium", "title": "Convide clientes para atingir 5 avaliações verificadas"})

        return {
            "company_id": c["id"],
            "name": c["name"],
            "city": c.get("city"),
            "state": c.get("state"),
            "plan_id": c.get("plan_id"),
            "plan_name": c.get("plan_name") or "Free / Sem Plano",
            "verified": bool(c.get("verified")),
            "score": overall_score,
            "max_score": 100,
            "dimensions": dimensions,
            "missing_items": missing_items,
            "next_best_actions": actions,
        }

    def company_claims_list(self, status: str = "pending") -> Dict[str, Any]:
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT car.id, car.company_id, c.name AS company_name, car.user_id,
                 u.email AS user_email, u.name AS user_name, car.status,
                 car.message, car.created_at
          FROM company_access_requests car
          LEFT JOIN companies c ON c.id = car.company_id
          LEFT JOIN users u ON u.id = car.user_id
          WHERE car.status = {sql_literal(status)}
          ORDER BY car.created_at DESC
          LIMIT 50
        ) t;
        """
        claims = self.run_sql_json(sql)
        return {"status_filter": status, "count": len(claims), "claims": claims}

    def company_approve_claim(
        self,
        claim_id: int,
        reason: str,
        verify_badge: bool = False,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = f"""
        SELECT COALESCE((
          SELECT row_to_json(t) FROM (
            SELECT car.id, car.company_id, c.name AS company_name, c.verified AS company_verified,
                   car.user_id, u.email AS user_email, car.status
            FROM company_access_requests car
            LEFT JOIN companies c ON c.id = car.company_id
            LEFT JOIN users u ON u.id = car.user_id
            WHERE car.id = {int(claim_id)}
          ) t
        ), '{{}}'::json)::text;
        """
        claim = self.run_sql_json(sql)
        if not claim or not claim.get("id"):
            raise AvaliaValidationError(f"CompanyAccessRequest ID {claim_id} não encontrada.")

        preview = {
            "action": "company.approve-claim",
            "claim_id": claim["id"],
            "company_id": claim.get("company_id"),
            "company_name": claim.get("company_name"),
            "user_id": claim.get("user_id"),
            "user_email": claim.get("user_email"),
            "before": {"status": claim.get("status"), "company_verified": claim.get("company_verified")},
            "after": {
                "status": "approved",
                "company_verified": True if verify_badge else claim.get("company_verified"),
            },
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        verify_sql = (
            f"UPDATE companies SET verified = TRUE, updated_at = NOW() WHERE id = {int(claim['company_id'])};"
            if verify_badge and claim.get("company_id")
            else ""
        )
        mutate_sql = f"""
        BEGIN;
        UPDATE company_access_requests
        SET status = 'approved',
            admin_note = {sql_literal(cleaned_reason)},
            reviewed_at = NOW(),
            updated_at = NOW()
        WHERE id = {int(claim_id)};
        {verify_sql}
        COMMIT;
        SELECT json_build_object('approved_claim_id', {int(claim_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    # -------------------------------------------------------------------------
    # 5. REPUTATION & REVIEWS (R0 / R2)
    # -------------------------------------------------------------------------
    def reputation_queue(self, limit: int = 20) -> Dict[str, Any]:
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT r.id, r.company_id, c.name AS company_name, r.rating::float AS rating,
                 r.headline, LEFT(COALESCE(r.comment, ''), 200) AS comment_excerpt,
                 r.status, r.verified, r.capture_flow_source, r.created_at
          FROM reviews r
          LEFT JOIN companies c ON c.id = r.company_id
          WHERE r.status = 0
          ORDER BY r.created_at DESC
          LIMIT {int(limit)}
        ) t;
        """
        reviews = self.run_sql_json(sql)
        return {"pending_count": len(reviews), "reviews": reviews}

    def reputation_moderate(
        self,
        review_id: int,
        action: str,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        if action not in ("approve", "reject"):
            raise AvaliaValidationError("Ação inválida: use 'approve' ou 'reject'.")
        cleaned_reason = validate_reason(reason)
        new_status = "approved" if action == "approve" else "rejected"
        new_status_int = 1 if action == "approve" else 2

        sql = f"""
        SELECT COALESCE((
          SELECT row_to_json(t) FROM (
            SELECT r.id, r.company_id, c.name AS company_name, r.rating::float AS rating,
                   r.status, LEFT(COALESCE(r.comment, ''), 140) AS comment_excerpt
            FROM reviews r
            LEFT JOIN companies c ON c.id = r.company_id
            WHERE r.id = {int(review_id)}
          ) t
        ), '{{}}'::json)::text;
        """
        rev = self.run_sql_json(sql)
        if not rev or not rev.get("id"):
            raise AvaliaValidationError(f"Review ID {review_id} não encontrada.")

        preview = {
            "action": f"reputation.{action}",
            "review_id": rev["id"],
            "company_id": rev.get("company_id"),
            "company_name": rev.get("company_name"),
            "before": {"status": rev.get("status")},
            "after": {"status": new_status, "status_code": new_status_int},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        mutate_sql = f"""
        BEGIN;
        UPDATE reviews
        SET status = {new_status_int},
            moderation_notes = {sql_literal(cleaned_reason)},
            moderated_at = NOW(),
            updated_at = NOW()
        WHERE id = {int(review_id)};
        COMMIT;
        SELECT json_build_object('moderated_review_id', {int(review_id)}, 'status', {sql_literal(new_status)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    # -------------------------------------------------------------------------
    # 6. REVENUE UPGRADE CANDIDATES (R1)
    # -------------------------------------------------------------------------
    def revenue_upgrade_candidates(
        self,
        limit: int = 10,
        state: Optional[str] = None,
    ) -> Dict[str, Any]:
        state_filter = f"AND c.state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT c.id, c.name, c.city, c.state, c.verified,
                 COALESCE(p.name, 'Free / Sem Plano') AS current_plan,
                 COALESCE(c.profile_views_count, 0) AS profile_views,
                 COALESCE(c.cta_clicks_count, 0) AS cta_clicks,
                 COALESCE(c.whatsapp_clicks_count, 0) AS whatsapp_clicks,
                 COALESCE(c.leads_count, 0) AS leads_count,
                 COALESCE(c.reviews_count, 0) AS reviews_count,
                 COALESCE((SELECT MAX(total_score) FROM intent_scores i WHERE i.company_id = c.id), 0)::float AS max_intent_score,
                 (COALESCE(c.profile_views_count, 0) + COALESCE(c.cta_clicks_count, 0) * 5 + COALESCE(c.reviews_count, 0) * 10) AS commercial_heat_score
          FROM companies c
          LEFT JOIN plans p ON p.id = c.plan_id
          WHERE (c.plan_id IS NULL OR COALESCE(p.price, 0) = 0)
            AND c.status = 'active'
            {state_filter}
          ORDER BY commercial_heat_score DESC, c.reviews_count DESC NULLS LAST, c.id ASC
          LIMIT {int(limit)}
        ) t;
        """
        candidates = self.run_sql_json(sql)
        return {"count": len(candidates), "state_filter": state, "candidates": candidates}

    # -------------------------------------------------------------------------
    # 7. LEADS STUCK (R0)
    # -------------------------------------------------------------------------
    def leads_stuck(self, older_than_hours: int = 2, limit: int = 20) -> Dict[str, Any]:
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT l.id, l.name, l.city, l.state, l.monthly_kwh, l.bill_value,
                 l.company_id, c.name AS target_company_name,
                 l.wizard_status, l.created_at
          FROM leads l
          LEFT JOIN companies c ON c.id = l.company_id
          WHERE l.created_at <= NOW() - INTERVAL '{int(older_than_hours)} hours'
            AND COALESCE(l.wizard_status, 'pending') NOT IN ('converted', 'closed', 'archived')
          ORDER BY l.created_at DESC
          LIMIT {int(limit)}
        ) t;
        """
        leads = self.run_sql_json(sql)
        return {"older_than_hours": older_than_hours, "count": len(leads), "leads": leads}

    # -------------------------------------------------------------------------
    # 8. CURATION AUDIT, PENDING CHANGES, DEDUPLICATION & MERGE (R0 / R1 / R2 / R3)
    # -------------------------------------------------------------------------
    def curation_audit(
        self,
        state: Optional[str] = None,
        detect_duplicates: bool = True,
    ) -> Dict[str, Any]:
        state_where = f"WHERE state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT json_build_object(
          'summary', (
            SELECT row_to_json(s) FROM (
              SELECT COUNT(*) AS total_companies,
                     COUNT(*) FILTER (WHERE phone IS NULL AND whatsapp IS NULL) AS missing_phone_or_whatsapp,
                     COUNT(*) FILTER (WHERE description IS NULL OR description = '') AS missing_description,
                     COUNT(*) FILTER (WHERE city IS NULL OR state IS NULL) AS missing_location,
                     COUNT(*) FILTER (WHERE cnpj IS NULL OR cnpj = '') AS missing_cnpj
              FROM companies
              {state_where}
            ) s
          ),
          'duplicate_names', COALESCE((
            SELECT json_agg(row_to_json(d)) FROM (
              SELECT LOWER(TRIM(name)) AS normalized_name,
                     COUNT(*) AS occurrences,
                     json_agg(json_build_object('id', id, 'name', name, 'city', city, 'state', state)) AS records
              FROM companies
              {state_where}
              GROUP BY LOWER(TRIM(name))
              HAVING COUNT(*) > 1
              ORDER BY COUNT(*) DESC
              LIMIT 25
            ) d
          ), '[]'::json)
        )::text;
        """
        res = self.run_sql_json(sql)
        if not detect_duplicates:
            res.pop("duplicate_names", None)
        return res

    def curation_pending_changes(self, status: str = "pending", limit: int = 30) -> Dict[str, Any]:
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT pc.id, pc.company_id, c.name AS company_name, pc.user_id,
                 pc.change_type, pc.status, pc.data, pc.created_at
          FROM pending_changes pc
          LEFT JOIN companies c ON c.id = pc.company_id
          WHERE pc.status = {sql_literal(status)}
          ORDER BY pc.created_at DESC
          LIMIT {int(limit)}
        ) t;
        """
        changes = self.run_sql_json(sql)
        return {"status_filter": status, "count": len(changes), "pending_changes": changes}

    def curation_resolve_change(
        self,
        change_id: int,
        action: str,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        if action not in ("approve", "reject"):
            raise AvaliaValidationError("Ação inválida: use 'approve' ou 'reject'.")
        cleaned_reason = validate_reason(reason)
        new_status = "approved" if action == "approve" else "rejected"

        sql = f"""
        SELECT COALESCE((
          SELECT row_to_json(t) FROM (
            SELECT pc.id, pc.company_id, c.name AS company_name,
                   pc.change_type, pc.status, pc.data
            FROM pending_changes pc
            LEFT JOIN companies c ON c.id = pc.company_id
            WHERE pc.id = {int(change_id)}
          ) t
        ), '{{}}'::json)::text;
        """
        pc = self.run_sql_json(sql)
        if not pc or not pc.get("id"):
            raise AvaliaValidationError(f"PendingChange ID {change_id} não encontrada.")

        preview = {
            "action": f"curation.resolve-change.{action}",
            "change_id": pc["id"],
            "company_id": pc.get("company_id"),
            "company_name": pc.get("company_name"),
            "change_type": pc.get("change_type"),
            "before": {"status": pc.get("status")},
            "after": {"status": new_status},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        ts_col = "approved_at = NOW()" if action == "approve" else f"rejected_at = NOW(), rejection_reason = {sql_literal(cleaned_reason)}"
        mutate_sql = f"""
        BEGIN;
        UPDATE pending_changes
        SET status = {sql_literal(new_status)},
            {ts_col},
            updated_at = NOW()
        WHERE id = {int(change_id)};
        COMMIT;
        SELECT json_build_object('resolved_change_id', {int(change_id)}, 'status', {sql_literal(new_status)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def curation_clean_stale_changes(
        self,
        reason: str,
        company_id: Optional[int] = None,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        comp_filter = f"AND pc.company_id = {int(company_id)}" if company_id else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT id, company_id, change_type, data, created_at, kept_newest_id
          FROM (
            SELECT pc.id, pc.company_id, pc.change_type, pc.data, pc.created_at,
                   FIRST_VALUE(pc.id) OVER (
                     PARTITION BY pc.company_id, pc.change_type, COALESCE(pc.data::text, '')
                     ORDER BY pc.created_at DESC, pc.id DESC
                   ) AS kept_newest_id,
                   ROW_NUMBER() OVER (
                     PARTITION BY pc.company_id, pc.change_type, COALESCE(pc.data::text, '')
                     ORDER BY pc.created_at DESC, pc.id DESC
                   ) AS rn
            FROM pending_changes pc
            WHERE pc.status = 'pending' {comp_filter}
          ) ranked
          WHERE rn > 1
          ORDER BY id ASC
        ) t;
        """
        stale = self.run_sql_json(sql)
        stale_ids = [int(item["id"]) for item in stale]
        preview = {
            "action": "curation.clean-stale-changes",
            "company_filter": company_id,
            "stale_duplicates_count": len(stale_ids),
            "stale_change_ids": stale_ids,
            "stale_changes": stale,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not stale_ids:
            return preview

        id_list = ", ".join(str(i) for i in stale_ids)
        mutate_sql = f"""
        BEGIN;
        UPDATE pending_changes
        SET status = 'rejected',
            rejected_at = NOW(),
            rejection_reason = {sql_literal(cleaned_reason)},
            updated_at = NOW()
        WHERE id IN ({id_list});
        COMMIT;
        SELECT json_build_object('cleaned_count', {len(stale_ids)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def curation_deactivate_duplicate(
        self,
        duplicate_id: int,
        keep_id: int,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        if int(duplicate_id) == int(keep_id):
            raise AvaliaValidationError("O ID duplicado e o ID mantido (--keep) devem ser diferentes.")
        cleaned_reason = validate_reason(reason)

        sql = f"""
        SELECT json_build_object(
          'duplicate', (SELECT row_to_json(d) FROM (SELECT id, name, city, state, status, reviews_count FROM companies WHERE id = {int(duplicate_id)}) d),
          'master', (SELECT row_to_json(m) FROM (SELECT id, name, city, state, status, reviews_count FROM companies WHERE id = {int(keep_id)}) m)
        )::text;
        """
        pair = self.run_sql_json(sql)
        dup = pair.get("duplicate")
        master = pair.get("master")
        if not dup:
            raise AvaliaValidationError(f"Empresa duplicada ID {duplicate_id} não encontrada.")
        if not master:
            raise AvaliaValidationError(f"Empresa principal (--keep) ID {keep_id} não encontrada.")

        preview = {
            "action": "curation.deactivate-duplicate",
            "duplicate_company": dup,
            "keep_master_company": master,
            "before": {"duplicate_status": dup.get("status")},
            "after": {"duplicate_status": "inactive"},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        mutate_sql = f"""
        BEGIN;
        UPDATE companies
        SET status = 'inactive',
            rejected_reason = {sql_literal(f"Duplicata de ID {keep_id}: {cleaned_reason}")},
            updated_at = NOW()
        WHERE id = {int(duplicate_id)};
        COMMIT;
        SELECT json_build_object('deactivated_id', {int(duplicate_id)}, 'kept_id', {int(keep_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def curation_merge_duplicates(
        self,
        keep_id: int,
        merge_id: int,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        if int(keep_id) == int(merge_id):
            raise AvaliaValidationError("Os IDs --keep e --merge devem ser diferentes.")
        cleaned_reason = validate_reason(reason)

        sql = f"""
        SELECT json_build_object(
          'master', (SELECT row_to_json(m) FROM (SELECT id, name, city, state, status FROM companies WHERE id = {int(keep_id)}) m),
          'duplicate', (SELECT row_to_json(d) FROM (SELECT id, name, city, state, status FROM companies WHERE id = {int(merge_id)}) d),
          'relations_to_transfer', json_build_object(
            'reviews', (SELECT COUNT(*) FROM reviews WHERE company_id = {int(merge_id)}),
            'leads', (SELECT COUNT(*) FROM leads WHERE company_id = {int(merge_id)}),
            'categories', (SELECT COUNT(*) FROM categories_companies WHERE company_id = {int(merge_id)}),
            'projects', (SELECT COUNT(*) FROM company_projects WHERE company_id = {int(merge_id)})
          )
        )::text;
        """
        info = self.run_sql_json(sql)
        master = info.get("master")
        dup = info.get("duplicate")
        if not master:
            raise AvaliaValidationError(f"Empresa master (--keep) ID {keep_id} não encontrada.")
        if not dup:
            raise AvaliaValidationError(f"Empresa duplicada (--merge) ID {merge_id} não encontrada.")

        preview = {
            "action": "curation.merge-duplicates",
            "keep_master_company": master,
            "merge_duplicate_company": dup,
            "relations_to_transfer": info.get("relations_to_transfer", {}),
            "after": {
                "master_status": master.get("status"),
                "duplicate_status": "inactive",
            },
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        mutate_sql = f"""
        BEGIN;
        INSERT INTO categories_companies (company_id, category_id)
        SELECT {int(keep_id)}, cc.category_id
        FROM categories_companies cc
        WHERE cc.company_id = {int(merge_id)}
          AND NOT EXISTS (
            SELECT 1 FROM categories_companies existing
            WHERE existing.company_id = {int(keep_id)} AND existing.category_id = cc.category_id
          );

        DELETE FROM categories_companies WHERE company_id = {int(merge_id)};
        UPDATE reviews SET company_id = {int(keep_id)}, updated_at = NOW() WHERE company_id = {int(merge_id)};
        UPDATE leads SET company_id = {int(keep_id)}, updated_at = NOW() WHERE company_id = {int(merge_id)};
        UPDATE company_projects SET company_id = {int(keep_id)}, updated_at = NOW() WHERE company_id = {int(merge_id)};

        UPDATE companies
        SET status = 'inactive',
            rejected_reason = {sql_literal(f"Merged into ID {keep_id}: {cleaned_reason}")},
            updated_at = NOW()
        WHERE id = {int(merge_id)};

        UPDATE companies
        SET reviews_count = (SELECT COUNT(*) FROM reviews r WHERE r.company_id = {int(keep_id)} AND r.status = 1),
            rating_avg = COALESCE((SELECT ROUND(AVG(r.rating)::numeric, 2) FROM reviews r WHERE r.company_id = {int(keep_id)} AND r.status = 1), 0),
            leads_count = (SELECT COUNT(*) FROM leads l WHERE l.company_id = {int(keep_id)}),
            updated_at = NOW()
        WHERE id = {int(keep_id)};
        COMMIT;
        SELECT json_build_object('merged_from', {int(merge_id)}, 'into_master', {int(keep_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    # -------------------------------------------------------------------------
    # 8B. CATEGORIES MANAGEMENT & AUTO-CLASSIFICATION (R0 / R2)
    # -------------------------------------------------------------------------
    def category_list(self, empty_only: bool = False) -> Dict[str, Any]:
        sql = """
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT cat.id, cat.name, cat.seo_url, cat.parent_id, cat.kind,
                 cat.status, cat.featured,
                 COALESCE(cat.companies_count, 0) AS cached_companies_count,
                 (SELECT COUNT(*) FROM categories_companies cc WHERE cc.category_id = cat.id) AS actual_companies_count,
                 (SELECT COUNT(*) FROM companies c WHERE c.primary_category_id = cat.id) AS primary_companies_count,
                 (cat.seo_title IS NOT NULL AND cat.seo_title <> '') AS has_seo_title
          FROM categories cat
          ORDER BY cat.parent_id NULLS FIRST, cat.id ASC
        ) t;
        """
        cats = self.run_sql_json(sql)
        if empty_only:
            cats = [c for c in cats if int(c.get("actual_companies_count") or 0) == 0]
        drift_count = sum(
            1 for c in cats if int(c.get("cached_companies_count") or 0) != int(c.get("actual_companies_count") or 0)
        )
        return {
            "count": len(cats),
            "empty_only": empty_only,
            "counter_cache_drift_count": drift_count,
            "categories": cats,
        }

    def category_uncategorized_companies(
        self,
        state: Optional[str] = None,
        limit: int = 30,
    ) -> Dict[str, Any]:
        state_filter = f"AND c.state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT json_build_object(
          'total_uncategorized_active', (
            SELECT COUNT(*)
            FROM companies c
            LEFT JOIN categories_companies cc ON cc.company_id = c.id
            WHERE c.status = 'active' AND cc.category_id IS NULL {state_filter}
          ),
          'companies', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT c.id, c.name, c.city, c.state, c.primary_category_id, c.verified
              FROM companies c
              LEFT JOIN categories_companies cc ON cc.company_id = c.id
              WHERE c.status = 'active' AND cc.category_id IS NULL {state_filter}
              ORDER BY c.verified DESC, c.id ASC
              LIMIT {int(limit)}
            ) t
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def category_assign(
        self,
        company_id: int,
        category_id: int,
        reason: str,
        set_primary: bool = True,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = f"""
        SELECT json_build_object(
          'company', (SELECT row_to_json(c) FROM (SELECT id, name, city, state, primary_category_id FROM companies WHERE id = {int(company_id)}) c),
          'category', (SELECT row_to_json(cat) FROM (SELECT id, name, seo_url, status FROM categories WHERE id = {int(category_id)}) cat),
          'already_linked', EXISTS(SELECT 1 FROM categories_companies WHERE company_id = {int(company_id)} AND category_id = {int(category_id)})
        )::text;
        """
        info = self.run_sql_json(sql)
        comp = info.get("company")
        cat = info.get("category")
        if not comp:
            raise AvaliaValidationError(f"Empresa ID {company_id} não encontrada.")
        if not cat:
            raise AvaliaValidationError(f"Categoria ID {category_id} não encontrada.")

        already = bool(info.get("already_linked"))
        preview = {
            "action": "category.assign",
            "company_id": comp["id"],
            "company_name": comp["name"],
            "category_id": cat["id"],
            "category_name": cat["name"],
            "before": {
                "already_linked": already,
                "primary_category_id": comp.get("primary_category_id"),
            },
            "after": {
                "linked": True,
                "primary_category_id": cat["id"] if set_primary else comp.get("primary_category_id"),
            },
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        insert_link_sql = (
            ""
            if already
            else f"INSERT INTO categories_companies (company_id, category_id) VALUES ({int(company_id)}, {int(category_id)});"
        )
        primary_sql = (
            f"UPDATE companies SET primary_category_id = {int(category_id)}, updated_at = NOW() WHERE id = {int(company_id)};"
            if set_primary
            else ""
        )
        sync_counter_sql = f"""
        UPDATE categories
        SET companies_count = (SELECT COUNT(*) FROM categories_companies WHERE category_id = {int(category_id)}),
            updated_at = NOW()
        WHERE id = {int(category_id)};
        """
        mutate_sql = f"""
        BEGIN;
        {insert_link_sql}
        {primary_sql}
        {sync_counter_sql}
        COMMIT;
        SELECT json_build_object('assigned', TRUE, 'company_id', {int(company_id)}, 'category_id', {int(category_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def category_sync_counters(self, reason: str, dry_run: bool = True) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        listing = self.category_list(empty_only=False)
        drifted = [
            {
                "id": c["id"],
                "name": c["name"],
                "cached_companies_count": c["cached_companies_count"],
                "actual_companies_count": c["actual_companies_count"],
            }
            for c in listing.get("categories", [])
            if int(c.get("cached_companies_count") or 0) != int(c.get("actual_companies_count") or 0)
        ]
        preview = {
            "action": "category.sync-counters",
            "drifted_categories_count": len(drifted),
            "drifted_categories": drifted,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not drifted:
            return preview

        mutate_sql = """
        BEGIN;
        UPDATE categories cat
        SET companies_count = (SELECT COUNT(*) FROM categories_companies cc WHERE cc.category_id = cat.id),
            updated_at = NOW()
        WHERE COALESCE(cat.companies_count, 0) <> (SELECT COUNT(*) FROM categories_companies cc WHERE cc.category_id = cat.id);
        COMMIT;
        SELECT json_build_object('synced', TRUE)::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def category_auto_classify(
        self,
        reason: str,
        state: Optional[str] = None,
        default_category_id: int = 70,
        limit: int = 100,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        state_filter = f"AND c.state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT json_build_object(
          'default_category', (SELECT row_to_json(cat) FROM (SELECT id, name FROM categories WHERE id = {int(default_category_id)}) cat),
          'uncategorized', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT c.id, c.name, c.city, c.state
              FROM companies c
              LEFT JOIN categories_companies cc ON cc.company_id = c.id
              WHERE c.status = 'active' AND cc.category_id IS NULL {state_filter}
              ORDER BY c.id ASC
              LIMIT {int(limit)}
            ) t
          ), '[]'::json)
        )::text;
        """
        info = self.run_sql_json(sql)
        def_cat = info.get("default_category")
        if not def_cat:
            raise AvaliaValidationError(f"Categoria padrão ID {default_category_id} não encontrada.")

        orphans = info.get("uncategorized") or []
        company_ids = [int(c["id"]) for c in orphans]
        preview = {
            "action": "category.auto-classify",
            "target_category_id": def_cat["id"],
            "target_category_name": def_cat["name"],
            "state_filter": state,
            "companies_to_classify_count": len(company_ids),
            "sample_companies": orphans[:15],
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not company_ids:
            return preview

        id_list = ", ".join(str(i) for i in company_ids)
        mutate_sql = f"""
        BEGIN;
        INSERT INTO categories_companies (company_id, category_id)
        SELECT c.id, {int(default_category_id)}
        FROM companies c
        WHERE c.id IN ({id_list})
          AND NOT EXISTS (
            SELECT 1 FROM categories_companies cc
            WHERE cc.company_id = c.id AND cc.category_id = {int(default_category_id)}
          );

        UPDATE companies
        SET primary_category_id = COALESCE(primary_category_id, {int(default_category_id)}),
            updated_at = NOW()
        WHERE id IN ({id_list});

        UPDATE categories
        SET companies_count = (SELECT COUNT(*) FROM categories_companies WHERE category_id = {int(default_category_id)}),
            updated_at = NOW()
        WHERE id = {int(default_category_id)};
        COMMIT;
        SELECT json_build_object('classified_count', {len(company_ids)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    # -------------------------------------------------------------------------
    # 9. STOREFRONT ASSETS: PROJECTS & MATERIALS (R0 / R2)
    # -------------------------------------------------------------------------
    def storefront_pending_assets(self, company_id: Optional[int] = None) -> Dict[str, Any]:
        comp_where = f"AND company_id = {int(company_id)}" if company_id else ""
        sql = f"""
        SELECT json_build_object(
          'pending_projects', COALESCE((
            SELECT json_agg(row_to_json(p)) FROM (
              SELECT cp.id, cp.company_id, c.name AS company_name, cp.title,
                     cp.city, cp.state, cp.capacity_value::float AS capacity_value,
                     cp.capacity_unit, cp.status, cp.created_at
              FROM company_projects cp
              LEFT JOIN companies c ON c.id = cp.company_id
              WHERE cp.status IN ('pending', 'draft') {comp_where.replace('company_id', 'cp.company_id')}
              ORDER BY cp.created_at DESC
              LIMIT 30
            ) p
          ), '[]'::json),
          'pending_materials', COALESCE((
            SELECT json_agg(row_to_json(m)) FROM (
              SELECT cm.id, cm.company_id, c.name AS company_name, cm.title,
                     cm.material_type, cm.status, cm.created_at
              FROM company_materials cm
              LEFT JOIN companies c ON c.id = cm.company_id
              WHERE cm.status IN ('pending', 'draft') {comp_where.replace('company_id', 'cm.company_id')}
              ORDER BY cm.created_at DESC
              LIMIT 30
            ) m
          ), '[]'::json)
        )::text;
        """
        res = self.run_sql_json(sql)
        res["total_pending_assets"] = len(res.get("pending_projects", [])) + len(res.get("pending_materials", []))
        return res

    def storefront_approve_asset(
        self,
        asset_type: str,
        asset_id: int,
        action: str,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        if asset_type not in ("project", "material"):
            raise AvaliaValidationError("Tipo inválido: use 'project' ou 'material'.")
        if action not in ("approve", "reject"):
            raise AvaliaValidationError("Ação inválida: use 'approve' ou 'reject'.")
        cleaned_reason = validate_reason(reason)

        table = "company_projects" if asset_type == "project" else "company_materials"
        new_status = "published" if action == "approve" else "rejected"

        sql = f"""
        SELECT COALESCE((
          SELECT row_to_json(t) FROM (
            SELECT a.id, a.company_id, c.name AS company_name, a.title, a.status
            FROM {table} a
            LEFT JOIN companies c ON c.id = a.company_id
            WHERE a.id = {int(asset_id)}
          ) t
        ), '{{}}'::json)::text;
        """
        asset = self.run_sql_json(sql)
        if not asset or not asset.get("id"):
            raise AvaliaValidationError(f"Ativo {asset_type} ID {asset_id} não encontrado.")

        preview = {
            "action": f"storefront.{action}-{asset_type}",
            "asset_type": asset_type,
            "asset_id": asset["id"],
            "title": asset.get("title"),
            "company_id": asset.get("company_id"),
            "company_name": asset.get("company_name"),
            "before": {"status": asset.get("status")},
            "after": {"status": new_status},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        pub_col = "published_at = NOW(), moderation_reason = NULL" if action == "approve" else f"moderation_reason = {sql_literal(cleaned_reason)}"
        mutate_sql = f"""
        BEGIN;
        UPDATE {table}
        SET status = {sql_literal(new_status)},
            {pub_col},
            updated_at = NOW()
        WHERE id = {int(asset_id)};
        COMMIT;
        SELECT json_build_object('updated_asset_id', {int(asset_id)}, 'status', {sql_literal(new_status)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    # -------------------------------------------------------------------------
    # 10. SEO & AEO METADATA AUDIT & AUTOFILL (R0 / R2)
    # -------------------------------------------------------------------------
    def aeo_validate_storefront(self, company_id: Optional[int] = None) -> Dict[str, Any]:
        target_filter = f"WHERE c.id = {int(company_id)}" if company_id else "WHERE c.status = 'active'"
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT c.id, c.name, c.slug, c.city, c.state, c.verified,
                 p.name AS plan_name,
                 (c.seo_title IS NOT NULL AND c.seo_title <> '') AS has_seo_title,
                 (c.meta_description IS NOT NULL AND c.meta_description <> '') AS has_meta_description,
                 COALESCE(c.reviews_count, 0) AS reviews_count,
                 COALESCE(c.rating_avg, 0)::float AS rating_avg
          FROM companies c
          LEFT JOIN plans p ON p.id = c.plan_id
          {target_filter}
          ORDER BY c.verified DESC, c.reviews_count DESC NULLS LAST
          LIMIT 5
        ) t;
        """
        samples = self.run_sql_json(sql)
        return {
            "storefront_ready": len(samples) > 0,
            "evaluated_profiles_count": len(samples),
            "profiles": samples,
        }

    def seo_audit_metadata(self, state: Optional[str] = None, limit: int = 20) -> Dict[str, Any]:
        state_filter = f"AND state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT json_build_object(
          'companies_summary', (
            SELECT row_to_json(s) FROM (
              SELECT COUNT(*) AS total_active,
                     COUNT(*) FILTER (WHERE seo_title IS NULL OR TRIM(seo_title) = '') AS missing_seo_title,
                     COUNT(*) FILTER (WHERE meta_description IS NULL OR TRIM(meta_description) = '') AS missing_meta_description,
                     COUNT(*) FILTER (WHERE slug IS NULL OR TRIM(slug) = '') AS missing_slug
              FROM companies
              WHERE status = 'active' {state_filter}
            ) s
          ),
          'categories_summary', (
            SELECT row_to_json(cs) FROM (
              SELECT COUNT(*) AS total_active,
                     COUNT(*) FILTER (WHERE seo_title IS NULL OR TRIM(seo_title) = '') AS missing_seo_title,
                     COUNT(*) FILTER (WHERE seo_description IS NULL OR TRIM(seo_description) = '') AS missing_seo_description
              FROM categories
              WHERE status = 'active'
            ) cs
          ),
          'seo_landing_pages_count', (SELECT COUNT(*) FROM seo_landing_pages),
          'sample_companies_missing_meta', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT id, name, city, state, slug, seo_title, meta_description
              FROM companies
              WHERE status = 'active'
                AND (seo_title IS NULL OR TRIM(seo_title) = '' OR meta_description IS NULL OR TRIM(meta_description) = '')
                {state_filter}
              ORDER BY verified DESC, id ASC
              LIMIT {int(limit)}
            ) t
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def seo_autofill_metadata(
        self,
        target: str,
        reason: str,
        state: Optional[str] = None,
        limit: int = 100,
        dry_run: bool = True,
        with_gsc: bool = False,
    ) -> Dict[str, Any]:
        """V2: generate reviewable proposals, never publish unreviewed text."""
        from cli_anything.avalia.utils.seo_metadata import (
            attach_gsc, category_proposal, company_proposal, fingerprint, mark_duplicates,
        )
        if target not in ("companies", "categories"):
            raise AvaliaValidationError("Alvo inválido: use 'companies' ou 'categories'.")
        cleaned_reason = validate_reason(reason)
        if not dry_run:
            raise AvaliaValidationError(
                "SEO Metadata V2: --apply bloqueado. Exporte e revise o manifesto; "
                "a publicação exige um fluxo editorial aprovado e certificado."
            )
        if not 1 <= int(limit) <= 10000:
            raise AvaliaValidationError("--limit deve estar entre 1 e 10000.")
        if target == "companies":
            state_filter = f"AND c.state = {sql_literal(state.upper())}" if state else ""
            sql = f"""
            SELECT COALESCE(json_agg(row_to_json(t) ORDER BY t.id), '[]'::json)::text FROM (
              SELECT c.id, c.name, c.slug, c.city, c.state, c.description, c.website,
                     c.services_offered, c.seo_title, c.meta_description, c.seo_description,
                     c.updated_at,
                     COALESCE((SELECT json_agg(row_to_json(cat) ORDER BY cat.id) FROM (
                       SELECT DISTINCT ca.id, ca.name FROM categories ca
                       JOIN categories_companies cc ON cc.category_id = ca.id
                       WHERE cc.company_id = c.id AND ca.status = 'active'
                     ) cat), '[]'::json) AS categories,
                     COALESCE((SELECT json_agg(row_to_json(prod) ORDER BY prod.id) FROM (
                       SELECT DISTINCT p.id, p.name FROM products p
                       WHERE p.status = 'active' AND (
                         p.company_id = c.id OR EXISTS (
                           SELECT 1 FROM company_products cp
                           WHERE cp.product_id = p.id AND cp.company_id = c.id AND cp.status = 'active'
                         )
                       )
                     ) prod), '[]'::json) AS products,
                     COALESCE((SELECT json_agg(row_to_json(svc) ORDER BY svc.id) FROM (
                       SELECT s.id, s.name FROM company_services s
                       WHERE s.company_id = c.id AND s.status = 'active'
                     ) svc), '[]'::json) AS services
              FROM companies c
              WHERE c.status = 'active'
                AND (NULLIF(TRIM(c.seo_title), '') IS NULL
                     OR NULLIF(TRIM(c.meta_description), '') IS NULL
                     OR NULLIF(TRIM(c.seo_description), '') IS NULL)
                {state_filter}
              ORDER BY c.id ASC LIMIT {int(limit)}
            ) t;
            """
            make_proposal = company_proposal
        else:
            sql = f"""
            SELECT COALESCE(json_agg(row_to_json(t) ORDER BY t.id), '[]'::json)::text FROM (
              SELECT c.id, c.name, c.seo_url, c.description, c.short_description,
                     c.seo_title, c.seo_description, c.updated_at,
                     COALESCE((SELECT json_agg(f.question ORDER BY f.id) FROM category_faqs f
                               WHERE f.category_id = c.id AND f.status = 'published'), '[]'::json) AS faq_questions
              FROM categories c WHERE c.status = 'active'
                AND (NULLIF(TRIM(c.seo_title), '') IS NULL OR NULLIF(TRIM(c.seo_description), '') IS NULL)
              ORDER BY c.id ASC LIMIT {int(limit)}
            ) t;
            """
            make_proposal = category_proposal
        rows = self.run_sql_json(sql)
        if not isinstance(rows, list):
            raise AvaliaBackendError("Inventário SEO inválido: esperava lista de registros.")
        proposals = [make_proposal(row) for row in rows]
        for proposal, row in zip(proposals, rows):
            proposal["observed_updated_at"] = row.get("updated_at")
        duplicates = mark_duplicates(proposals)
        gsc = {"status": "not_requested", "property": "sc-domain:avaliasolar.com.br"}
        if with_gsc:
            try:
                start, end, _, _ = self._gsc_date_window(28)
                gsc_rows = self._gsc_search_analytics(
                    gsc["property"], start, end, dimensions=["page", "query"], row_limit=25000
                )
                gsc.update({"status": "queried", "period": {"start": start, "end": end},
                            "returned_rows": len(gsc_rows), "row_limit": 25000,
                            "coverage": "limited_to_returned_rows; absence is not zero traffic"})
                if target == "companies":
                    attach_gsc(proposals, gsc_rows)
                else:
                    # Category URL mapping must be confirmed against canonical routes.
                    gsc["category_path_mapping"] = "requires_canonical_validation"
                    gsc["rows"] = gsc_rows
            except Exception as exc:
                gsc.update({"status": "unavailable", "error_type": type(exc).__name__})
        manifest = {
            "schema_version": 2, "environment": self.env, "target": target,
            "state_filter": state if target == "companies" else None,
            "reason": cleaned_reason, "proposals": proposals, "duplicates": duplicates,
            "gsc": gsc, "publication_status": "blocked_pending_editorial_approval",
        }
        return {
            "action": "seo.autofill-metadata." + target,
            "state_filter": manifest["state_filter"],
            "records_to_update_count": len(proposals),
            "sample_previews": proposals[:10], "reason": cleaned_reason, "applied": False,
            "engine_version": 2, "publishable_count": 0, "review_required_count": len(proposals),
            "limit_reached": len(rows) == int(limit),
            "manifest": manifest, "manifest_sha256": fingerprint(manifest),
        }


    # -------------------------------------------------------------------------
    # 11. WAVE 3 COMMANDS (#33 to #46) — 100% DOMAIN COVERAGE
    # -------------------------------------------------------------------------
    def company_sync_pro_flags(
        self,
        reason: str,
        company_id: Optional[int] = None,
        verify_companies: bool = False,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        comp_filter = f"AND c.id = {int(company_id)}" if company_id else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT c.id, c.name, c.plan_id, p.name AS plan_name, p.price::float AS plan_price,
                 COALESCE(c.verified, FALSE) AS verified,
                 COALESCE(c.social_proof_enabled, FALSE) AS social_proof_enabled,
                 COALESCE(c.cta_whatsapp_enabled, FALSE) AS cta_whatsapp_enabled,
                 COALESCE(c.p2p_chat_enabled, FALSE) AS p2p_chat_enabled
          FROM companies c
          JOIN plans p ON p.id = c.plan_id
          WHERE COALESCE(p.price, 0) > 0
            {comp_filter}
          ORDER BY c.id ASC
        ) t;
        """
        paid_companies = self.run_sql_json(sql)
        to_update = [
            c
            for c in paid_companies
            if not c.get("social_proof_enabled")
            or not c.get("p2p_chat_enabled")
            or (verify_companies and not c.get("verified"))
        ]
        target_ids = [int(c["id"]) for c in to_update]
        preview = {
            "action": "company.sync-pro-flags",
            "paid_companies_evaluated": len(paid_companies),
            "companies_needing_sync_count": len(target_ids),
            "verify_flag_included": verify_companies,
            "companies": [
                {
                    "id": c["id"],
                    "name": c["name"],
                    "plan_name": c["plan_name"],
                    "before": {
                        "verified": c["verified"],
                        "social_proof_enabled": c["social_proof_enabled"],
                        "p2p_chat_enabled": c["p2p_chat_enabled"],
                    },
                    "after": {
                        "verified": True if verify_companies else c["verified"],
                        "social_proof_enabled": True,
                        "p2p_chat_enabled": True,
                    },
                }
                for c in to_update
            ],
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not target_ids:
            return preview

        id_list = ", ".join(str(i) for i in target_ids)
        verify_set = ", verified = TRUE" if verify_companies else ""
        mutate_sql = f"""
        BEGIN;
        UPDATE companies
        SET social_proof_enabled = TRUE,
            p2p_chat_enabled = TRUE
            {verify_set},
            updated_at = NOW()
        WHERE id IN ({id_list});
        COMMIT;
        SELECT json_build_object('synced_pro_companies', {len(target_ids)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def company_geo_audit(self, state: Optional[str] = None, limit: int = 20) -> Dict[str, Any]:
        state_filter = f"AND state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT json_build_object(
          'summary', (
            SELECT row_to_json(s) FROM (
              SELECT COUNT(*) AS total_active,
                     COUNT(*) FILTER (WHERE latitude IS NOT NULL AND longitude IS NOT NULL) AS with_coordinates,
                     COUNT(*) FILTER (WHERE latitude IS NULL OR longitude IS NULL) AS missing_coordinates,
                     COUNT(*) FILTER (WHERE city IS NULL OR TRIM(city) = '' OR state IS NULL OR TRIM(state) = '') AS missing_city_or_state
              FROM companies
              WHERE status = 'active' {state_filter}
            ) s
          ),
          'by_state', COALESCE((
            SELECT json_agg(row_to_json(st)) FROM (
              SELECT COALESCE(NULLIF(TRIM(state), ''), 'SEM_UF') AS state,
                     COUNT(*) AS active_companies,
                     COUNT(*) FILTER (WHERE latitude IS NOT NULL AND longitude IS NOT NULL) AS geocoded_companies
              FROM companies
              WHERE status = 'active' {state_filter}
              GROUP BY COALESCE(NULLIF(TRIM(state), ''), 'SEM_UF')
              ORDER BY active_companies DESC
            ) st
          ), '[]'::json),
          'sample_missing_coordinates', COALESCE((
            SELECT json_agg(row_to_json(m)) FROM (
              SELECT id, name, city, state, address
              FROM companies
              WHERE status = 'active' AND (latitude IS NULL OR longitude IS NULL) {state_filter}
              ORDER BY verified DESC, id ASC
              LIMIT {int(limit)}
            ) m
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def leads_unassigned(self, state: Optional[str] = None, limit: int = 25) -> Dict[str, Any]:
        state_filter = f"AND l.state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT json_build_object(
          'total_unassigned', (SELECT COUNT(*) FROM leads l WHERE l.company_id IS NULL {state_filter}),
          'leads', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT l.id, l.name, l.city, l.state, l.monthly_kwh, l.bill_value,
                     l.product_vertical, l.wizard_status, l.created_at,
                     (
                       SELECT COUNT(*) FROM companies c
                       WHERE c.status = 'active' AND UPPER(TRIM(c.state)) = UPPER(TRIM(l.state))
                     ) AS active_companies_in_state
              FROM leads l
              WHERE l.company_id IS NULL {state_filter}
              ORDER BY l.created_at DESC
              LIMIT {int(limit)}
            ) t
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def leads_assign(
        self,
        lead_id: int,
        company_id: int,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = f"""
        SELECT json_build_object(
          'lead', (SELECT row_to_json(l) FROM (SELECT id, name, city, state, company_id, wizard_status FROM leads WHERE id = {int(lead_id)}) l),
          'company', (SELECT row_to_json(c) FROM (SELECT id, name, city, state, status FROM companies WHERE id = {int(company_id)}) c)
        )::text;
        """
        info = self.run_sql_json(sql)
        lead = info.get("lead")
        comp = info.get("company")
        if not lead:
            raise AvaliaValidationError(f"Lead ID {lead_id} não encontrado.")
        if not comp:
            raise AvaliaValidationError(f"Empresa ID {company_id} não encontrada.")

        preview = {
            "action": "leads.assign",
            "lead_id": lead["id"],
            "lead_name": lead.get("name"),
            "lead_location": f"{lead.get('city') or '-'}/{lead.get('state') or '-'}",
            "target_company_id": comp["id"],
            "target_company_name": comp["name"],
            "before": {"company_id": lead.get("company_id")},
            "after": {"company_id": comp["id"]},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        mutate_sql = f"""
        BEGIN;
        UPDATE leads
        SET company_id = {int(company_id)},
            updated_at = NOW()
        WHERE id = {int(lead_id)};

        UPDATE companies
        SET leads_count = (SELECT COUNT(*) FROM leads WHERE company_id = {int(company_id)}),
            updated_at = NOW()
        WHERE id = {int(company_id)};
        COMMIT;
        SELECT json_build_object('assigned_lead_id', {int(lead_id)}, 'company_id', {int(company_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def market_supply_demand_gaps(self, min_leads: int = 1, limit: int = 25) -> Dict[str, Any]:
        sql = f"""
        WITH grouped_leads AS (
          SELECT COALESCE(NULLIF(UPPER(TRIM(state)), ''), 'SEM_UF') AS norm_state,
                 COALESCE(NULLIF(INITCAP(TRIM(city)), ''), 'Sem Cidade') AS norm_city,
                 COUNT(id) AS leads_demand_count
          FROM leads
          GROUP BY 1, 2
          HAVING COUNT(id) >= {int(min_leads)}
        )
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT gl.norm_state AS state,
                 gl.norm_city AS city,
                 gl.leads_demand_count,
                 (
                   SELECT COUNT(*) FROM companies c
                   WHERE c.status = 'active'
                     AND UPPER(TRIM(COALESCE(c.state, ''))) = gl.norm_state
                     AND INITCAP(TRIM(COALESCE(c.city, ''))) = gl.norm_city
                 ) AS active_companies_in_city,
                 (
                   SELECT COUNT(*) FROM companies c
                   WHERE c.status = 'active'
                     AND UPPER(TRIM(COALESCE(c.state, ''))) = gl.norm_state
                 ) AS active_companies_in_state
          FROM grouped_leads gl
          ORDER BY active_companies_in_city ASC, gl.leads_demand_count DESC
          LIMIT {int(limit)}
        ) t;
        """
        gaps = self.run_sql_json(sql)
        zero_supply = [g for g in gaps if int(g.get("active_companies_in_city") or 0) == 0]
        return {
            "evaluated_locations_count": len(gaps),
            "zero_city_supply_locations_count": len(zero_supply),
            "locations": gaps,
        }

    def catalog_overview(self) -> Dict[str, Any]:
        sql = """
        SELECT json_build_object(
          'brands_total', (SELECT COUNT(*) FROM brands),
          'brands_active', (SELECT COUNT(*) FROM brands WHERE status = 'active'),
          'products_total', (SELECT COUNT(*) FROM products),
          'products_active', (SELECT COUNT(*) FROM products WHERE status = 'active'),
          'products_missing_brand', (SELECT COUNT(*) FROM products WHERE brand_id IS NULL),
          'products_missing_price', (SELECT COUNT(*) FROM products WHERE COALESCE(price, 0) <= 0),
          'company_products_links', (SELECT COUNT(*) FROM company_products),
          'top_brands', COALESCE((
            SELECT json_agg(row_to_json(b)) FROM (
              SELECT br.id, br.name, br.slug, br.status,
                     (SELECT COUNT(*) FROM products p WHERE p.brand_id = br.id) AS products_count
              FROM brands br
              ORDER BY products_count DESC, br.id ASC
              LIMIT 15
            ) b
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def catalog_sync_review_brands(self, reason: str, dry_run: bool = True) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        brand_patterns = "|".join(CANONICAL_SOLAR_BRANDS)
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT c.id AS company_id, c.name AS company_name,
                 r.id AS review_id, LEFT(COALESCE(r.comment, ''), 160) AS review_excerpt
          FROM reviews r
          JOIN companies c ON c.id = r.company_id
          WHERE r.status = 1
            AND COALESCE(r.comment, '') ~* '({brand_patterns})'
          ORDER BY r.id DESC
          LIMIT 50
        ) t;
        """
        matches = self.run_sql_json(sql)
        detected_by_company: Dict[int, Dict[str, Any]] = {}
        for row in matches:
            cid = int(row["company_id"])
            excerpt = str(row.get("review_excerpt") or "")
            found = [
                b for b in CANONICAL_SOLAR_BRANDS if b.lower() in excerpt.lower()
            ]
            if not found:
                continue
            entry = detected_by_company.setdefault(
                cid,
                {"company_id": cid, "company_name": row["company_name"], "detected_brands": set()},
            )
            entry["detected_brands"].update(found)

        summary_list = [
            {
                "company_id": item["company_id"],
                "company_name": item["company_name"],
                "detected_brands": sorted(list(item["detected_brands"])),
            }
            for item in detected_by_company.values()
        ]
        return {
            "action": "catalog.sync-review-brands",
            "companies_with_brand_mentions_count": len(summary_list),
            "companies": summary_list,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }

    def ads_inventory(self) -> Dict[str, Any]:
        sql = """
        SELECT json_build_object(
          'banners_summary', (
            SELECT row_to_json(bs) FROM (
              SELECT COUNT(*) AS total,
                     COUNT(*) FILTER (WHERE active = TRUE) AS active,
                     COUNT(*) FILTER (WHERE moderation_status = 'pending') AS pending_moderation,
                     COUNT(*) FILTER (WHERE active = TRUE AND end_date IS NOT NULL AND end_date < NOW()) AS expired_still_active,
                     COUNT(*) FILTER (WHERE active = TRUE AND (link IS NULL OR TRIM(link) = '')) AS active_missing_link
              FROM banners
            ) bs
          ),
          'campaigns_count', (SELECT COUNT(*) FROM campaigns),
          'banners', COALESCE((
            SELECT json_agg(row_to_json(b)) FROM (
              SELECT b.id, b.title, b.banner_type, b.position, b.slot_key,
                     b.active, b.moderation_status, b.company_id, c.name AS company_name,
                     b.start_date, b.end_date
              FROM banners b
              LEFT JOIN companies c ON c.id = b.company_id
              ORDER BY b.active DESC, b.id DESC
              LIMIT 25
            ) b
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def ads_moderate_banner(
        self,
        banner_id: int,
        action: str,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        if action not in ("approve", "reject", "pause"):
            raise AvaliaValidationError("Ação inválida: use 'approve', 'reject' ou 'pause'.")
        cleaned_reason = validate_reason(reason)

        sql = f"""
        SELECT COALESCE((
          SELECT row_to_json(b) FROM (
            SELECT id, title, active, moderation_status, company_id
            FROM banners WHERE id = {int(banner_id)}
          ) b
        ), '{{}}'::json)::text;
        """
        banner = self.run_sql_json(sql)
        if not banner or not banner.get("id"):
            raise AvaliaValidationError(f"Banner ID {banner_id} não encontrado.")

        new_active = True if action == "approve" else False
        new_mod = "approved" if action == "approve" else ("rejected" if action == "reject" else banner.get("moderation_status"))
        preview = {
            "action": f"ads.moderate-banner.{action}",
            "banner_id": banner["id"],
            "title": banner.get("title"),
            "before": {"active": banner.get("active"), "moderation_status": banner.get("moderation_status")},
            "after": {"active": new_active, "moderation_status": new_mod},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        mutate_sql = f"""
        BEGIN;
        UPDATE banners
        SET active = {sql_literal(new_active)},
            moderation_status = {sql_literal(new_mod)},
            rejected_reason = {sql_literal(cleaned_reason if action == 'reject' else None)},
            updated_at = NOW()
        WHERE id = {int(banner_id)};
        COMMIT;
        SELECT json_build_object('updated_banner_id', {int(banner_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def badge_list(self) -> Dict[str, Any]:
        sql = """
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT b.id, b.name, b.public_slug, b.category_label, b.year, b.edition, b.active,
                 (SELECT COUNT(*) FROM company_badges cb WHERE cb.badge_id = b.id) AS awarded_companies_count
          FROM badges b
          ORDER BY b.id ASC
        ) t;
        """
        badges = self.run_sql_json(sql)
        return {"count": len(badges), "badges": badges}

    def badge_grant(
        self,
        company_id: int,
        badge_id: int,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = f"""
        SELECT json_build_object(
          'company', (SELECT row_to_json(c) FROM (SELECT id, name FROM companies WHERE id = {int(company_id)}) c),
          'badge', (SELECT row_to_json(b) FROM (SELECT id, name, public_slug FROM badges WHERE id = {int(badge_id)}) b),
          'already_granted', EXISTS(SELECT 1 FROM company_badges WHERE company_id = {int(company_id)} AND badge_id = {int(badge_id)})
        )::text;
        """
        info = self.run_sql_json(sql)
        comp = info.get("company")
        badge = info.get("badge")
        if not comp:
            raise AvaliaValidationError(f"Empresa ID {company_id} não encontrada.")
        if not badge:
            raise AvaliaValidationError(f"Badge ID {badge_id} não encontrado.")

        already = bool(info.get("already_granted"))
        preview = {
            "action": "badge.grant",
            "company_id": comp["id"],
            "company_name": comp["name"],
            "badge_id": badge["id"],
            "badge_name": badge["name"],
            "before": {"already_granted": already},
            "after": {"granted": True},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or already:
            return preview

        mutate_sql = f"""
        BEGIN;
        INSERT INTO company_badges (company_id, badge_id, created_at, updated_at)
        VALUES ({int(company_id)}, {int(badge_id)}, NOW(), NOW());
        COMMIT;
        SELECT json_build_object('granted', TRUE)::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def financing_audit_rates(self) -> Dict[str, Any]:
        sql = """
        SELECT json_build_object(
          'institutions_count', (SELECT COUNT(*) FROM financial_institutions),
          'institutions_active', (SELECT COUNT(*) FROM financial_institutions WHERE active = TRUE),
          'options_count', (SELECT COUNT(*) FROM financing_options),
          'options_active', (SELECT COUNT(*) FROM financing_options WHERE active = TRUE),
          'avg_interest_rate_pf', (SELECT ROUND(AVG(interest_rate_percent)::numeric, 2)::float FROM financing_options WHERE active = TRUE AND target_audience = 'PF'),
          'avg_interest_rate_pj', (SELECT ROUND(AVG(interest_rate_percent)::numeric, 2)::float FROM financing_options WHERE active = TRUE AND target_audience = 'PJ'),
          'options', COALESCE((
            SELECT json_agg(row_to_json(o)) FROM (
              SELECT id, institution_name, credit_line, target_audience,
                     interest_rate_percent::float AS interest_rate_percent,
                     max_term_months, grace_period_months, active
              FROM financing_options
              ORDER BY active DESC, interest_rate_percent ASC NULLS LAST
              LIMIT 25
            ) o
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def financing_simulate(
        self,
        monthly_consumption_kwh: float,
        tariff_brl_per_kwh: float = 0.95,
        peak_sun_hours: float = 4.8,
        performance_ratio: float = 0.80,
        system_cost_brl_per_kwp: float = 4200.0,
        monthly_interest_rate_pct: float = 1.49,
    ) -> Dict[str, Any]:
        if monthly_consumption_kwh <= 0 or peak_sun_hours <= 0 or tariff_brl_per_kwh <= 0:
            raise AvaliaValidationError("Consumo (kWh), horas de sol e tarifa devem ser maiores que zero.")
        if not (0 < performance_ratio <= 1.0):
            raise AvaliaValidationError("performance_ratio deve estar entre 0 e 1.")

        system_kwp = round(monthly_consumption_kwh / (peak_sun_hours * 30.0 * performance_ratio), 3)
        estimated_generation_kwh = round(system_kwp * peak_sun_hours * 30.0 * performance_ratio, 2)
        monthly_savings_brl = round(monthly_consumption_kwh * tariff_brl_per_kwh, 2)
        estimated_cost_brl = round(system_kwp * system_cost_brl_per_kwp, 2)
        payback_months = round(estimated_cost_brl / monthly_savings_brl, 1) if monthly_savings_brl > 0 else 0.0

        r = monthly_interest_rate_pct / 100.0
        installments: Dict[str, Any] = {}
        for months in (36, 48, 60, 72):
            if r > 0:
                pmt = estimated_cost_brl * (r * ((1 + r) ** months)) / (((1 + r) ** months) - 1)
            else:
                pmt = estimated_cost_brl / months
            pmt_rounded = round(pmt, 2)
            installments[f"{months}m"] = {
                "installment_brl": pmt_rounded,
                "cash_flow_positive_day_1": pmt_rounded <= monthly_savings_brl,
                "monthly_net_delta_brl": round(monthly_savings_brl - pmt_rounded, 2),
            }

        return {
            "inputs": {
                "monthly_consumption_kwh": monthly_consumption_kwh,
                "tariff_brl_per_kwh": tariff_brl_per_kwh,
                "peak_sun_hours": peak_sun_hours,
                "performance_ratio": performance_ratio,
                "system_cost_brl_per_kwp": system_cost_brl_per_kwp,
                "monthly_interest_rate_pct": monthly_interest_rate_pct,
            },
            "engineering_estimate": {
                "system_kwp": system_kwp,
                "estimated_generation_kwh": estimated_generation_kwh,
                "estimated_panels_550w": max(1, round((system_kwp * 1000) / 550)),
            },
            "financial_estimate": {
                "estimated_cost_brl": estimated_cost_brl,
                "monthly_savings_brl": monthly_savings_brl,
                "annual_savings_brl": round(monthly_savings_brl * 12, 2),
                "simple_payback_months": payback_months,
                "simple_payback_years": round(payback_months / 12.0, 1),
                "financing_simulations": installments,
            },
        }

    def ai_inbox_summary(self, days: int = 30) -> Dict[str, Any]:
        sql = f"""
        SELECT json_build_object(
          'window_days', {int(days)},
          'sessions_total', (SELECT COUNT(*) FROM chat_sessions),
          'sessions_in_window', (SELECT COUNT(*) FROM chat_sessions WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
          'human_takeover_requested', (SELECT COUNT(*) FROM chat_sessions WHERE human_requested_at IS NOT NULL),
          'chat_leads_total', (SELECT COUNT(*) FROM chat_leads),
          'chat_insights_total', (SELECT COUNT(*) FROM chat_insights),
          'recent_chat_leads', COALESCE((
            SELECT json_agg(row_to_json(cl)) FROM (
              SELECT id, name, city, state, vertical, intent, lead_temperature, sales_status, created_at
              FROM chat_leads
              ORDER BY created_at DESC
              LIMIT 10
            ) cl
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)



    # -------------------------------------------------------------------------
    # 12. WAVE 4 COMMANDS (#47 to #56) — AUTOPILOT HYGIENE & DATA SANITIZATION
    # -------------------------------------------------------------------------
    def curation_normalize_locations(
        self,
        reason: str,
        fix_accents: bool = True,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        valid_ufs_sql = ", ".join(sql_literal(uf) for uf in VALID_IBGE_UFS)
        accent_keys_sql = ", ".join(sql_literal(k) for k in CITY_ACCENT_FIXES.keys())

        sql = f"""
        SELECT json_build_object(
          'invalid_uf_companies', COALESCE((
            SELECT json_agg(row_to_json(c)) FROM (
              SELECT id, name, city, state
              FROM companies
              WHERE status = 'active'
                AND (state IS NULL OR TRIM(state) = '' OR UPPER(TRIM(state)) NOT IN ({valid_ufs_sql}))
              ORDER BY id ASC
            ) c
          ), '[]'::json),
          'unaccented_leads_count', (
            SELECT COUNT(*) FROM leads WHERE LOWER(TRIM(COALESCE(city, ''))) IN ({accent_keys_sql})
          ),
          'unaccented_companies_count', (
            SELECT COUNT(*) FROM companies WHERE LOWER(TRIM(COALESCE(city, ''))) IN ({accent_keys_sql})
          )
        )::text;
        """
        audit = self.run_sql_json(sql)
        invalid_ufs = audit.get("invalid_uf_companies", [])
        leads_to_fix = int(audit.get("unaccented_leads_count") or 0)
        comps_to_fix = int(audit.get("unaccented_companies_count") or 0)

        preview = {
            "action": "curation.normalize-locations",
            "fix_accents": fix_accents,
            "unaccented_leads_to_fix": leads_to_fix,
            "unaccented_companies_to_fix": comps_to_fix,
            "invalid_uf_active_companies_count": len(invalid_ufs),
            "invalid_uf_companies_sample": invalid_ufs[:15],
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not fix_accents or (leads_to_fix == 0 and comps_to_fix == 0):
            return preview

        stmts: List[str] = ["BEGIN;"]
        for raw_city, canonical_city in CITY_ACCENT_FIXES.items():
            stmts.append(
                f"UPDATE leads SET city = {sql_literal(canonical_city)}, updated_at = NOW() WHERE LOWER(TRIM(COALESCE(city, ''))) = {sql_literal(raw_city)};"
            )
            stmts.append(
                f"UPDATE companies SET city = {sql_literal(canonical_city)}, updated_at = NOW() WHERE LOWER(TRIM(COALESCE(city, ''))) = {sql_literal(raw_city)};"
            )
        stmts.append("COMMIT;")
        stmts.append("SELECT json_build_object('normalized', TRUE)::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def catalog_seed_solar_brands(
        self,
        reason: str,
        remove_placeholders: bool = True,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = """
        SELECT COALESCE(json_agg(row_to_json(b)), '[]'::json)::text FROM (
          SELECT id, name, slug, status FROM brands ORDER BY id ASC
        ) b;
        """
        existing = self.run_sql_json(sql)
        existing_names = {str(b.get("name") or "").strip().lower() for b in existing}
        placeholders = [
            b for b in existing if "placeholder" in str(b.get("name") or "").lower()
        ]
        missing_brands = [
            name for name in CANONICAL_SOLAR_BRANDS if name.lower() not in existing_names
        ]

        preview = {
            "action": "catalog.seed-solar-brands",
            "existing_brands_count": len(existing),
            "placeholder_brands_found": placeholders,
            "remove_placeholders": remove_placeholders,
            "missing_canonical_brands_to_seed": missing_brands,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or (not missing_brands and not (remove_placeholders and placeholders)):
            return preview

        stmts: List[str] = ["BEGIN;"]
        if remove_placeholders and placeholders:
            ph_ids = ", ".join(str(int(b["id"])) for b in placeholders)
            stmts.append(f"DELETE FROM brands WHERE id IN ({ph_ids}) AND NOT EXISTS (SELECT 1 FROM products p WHERE p.brand_id = brands.id);")
        for bname in missing_brands:
            bslug = bname.lower().replace(" ", "-")
            stmts.append(
                f"INSERT INTO brands (name, slug, status, created_at, updated_at) "
                f"SELECT {sql_literal(bname)}, {sql_literal(bslug)}, 'active', NOW(), NOW() "
                f"WHERE NOT EXISTS (SELECT 1 FROM brands WHERE LOWER(name) = {sql_literal(bname.lower())} OR slug = {sql_literal(bslug)});"
            )
        stmts.append("COMMIT;")
        stmts.append("SELECT json_build_object('seeded_brands', TRUE)::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def ads_auto_clean_expired(self, reason: str, dry_run: bool = True) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = """
        SELECT json_build_object(
          'expired_active_banners', COALESCE((
            SELECT json_agg(row_to_json(b)) FROM (
              SELECT id, title, position, company_id, start_date, end_date
              FROM banners
              WHERE active = TRUE AND end_date IS NOT NULL AND end_date < NOW()
              ORDER BY id ASC
            ) b
          ), '[]'::json),
          'active_missing_link_banners', COALESCE((
            SELECT json_agg(row_to_json(m)) FROM (
              SELECT id, title, position, company_id
              FROM banners
              WHERE active = TRUE AND (link IS NULL OR TRIM(link) = '')
              ORDER BY id ASC
            ) m
          ), '[]'::json)
        )::text;
        """
        info = self.run_sql_json(sql)
        expired = info.get("expired_active_banners", [])
        expired_ids = [int(b["id"]) for b in expired]

        preview = {
            "action": "ads.auto-clean-expired",
            "expired_active_count": len(expired_ids),
            "expired_active_banners": expired,
            "active_missing_link_banners": info.get("active_missing_link_banners", []),
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not expired_ids:
            return preview

        id_list = ", ".join(str(i) for i in expired_ids)
        mutate_sql = f"""
        BEGIN;
        UPDATE banners
        SET active = FALSE,
            updated_at = NOW()
        WHERE id IN ({id_list});
        COMMIT;
        SELECT json_build_object('deactivated_expired_banners', {len(expired_ids)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def financing_sanitize_options(self, reason: str, dry_run: bool = True) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = """
        SELECT COALESCE(json_agg(row_to_json(o)), '[]'::json)::text FROM (
          SELECT id, institution_name, credit_line, target_audience,
                 interest_rate_percent::float AS interest_rate_percent, active
          FROM financing_options
          WHERE active = TRUE
            AND (
              institution_name IS NULL
              OR TRIM(institution_name) = ''
              OR COALESCE(interest_rate_percent, 0) < 0.20
              OR (UPPER(TRIM(institution_name)) = 'BB' AND LOWER(TRIM(credit_line)) = 'bradesco')
            )
          ORDER BY id ASC
        ) o;
        """
        anomalous = self.run_sql_json(sql)
        bad_ids = [int(o["id"]) for o in anomalous]
        preview = {
            "action": "financing.sanitize-options",
            "anomalous_active_options_count": len(bad_ids),
            "anomalous_options": anomalous,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not bad_ids:
            return preview

        id_list = ", ".join(str(i) for i in bad_ids)
        mutate_sql = f"""
        BEGIN;
        UPDATE financing_options
        SET active = FALSE,
            updated_at = NOW()
        WHERE id IN ({id_list});
        COMMIT;
        SELECT json_build_object('deactivated_options', {len(bad_ids)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def company_members_list(self, company_id: Optional[int] = None) -> Dict[str, Any]:
        comp_where = f"WHERE cm.company_id = {int(company_id)}" if company_id else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT cm.id, cm.company_id, c.name AS company_name,
                 cm.user_id, u.email AS user_email, u.name AS user_name,
                 cm.role, cm.status, cm.created_at
          FROM company_members cm
          LEFT JOIN companies c ON c.id = cm.company_id
          LEFT JOIN users u ON u.id = cm.user_id
          {comp_where}
          ORDER BY cm.created_at DESC
          LIMIT 50
        ) t;
        """
        members = self.run_sql_json(sql)
        return {"company_filter": company_id, "count": len(members), "members": members}

    def company_grant_member(
        self,
        company_id: int,
        user_email: str,
        reason: str,
        role: str = "owner",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        clean_email = (user_email or "").strip().lower()
        if "@" not in clean_email:
            raise AvaliaValidationError("Forneça um e-mail de usuário válido (--email).")

        sql = f"""
        SELECT json_build_object(
          'company', (SELECT row_to_json(c) FROM (SELECT id, name FROM companies WHERE id = {int(company_id)}) c),
          'user', (SELECT row_to_json(u) FROM (SELECT id, email, name, company_id FROM users WHERE LOWER(TRIM(email)) = {sql_literal(clean_email)} LIMIT 1) u),
          'existing_member', (
            SELECT row_to_json(cm) FROM (
              SELECT cm.id, cm.role, cm.status
              FROM company_members cm
              JOIN users u ON u.id = cm.user_id
              WHERE cm.company_id = {int(company_id)} AND LOWER(TRIM(u.email)) = {sql_literal(clean_email)}
              LIMIT 1
            ) cm
          )
        )::text;
        """
        info = self.run_sql_json(sql)
        comp = info.get("company")
        usr = info.get("user")
        existing = info.get("existing_member")
        if not comp:
            raise AvaliaValidationError(f"Empresa ID {company_id} não encontrada.")
        if not usr:
            raise AvaliaValidationError(f"Usuário com e-mail '{clean_email}' não encontrado na tabela users.")

        preview = {
            "action": "company.grant-member",
            "company_id": comp["id"],
            "company_name": comp["name"],
            "user_id": usr["id"],
            "user_email": usr["email"],
            "role": role,
            "before": {"existing_member": existing},
            "after": {"role": role, "status": "active"},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        uid = int(usr["id"])
        mutate_sql = f"""
        BEGIN;
        INSERT INTO company_members (company_id, user_id, role, status, created_at, updated_at)
        SELECT {int(company_id)}, {uid}, {sql_literal(role)}, 'active', NOW(), NOW()
        WHERE NOT EXISTS (
          SELECT 1 FROM company_members WHERE company_id = {int(company_id)} AND user_id = {uid}
        );

        UPDATE company_members
        SET status = 'active', role = {sql_literal(role)}, updated_at = NOW()
        WHERE company_id = {int(company_id)} AND user_id = {uid};

        UPDATE company_access_requests
        SET status = 'approved',
            admin_note = {sql_literal(cleaned_reason)},
            reviewed_at = NOW(),
            updated_at = NOW()
        WHERE company_id = {int(company_id)} AND user_id = {uid} AND status = 'pending';
        COMMIT;
        SELECT json_build_object('granted_member_user_id', {uid}, 'company_id', {int(company_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def reputation_trust_leaderboard(
        self,
        state: Optional[str] = None,
        limit: int = 20,
    ) -> Dict[str, Any]:
        state_filter = f"AND c.state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT json_build_object(
          'zero_trust_score_active_count', (
            SELECT COUNT(*) FROM companies c
            WHERE c.status = 'active' AND COALESCE(c.trust_score, 0) <= 0 {state_filter}
          ),
          'leaderboard', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT c.id, c.name, c.city, c.state, c.verified,
                     COALESCE(p.name, 'Free / Sem Plano') AS plan_name,
                     COALESCE(c.trust_score, 0)::float AS trust_score,
                     COALESCE(c.rating_avg, 0)::float AS rating_avg,
                     COALESCE(c.reviews_count, 0) AS reviews_count
              FROM companies c
              LEFT JOIN plans p ON p.id = c.plan_id
              WHERE c.status = 'active' {state_filter}
              ORDER BY COALESCE(c.trust_score, 0) DESC, c.verified DESC, COALESCE(c.rating_avg, 0) DESC, COALESCE(c.reviews_count, 0) DESC
              LIMIT {int(limit)}
            ) t
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def reputation_recalculate_trust(
        self,
        reason: str,
        company_id: Optional[int] = None,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        comp_filter = f"AND c.id = {int(company_id)}" if company_id else ""
        formula_expr = """
        (
          (CASE WHEN COALESCE(c.verified, FALSE) THEN 35 ELSE 0 END) +
          (CASE WHEN COALESCE(c.reviews_count, 0) >= 1 THEN 20 ELSE 0 END) +
          (CASE WHEN COALESCE(c.reviews_count, 0) >= 5 THEN 15 ELSE 0 END) +
          (CASE WHEN COALESCE(c.rating_avg, 0) >= 4.0 THEN 15 ELSE 0 END) +
          (CASE WHEN (c.phone IS NOT NULL OR c.whatsapp IS NOT NULL) AND c.description IS NOT NULL AND c.city IS NOT NULL THEN 15 ELSE 0 END)
        )
        """
        sql = f"""
        SELECT json_build_object(
          'drifted_count', (
            SELECT COUNT(*) FROM companies c
            WHERE c.status = 'active'
              AND COALESCE(ROUND(c.trust_score::numeric, 0), -1) <> {formula_expr}
              {comp_filter}
          ),
          'sample_updates', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT c.id, c.name, c.verified, COALESCE(c.reviews_count, 0) AS reviews_count,
                     COALESCE(c.trust_score, 0)::float AS current_trust_score,
                     {formula_expr} AS calculated_trust_score
              FROM companies c
              WHERE c.status = 'active'
                AND COALESCE(ROUND(c.trust_score::numeric, 0), -1) <> {formula_expr}
                {comp_filter}
              ORDER BY {formula_expr} DESC, c.id ASC
              LIMIT 15
            ) t
          ), '[]'::json)
        )::text;
        """
        info = self.run_sql_json(sql)
        drifted = int(info.get("drifted_count") or 0)
        preview = {
            "action": "reputation.recalculate-trust",
            "company_filter": company_id,
            "companies_to_update_count": drifted,
            "sample_updates": info.get("sample_updates", []),
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or drifted == 0:
            return preview

        mutate_sql = f"""
        BEGIN;
        UPDATE companies c
        SET trust_score = {formula_expr},
            updated_at = NOW()
        WHERE c.status = 'active'
          AND COALESCE(ROUND(c.trust_score::numeric, 0), -1) <> {formula_expr}
          {comp_filter};
        COMMIT;
        SELECT json_build_object('recalculated_trust_count', {drifted})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def system_audit_trail(self, limit: int = 20) -> Dict[str, Any]:
        sql = f"""
        SELECT json_build_object(
          'admin_users', COALESCE((
            SELECT json_agg(row_to_json(au)) FROM (
              SELECT id, email, name, billing_role, created_at
              FROM admin_users ORDER BY id ASC
            ) au
          ), '[]'::json),
          'recent_reviewed_claims', COALESCE((
            SELECT json_agg(row_to_json(rc)) FROM (
              SELECT id, company_id, user_id, status, admin_note, reviewed_at
              FROM company_access_requests
              WHERE reviewed_at IS NOT NULL
              ORDER BY reviewed_at DESC
              LIMIT {int(limit)}
            ) rc
          ), '[]'::json),
          'recent_resolved_changes', COALESCE((
            SELECT json_agg(row_to_json(pc)) FROM (
              SELECT id, company_id, change_type, status, rejection_reason, updated_at
              FROM pending_changes
              WHERE status <> 'pending'
              ORDER BY updated_at DESC
              LIMIT {int(limit)}
            ) pc
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def founder_autopilot_hygiene(self, reason: str, dry_run: bool = True) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        counters_res = self.system_sync_all_counters(reason=cleaned_reason, dry_run=dry_run)
        stale_res = self.curation_clean_stale_changes(reason=cleaned_reason, dry_run=dry_run)
        ads_res = self.ads_auto_clean_expired(reason=cleaned_reason, dry_run=dry_run)
        loc_res = self.curation_normalize_locations(reason=cleaned_reason, fix_accents=True, dry_run=dry_run)

        return {
            "action": "founder.autopilot-hygiene",
            "applied": not dry_run,
            "reason": cleaned_reason,
            "steps": {
                "1_sync_all_counters": {
                    "total_drifted_records": counters_res.get("total_drifted_records", 0),
                    "drifted_counts": counters_res.get("drifted_counts", {}),
                },
                "2_clean_stale_changes": {
                    "stale_duplicates_count": stale_res.get("stale_duplicates_count", 0),
                    "stale_change_ids": stale_res.get("stale_change_ids", []),
                },
                "3_auto_clean_expired_ads": {
                    "expired_active_count": ads_res.get("expired_active_count", 0),
                },
                "4_normalize_locations": {
                    "unaccented_leads_to_fix": loc_res.get("unaccented_leads_to_fix", 0),
                    "unaccented_companies_to_fix": loc_res.get("unaccented_companies_to_fix", 0),
                    "invalid_uf_active_companies_count": loc_res.get("invalid_uf_active_companies_count", 0),
                },
            },
        }


    # -------------------------------------------------------------------------
    # 13. WAVE 5 COMMANDS (#57 to #66) — GEO, WHATSAPP, ROUTING, SEO PAGES & READINESS
    # -------------------------------------------------------------------------
    def company_autofill_coords(
        self,
        reason: str,
        state: Optional[str] = None,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Resolve missing coordinates ONLY via official IBGE municipal seats (NEVER company averages or state centroids)."""
        from cli_anything.avalia.utils.geo_engine import (
            lookup_ibge_municipality,
            save_rollback_manifest,
        )

        cleaned_reason = validate_reason(reason)
        state_filter = f"AND UPPER(TRIM(c.state)) = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT c.id, c.name, c.city, c.state, c.updated_at
          FROM companies c
          WHERE c.status = 'active'
            AND (c.latitude IS NULL OR c.longitude IS NULL)
            {state_filter}
          ORDER BY c.verified DESC, COALESCE(c.plan_id, 0) DESC, c.id ASC
        ) t;
        """
        rows = self.run_sql_json(sql)
        resolvable: List[Dict[str, Any]] = []
        unresolved: List[Dict[str, Any]] = []
        for r in rows:
            ibge = lookup_ibge_municipality(r.get("city"), r.get("state"))
            if ibge:
                resolvable.append({
                    "id": int(r["id"]),
                    "name": r["name"],
                    "city": r.get("city"),
                    "state": r.get("state"),
                    "latitude": ibge["latitude"],
                    "longitude": ibge["longitude"],
                    "precision": ibge["precision"],
                    "source": ibge["source"],
                    "method": ibge["method"],
                    "confidence": ibge["confidence"],
                    "ibge_code": ibge["ibge_code"],
                    "updated_at": r.get("updated_at"),
                })
            else:
                unresolved.append({
                    "id": int(r["id"]),
                    "name": r["name"],
                    "city": r.get("city"),
                    "state": r.get("state"),
                    "reason": "no_official_ibge_municipality_match_state_centroid_blocked",
                })

        preview = {
            "action": "company.autofill-coords",
            "policy": "OFFICIAL_IBGE_MUNICIPALITY_ONLY_NO_COMPANY_AVG_NO_STATE_CENTROID",
            "state_filter": state,
            "missing_coords_evaluated": len(rows),
            "resolvable_companies_count": len(resolvable),
            "unresolved_companies_count": len(unresolved),
            "sample_resolutions": resolvable[:15],
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not resolvable:
            return preview

        manifest_path = save_rollback_manifest(
            "company.autofill-coords",
            [{"id": item["id"], "before": {"latitude": None, "longitude": None, "updated_at": item["updated_at"]}, "after": item} for item in resolvable],
        )
        stmts = ["BEGIN;"]
        for item in resolvable:
            ua = str(item.get("updated_at") or "")
            guard = f"AND updated_at = {sql_literal(ua)}::timestamp" if ua else ""
            stmts.append(
                f"UPDATE companies SET latitude = {item['latitude']}, longitude = {item['longitude']}, "
                f"geocoding_status = 'city_fallback', geocoded_at = NOW(), updated_at = NOW() "
                f"WHERE id = {item['id']} {guard};"
            )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('geocoded_count', {len(resolvable)})::text;")
        self.run_sql_json("\n".join(stmts))
        preview["rollback_manifest"] = manifest_path
        return preview

    def curation_resolve_invalid_ufs(
        self,
        reason: str,
        quarantine_foreign: bool = False,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Classify invalid/missing UFs WITHOUT auto-deactivating international or incomplete companies."""
        from cli_anything.avalia.utils.geo_engine import LEGACY_FOREIGN_STATE_TO_ISO

        cleaned_reason = validate_reason(reason)
        valid_ufs_sql = ", ".join(sql_literal(uf) for uf in VALID_IBGE_UFS)
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(c)), '[]'::json)::text FROM (
          SELECT id, name, city, state, status, website, latitude::float AS latitude, longitude::float AS longitude
          FROM companies
          WHERE status = 'active'
            AND (state IS NULL OR TRIM(state) = '' OR UPPER(TRIM(state)) NOT IN ({valid_ufs_sql}))
          ORDER BY id ASC
        ) c;
        """
        invalid_list = self.run_sql_json(sql)
        foreign_records = []
        empty_uf_records = []
        for c in invalid_list:
            st = str(c.get("state") or "").strip().upper()
            if st:
                iso = LEGACY_FOREIGN_STATE_TO_ISO.get(st)
                foreign_records.append({
                    **c,
                    "suggested_iso_country": iso[0] if iso else "INTL",
                    "suggested_country_name": iso[1] if iso else "Unknown",
                    "recommended_action": "preserve_active_map_country_code",
                })
            else:
                empty_uf_records.append({**c, "recommended_action": "research_and_enrich_uf"})

        return {
            "action": "curation.resolve-invalid-ufs",
            "policy": "ZERO_AUTO_DEACTIVATION_PRESERVE_INTERNATIONAL_AND_MISSING_UF",
            "total_invalid_active": len(invalid_list),
            "foreign_code_active_count": len(foreign_records),
            "empty_uf_active_count": len(empty_uf_records),
            "quarantine_foreign": False,
            "auto_deactivated_count": 0,
            "foreign_companies": foreign_records,
            "empty_uf_companies": empty_uf_records[:20],
            "reason": cleaned_reason,
            "applied": False,
            "note": "Desativação automática removida (Wave 1). Use `avalia geo international-audit` e `avalia geo research <id>`.",
        }

    def curation_normalize_whatsapp_links(
        self,
        reason: str,
        state: Optional[str] = None,
        limit: int = 200,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        state_filter = f"AND state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT id, name, city, state, whatsapp, phone, whatsapp_url, cta_whatsapp_enabled,
                 REGEXP_REPLACE(COALESCE(NULLIF(TRIM(whatsapp), ''), NULLIF(TRIM(phone), ''), ''), '\\D', '', 'g') AS digits
          FROM companies
          WHERE status = 'active'
            AND (whatsapp_url IS NULL OR TRIM(whatsapp_url) = '')
            AND LENGTH(REGEXP_REPLACE(COALESCE(NULLIF(TRIM(whatsapp), ''), NULLIF(TRIM(phone), ''), ''), '\\D', '', 'g')) BETWEEN 10 AND 13
            {state_filter}
          ORDER BY verified DESC, id ASC
          LIMIT {int(limit)}
        ) t;
        """
        candidates = self.run_sql_json(sql)
        updates: List[Dict[str, Any]] = []
        for c in candidates:
            digits = str(c.get("digits") or "")
            if not digits:
                continue
            e164_digits = digits if digits.startswith("55") and len(digits) >= 12 else f"55{digits}"
            wa_url = f"https://wa.me/{e164_digits}"
            updates.append({
                "id": int(c["id"]),
                "name": c["name"],
                "digits": e164_digits,
                "generated_whatsapp_url": wa_url,
            })

        preview = {
            "action": "curation.normalize-whatsapp-links",
            "state_filter": state,
            "companies_to_update_count": len(updates),
            "sample_updates": updates[:15],
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not updates:
            return preview

        stmts = ["BEGIN;"]
        for u in updates:
            stmts.append(
                f"UPDATE companies SET whatsapp_url = {sql_literal(u['generated_whatsapp_url'])}, "
                f"cta_whatsapp_url = COALESCE(NULLIF(TRIM(cta_whatsapp_url), ''), {sql_literal(u['generated_whatsapp_url'])}), "
                f"updated_at = NOW() WHERE id = {u['id']};"
            )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('updated_whatsapp_links', {len(updates)})::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def leads_auto_route(
        self,
        reason: str,
        state: Optional[str] = None,
        limit: int = 50,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        state_filter = f"AND UPPER(TRIM(l.state)) = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT l.id AS lead_id, l.name AS lead_name, l.city AS lead_city, l.state AS lead_state,
                 best_comp.id AS matched_company_id,
                 best_comp.name AS matched_company_name,
                 best_comp.city AS matched_company_city,
                 best_comp.verified AS matched_company_verified,
                 best_comp.match_scope
          FROM leads l
          CROSS JOIN LATERAL (
            SELECT c.id, c.name, c.city, c.verified,
                   CASE WHEN TRANSLATE(LOWER(TRIM(COALESCE(c.city, ''))), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') =
                             TRANSLATE(LOWER(TRIM(COALESCE(l.city, ''))), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') THEN 'exact_city'
                        ELSE 'state_fallback' END AS match_scope
            FROM companies c
            LEFT JOIN plans p ON p.id = c.plan_id
            WHERE c.status = 'active'
              AND UPPER(TRIM(COALESCE(c.state, ''))) = UPPER(TRIM(COALESCE(l.state, '')))
            ORDER BY
              (CASE WHEN TRANSLATE(LOWER(TRIM(COALESCE(c.city, ''))), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') =
                         TRANSLATE(LOWER(TRIM(COALESCE(l.city, ''))), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') THEN 0 ELSE 1 END) ASC,
              COALESCE(p.price, 0) DESC,
              c.verified DESC,
              COALESCE(c.trust_score, 0) DESC,
              COALESCE(c.reviews_count, 0) DESC,
              c.id ASC
            LIMIT 1
          ) best_comp
          WHERE l.company_id IS NULL
            AND l.state IS NOT NULL AND TRIM(l.state) <> ''
            {state_filter}
          ORDER BY l.id DESC
          LIMIT {int(limit)}
        ) t;
        """
        pairings = self.run_sql_json(sql)
        preview = {
            "action": "leads.auto-route",
            "state_filter": state,
            "routable_leads_count": len(pairings),
            "pairings": pairings,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not pairings:
            return preview

        stmts = ["BEGIN;"]
        affected_companies = set()
        for pair in pairings:
            lid = int(pair["lead_id"])
            cid = int(pair["matched_company_id"])
            affected_companies.add(cid)
            stmts.append(f"UPDATE leads SET company_id = {cid}, updated_at = NOW() WHERE id = {lid};")
        for cid in affected_companies:
            stmts.append(
                f"UPDATE companies SET leads_count = (SELECT COUNT(*) FROM leads WHERE company_id = {cid}), updated_at = NOW() WHERE id = {cid};"
            )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('routed_leads_count', {len(pairings)})::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def seo_generate_landing_pages(
        self,
        reason: str,
        category_id: int = 70,
        limit: int = 30,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        valid_ufs_sql = ", ".join(sql_literal(uf) for uf in VALID_IBGE_UFS)
        sql = f"""
        WITH top_hubs AS (
          SELECT INITCAP(TRIM(city)) AS city_name,
                 UPPER(TRIM(state)) AS state_abbr,
                 COUNT(*) AS active_companies_count
          FROM companies
          WHERE status = 'active'
            AND city IS NOT NULL AND TRIM(city) <> ''
            AND state IS NOT NULL AND UPPER(TRIM(state)) IN ({valid_ufs_sql})
          GROUP BY 1, 2
          ORDER BY COUNT(*) DESC, 1 ASC
          LIMIT {int(limit)}
        )
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT th.city_name, th.state_abbr, th.active_companies_count,
                 LOWER(REGEXP_REPLACE(
                   TRANSLATE(CONCAT('energia-solar-em-', th.city_name, '-', th.state_abbr),
                             'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ ',
                             'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC-'),
                   '[^a-zA-Z0-9\\-]+', '-', 'g'
                 )) AS generated_slug
          FROM top_hubs th
          WHERE NOT EXISTS (
            SELECT 1 FROM seo_landing_pages slp
            WHERE UPPER(TRIM(slp.state_abbr)) = th.state_abbr
              AND LOWER(TRIM(slp.city_name)) = LOWER(th.city_name)
          )
        ) t;
        """
        missing_pages = self.run_sql_json(sql)
        preview = {
            "action": "seo.generate-landing-pages",
            "category_id": category_id,
            "pages_to_generate_count": len(missing_pages),
            "sample_pages": missing_pages[:15],
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not missing_pages:
            return preview

        stmts = ["BEGIN;"]
        for page in missing_pages:
            slug = str(page["generated_slug"]).strip("-")
            city = str(page["city_name"])
            st = str(page["state_abbr"])
            cnt = int(page.get("active_companies_count") or 0)
            meta = json.dumps({
                "seo_title": f"Energia Solar em {city}, {st} - Melhores Empresas e Preços | Avalia Solar",
                "meta_description": f"Compare {cnt} empresas e instaladores de Energia Solar em {city}/{st}. Veja avaliações reais e solicite orçamento gratuito.",
                "active_companies_count": cnt,
            }, ensure_ascii=False)
            stmts.append(
                f"INSERT INTO seo_landing_pages (slug, category_id, city_name, state_abbr, metadata_cache, created_at, updated_at) "
                f"SELECT {sql_literal(slug)}, {int(category_id)}, {sql_literal(city)}, {sql_literal(st)}, {sql_literal(meta)}::jsonb, NOW(), NOW() "
                f"WHERE NOT EXISTS (SELECT 1 FROM seo_landing_pages WHERE slug = {sql_literal(slug)});"
            )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('generated_pages', {len(missing_pages)})::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def content_inventory(self) -> Dict[str, Any]:
        sql = """
        SELECT json_build_object(
          'articles_total', (SELECT COUNT(*) FROM articles),
          'articles_published', (SELECT COUNT(*) FROM articles WHERE status = 'published' OR published_at IS NOT NULL),
          'faqs_global', (SELECT COUNT(*) FROM faqs),
          'faqs_companies', (SELECT COUNT(*) FROM company_faqs),
          'forum_questions', (SELECT COUNT(*) FROM forum_questions),
          'knowledge_articles', (SELECT COUNT(*) FROM knowledge_articles),
          'community_groups', (SELECT COUNT(*) FROM groups),
          'seo_landing_pages', (SELECT COUNT(*) FROM seo_landing_pages),
          'recent_articles', COALESCE((
            SELECT json_agg(row_to_json(a)) FROM (
              SELECT id, title, slug, status, views_count, published_at
              FROM articles ORDER BY id DESC LIMIT 10
            ) a
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def crm_pipeline_summary(self) -> Dict[str, Any]:
        sql = """
        SELECT json_build_object(
          'sales_accounts_total', (SELECT COUNT(*) FROM sales_accounts),
          'sales_opportunities_total', (SELECT COUNT(*) FROM sales_opportunities),
          'sales_opportunities_pipeline_brl', COALESCE((SELECT ROUND(SUM(value_cents)::numeric / 100.0, 2)::float FROM sales_opportunities), 0.0),
          'sales_tasks_total', (SELECT COUNT(*) FROM sales_tasks),
          'sales_tasks_pending', (SELECT COUNT(*) FROM sales_tasks WHERE completed_at IS NULL)
        )::text;
        """
        return self.run_sql_json(sql)

    def ops_telemetry_health(self, days: int = 7) -> Dict[str, Any]:
        sql = f"""
        SELECT json_build_object(
          'window_days', {int(days)},
          'analytics_events', json_build_object(
            'total', (SELECT COUNT(*) FROM analytics_events),
            'in_window', (SELECT COUNT(*) FROM analytics_events WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
            'latest_at', (SELECT MAX(created_at) FROM analytics_events)
          ),
          'buyer_intent_activities', json_build_object(
            'total', (SELECT COUNT(*) FROM buyer_intent_activities),
            'in_window', (SELECT COUNT(*) FROM buyer_intent_activities WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
            'latest_at', (SELECT MAX(created_at) FROM buyer_intent_activities)
          ),
          'billing_stripe_events', json_build_object(
            'total', (SELECT COUNT(*) FROM billing_stripe_events),
            'in_window', (SELECT COUNT(*) FROM billing_stripe_events WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
            'latest_at', (SELECT MAX(created_at) FROM billing_stripe_events)
          ),
          'banner_daily_stats', json_build_object(
            'total', (SELECT COUNT(*) FROM banner_daily_stats),
            'latest_day', (SELECT MAX(day) FROM banner_daily_stats)
          )
        )::text;
        """
        return self.run_sql_json(sql)

    def founder_snapshot(self, output_path: Optional[str] = None) -> Dict[str, Any]:
        sql = """
        SELECT json_build_object(
          'plans', COALESCE((SELECT json_agg(row_to_json(p)) FROM (SELECT id, name, price::float AS price, is_public, stripe_product_id, stripe_price_id_monthly, stripe_price_id_yearly FROM plans ORDER BY id) p), '[]'::json),
          'paid_companies', COALESCE((SELECT json_agg(row_to_json(c)) FROM (SELECT id, name, plan_id, verified, social_proof_enabled, p2p_chat_enabled, trust_score::float AS trust_score FROM companies WHERE plan_id IN (SELECT id FROM plans WHERE price > 0) ORDER BY id) c), '[]'::json),
          'counts', json_build_object(
            'companies_total', (SELECT COUNT(*) FROM companies),
            'companies_active', (SELECT COUNT(*) FROM companies WHERE status = 'active'),
            'categories_total', (SELECT COUNT(*) FROM categories),
            'brands_total', (SELECT COUNT(*) FROM brands),
            'leads_total', (SELECT COUNT(*) FROM leads),
            'reviews_total', (SELECT COUNT(*) FROM reviews),
            'seo_landing_pages_total', (SELECT COUNT(*) FROM seo_landing_pages)
          )
        )::text;
        """
        snap = self.run_sql_json(sql)
        snap["snapshot_created_at"] = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        snap["environment"] = self.env
        if output_path:
            with open(output_path, "w", encoding="utf-8") as f:
                json.dump(snap, f, ensure_ascii=False, indent=2)
            snap["saved_to_file"] = output_path
        return snap

    def founder_launch_readiness(self) -> Dict[str, Any]:
        valid_ufs_sql = ", ".join(sql_literal(uf) for uf in VALID_IBGE_UFS)
        sql = f"""
        SELECT json_build_object(
          'public_plans_count', (SELECT COUNT(*) FROM plans WHERE is_public = TRUE),
          'paid_plans_valid_stripe', (
            SELECT COUNT(*) FROM plans
            WHERE is_public = TRUE AND price > 0
              AND stripe_price_id_monthly IS NOT NULL AND stripe_price_id_yearly IS NOT NULL
              AND stripe_price_id_monthly <> stripe_price_id_yearly
          ),
          'pro_companies_missing_flags', (
            SELECT COUNT(*) FROM companies c JOIN plans p ON p.id = c.plan_id
            WHERE p.price > 0 AND (NOT COALESCE(c.social_proof_enabled, FALSE) OR NOT COALESCE(c.p2p_chat_enabled, FALSE) OR NOT COALESCE(c.verified, FALSE))
          ),
          'drifted_category_counters', (
            SELECT COUNT(*) FROM categories cat
            WHERE COALESCE(cat.companies_count, 0) <> (SELECT COUNT(*) FROM categories_companies cc WHERE cc.category_id = cat.id)
          ),
          'active_companies_total', (SELECT COUNT(*) FROM companies WHERE status = 'active'),
          'active_with_trust_score', (SELECT COUNT(*) FROM companies WHERE status = 'active' AND COALESCE(trust_score, 0) > 0),
          'active_with_coords', (SELECT COUNT(*) FROM companies WHERE status = 'active' AND latitude IS NOT NULL AND longitude IS NOT NULL),
          'active_invalid_ufs', (
            SELECT COUNT(*) FROM companies
            WHERE status = 'active' AND (state IS NULL OR TRIM(state) = '' OR UPPER(TRIM(state)) NOT IN ({valid_ufs_sql}))
          ),
          'active_brands_count', (SELECT COUNT(*) FROM brands WHERE status = 'active' AND LOWER(name) NOT LIKE '%placeholder%'),
          'placeholder_brands_count', (SELECT COUNT(*) FROM brands WHERE LOWER(name) LIKE '%placeholder%'),
          'active_with_seo_title', (SELECT COUNT(*) FROM companies WHERE status = 'active' AND seo_title IS NOT NULL AND TRIM(seo_title) <> ''),
          'seo_landing_pages_count', (SELECT COUNT(*) FROM seo_landing_pages),
          'expired_active_banners', (SELECT COUNT(*) FROM banners WHERE active = TRUE AND end_date IS NOT NULL AND end_date < NOW())
        )::text;
        """
        m = self.run_sql_json(sql)
        active_total = max(1, int(m.get("active_companies_total") or 1))

        pillars = [
            {
                "id": "1_stripe_billing_parity",
                "title": "Planos & Stripe Price IDs (6m/12m)",
                "passed": int(m.get("public_plans_count") or 0) == 3 and int(m.get("paid_plans_valid_stripe") or 0) == 2,
                "metric": f"{m.get('paid_plans_valid_stripe')}/2 planos pagos válidos",
                "fix_command": "avalia --env prod billing drift-audit",
            },
            {
                "id": "2_pro_companies_flags",
                "title": "Clientes Pro com Flags Ativas (Spec 027 T004)",
                "passed": int(m.get("pro_companies_missing_flags") or 0) == 0,
                "metric": f"{m.get('pro_companies_missing_flags')} clientes Pro com flags desligadas",
                "fix_command": "avalia --env prod company sync-pro-flags --verify --reason 'Spec 027 T004' --apply",
            },
            {
                "id": "3_counter_caches_synced",
                "title": "Sincronia de Counter Caches (Categorias & Empresas)",
                "passed": int(m.get("drifted_category_counters") or 0) == 0,
                "metric": f"{m.get('drifted_category_counters')} categorias defasadas",
                "fix_command": "avalia --env prod system sync-all-counters --reason 'Sync contadores' --apply",
            },
            {
                "id": "4_trust_scores_populated",
                "title": "Trust Score Calculado nas Empresas Ativas",
                "passed": int(m.get("active_with_trust_score") or 0) >= int(active_total * 0.8),
                "metric": f"{m.get('active_with_trust_score')}/{m.get('active_companies_total')} com Trust Score > 0",
                "fix_command": "avalia --env prod reputation recalculate-trust --reason 'Recalcular trust score' --apply",
            },
            {
                "id": "5_map_geocoding_coverage",
                "title": "Cobertura de Coordenadas GPS no Mapa (>= 90%)",
                "passed": (int(m.get("active_with_coords") or 0) / active_total) >= 0.90,
                "metric": f"{m.get('active_with_coords')}/{m.get('active_companies_total')} geocodificadas",
                "fix_command": "avalia --env prod company autofill-coords --reason 'Geocodificar polos solares' --apply",
            },
            {
                "id": "6_valid_ibge_states",
                "title": "Higiene Geográfica (0 UFs Estrangeiras/Inválidas)",
                "passed": int(m.get("active_invalid_ufs") or 0) == 0,
                "metric": f"{m.get('active_invalid_ufs')} empresas com UF fora do IBGE",
                "fix_command": "avalia --env prod curation resolve-invalid-ufs --quarantine-foreign --reason 'Higiene UFs' --apply",
            },
            {
                "id": "7_canonical_solar_brands",
                "title": "Catálogo de Marcas Solares (>= 10 marcas e 0 placeholders)",
                "passed": int(m.get("active_brands_count") or 0) >= 10 and int(m.get("placeholder_brands_count") or 0) == 0,
                "metric": f"{m.get('active_brands_count')} marcas reais / {m.get('placeholder_brands_count')} placeholders",
                "fix_command": "avalia --env prod catalog seed-solar-brands --remove-placeholders --reason 'Seed marcas' --apply",
            },
            {
                "id": "8_seo_metadata_completeness",
                "title": "Metadados SEO nas Empresas Ativas (>= 90%)",
                "passed": (int(m.get("active_with_seo_title") or 0) / active_total) >= 0.90,
                "metric": f"{m.get('active_with_seo_title')}/{m.get('active_companies_total')} com seo_title",
                "fix_command": "avalia --env prod seo autofill-metadata --target companies --limit 400 --reason 'SEO canônico' --apply",
            },
            {
                "id": "9_seo_landing_pages_seeded",
                "title": "Landing Pages Locais Programáticas (SEO/AEO)",
                "passed": int(m.get("seo_landing_pages_count") or 0) >= 10,
                "metric": f"{m.get('seo_landing_pages_count')} landing pages ativas",
                "fix_command": "avalia --env prod seo generate-landing-pages --reason 'Gerar landing pages' --apply",
            },
            {
                "id": "10_ads_banners_clean",
                "title": "Inventário de Banners (0 Expirados Ativos)",
                "passed": int(m.get("expired_active_banners") or 0) == 0,
                "metric": f"{m.get('expired_active_banners')} banners expirados ativos",
                "fix_command": "avalia --env prod ads auto-clean-expired --reason 'Limpar banners vencidos' --apply",
            },
        ]
        passed_count = sum(1 for p in pillars if p["passed"])
        return {
            "readiness_score_pct": round((passed_count / len(pillars)) * 100),
            "passed_pillars_count": passed_count,
            "total_pillars_count": len(pillars),
            "status": "ready" if passed_count == len(pillars) else "action_required",
            "pillars": pillars,
        }

    # -------------------------------------------------------------------------
    # 14. WAVE 6 COMMANDS (#67 to #76) — DDD UF RECOVERY, GEO-FIX, BATCH DEDUP & LAUNCH PLAYBOOK
    # -------------------------------------------------------------------------
    def curation_infer_uf_from_ddd(
        self,
        reason: str,
        fill_regional_city: bool = True,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = """
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT id, name, city, state, phone, whatsapp,
                 REGEXP_REPLACE(COALESCE(NULLIF(TRIM(phone), ''), NULLIF(TRIM(whatsapp), ''), ''), '\\D', '', 'g') AS digits
          FROM companies
          WHERE status = 'active'
            AND (state IS NULL OR TRIM(state) = '')
          ORDER BY id ASC
        ) t;
        """
        rows = self.run_sql_json(sql)
        inferred: List[Dict[str, Any]] = []
        unresolved: List[Dict[str, Any]] = []

        for r in rows:
            name_str = str(r.get("name") or "").strip()
            digits = str(r.get("digits") or "")
            ddd: Optional[str] = None
            if digits.startswith("55") and len(digits) >= 12:
                ddd = digits[2:4]
            elif len(digits) in (10, 11):
                ddd = digits[0:2]

            uf: Optional[str] = None
            hub_city: Optional[str] = None
            source: Optional[str] = None

            if ddd and ddd in ANATEL_DDD_TO_UF_CITY:
                uf, hub_city = ANATEL_DDD_TO_UF_CITY[ddd]
                source = f"anatel_ddd_{ddd}"
            else:
                tokens = name_str.upper().split()
                if tokens and tokens[-1] in VALID_IBGE_UFS:
                    uf = tokens[-1]
                    source = "company_name_suffix"

            if uf:
                existing_city = str(r.get("city") or "").strip()
                target_city = existing_city or (hub_city if fill_regional_city else None)
                inferred.append({
                    "id": int(r["id"]),
                    "name": name_str,
                    "ddd": ddd,
                    "inferred_state": uf,
                    "inferred_city": target_city,
                    "source": source,
                })
            else:
                unresolved.append({
                    "id": int(r["id"]),
                    "name": name_str,
                    "phone": r.get("phone"),
                    "whatsapp": r.get("whatsapp"),
                })

        preview = {
            "action": "curation.infer-uf-from-ddd",
            "evaluated_missing_uf_count": len(rows),
            "inferred_count": len(inferred),
            "unresolved_count": len(unresolved),
            "inferred_companies": inferred,
            "unresolved_companies": unresolved,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not inferred:
            return preview

        stmts = ["BEGIN;"]
        for item in inferred:
            city_clause = (
                f", city = COALESCE(NULLIF(TRIM(city), ''), {sql_literal(item['inferred_city'])})"
                if item.get("inferred_city")
                else ""
            )
            stmts.append(
                f"UPDATE companies SET state = {sql_literal(item['inferred_state'])}{city_clause}, "
                f"updated_at = NOW() WHERE id = {item['id']};"
            )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('inferred_uf_count', {len(inferred)})::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def company_fix_corrupted_coords(
        self,
        reason: str,
        quarantine_outside_brazil: bool = False,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Fix genuinely corrupted Brazilian coordinates while NEVER auto-deactivating international companies."""
        from cli_anything.avalia.utils.geo_engine import (
            classify_company_geo,
            save_rollback_manifest,
        )

        cleaned_reason = validate_reason(reason)
        sql = """
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT id, name, city, state, address, latitude::float AS latitude, longitude::float AS longitude,
                 geocoding_status, plan_id, reviews_count, updated_at
          FROM companies
          WHERE status = 'active'
            AND latitude IS NOT NULL AND longitude IS NOT NULL
          ORDER BY id ASC
        ) t;
        """
        rows = self.run_sql_json(sql)
        fixes: List[Dict[str, Any]] = []
        international_preserved: List[Dict[str, Any]] = []

        for r in rows:
            c = classify_company_geo(r)
            if c["is_international"]:
                international_preserved.append({
                    "id": c["id"],
                    "name": c["name"],
                    "legacy_state": c["state"],
                    "iso_country": c["country_code"],
                    "latitude": c["latitude"],
                    "longitude": c["longitude"],
                    "issues": c["issues"],
                    "policy_action": "preserved_active",
                })
            elif c["suggested_fix"] is not None:
                fixes.append({
                    "id": c["id"],
                    "name": c["name"],
                    "city": c["city"],
                    "state": c["state"],
                    "issue": ", ".join(c["issues"]),
                    "before": {"latitude": c["latitude"], "longitude": c["longitude"], "updated_at": c["updated_at"]},
                    "after": c["suggested_fix"],
                })

        preview = {
            "action": "company.fix-corrupted-coords",
            "policy": "FIX_CORRUPTED_ONLY_NEVER_AUTO_DEACTIVATE_INTERNATIONAL",
            "anomalies_evaluated": len(fixes) + len(international_preserved),
            "coords_fixed_count": len(fixes),
            "foreign_quarantined_count": 0,
            "international_preserved_count": len(international_preserved),
            "coord_fixes": fixes,
            "foreign_quarantines": [],
            "international_preserved": international_preserved,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not fixes:
            return preview

        manifest_path = save_rollback_manifest("company.fix-corrupted-coords", fixes)
        stmts = ["BEGIN;"]
        for f in fixes:
            ua = str(f["before"].get("updated_at") or "")
            guard = f"AND updated_at = {sql_literal(ua)}::timestamp" if ua else ""
            stmts.append(
                f"UPDATE companies SET latitude = {f['after']['latitude']}, longitude = {f['after']['longitude']}, "
                f"geocoding_status = 'city_fallback', geocoded_at = NOW(), updated_at = NOW() "
                f"WHERE id = {f['id']} {guard};"
            )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('fixed', {len(fixes)}, 'quarantined', 0)::text;")
        self.run_sql_json("\n".join(stmts))
        preview["rollback_manifest"] = manifest_path
        return preview

    def curation_batch_deduplicate(
        self,
        reason: str,
        state: Optional[str] = None,
        limit: int = 50,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        state_filter = f"AND UPPER(TRIM(COALESCE(c.state, ''))) = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        WITH ranked AS (
          SELECT c.id, c.name, c.city, c.state, c.verified, c.plan_id,
                 COALESCE(c.reviews_count, 0) AS reviews_count,
                 COALESCE(c.leads_count, 0) AS leads_count,
                 LOWER(TRIM(c.name)) AS norm_name,
                 UPPER(TRIM(COALESCE(c.state, ''))) AS norm_state,
                 ROW_NUMBER() OVER (
                   PARTITION BY LOWER(TRIM(c.name)), UPPER(TRIM(COALESCE(c.state, '')))
                   ORDER BY COALESCE(p.price, 0) DESC, c.verified DESC,
                            COALESCE(c.reviews_count, 0) DESC, COALESCE(c.leads_count, 0) DESC, c.id ASC
                 ) AS rn,
                 COUNT(*) OVER (
                   PARTITION BY LOWER(TRIM(c.name)), UPPER(TRIM(COALESCE(c.state, '')))
                 ) AS grp_size
          FROM companies c
          LEFT JOIN plans p ON p.id = c.plan_id
          WHERE c.status = 'active' {state_filter}
        )
        SELECT COALESCE(json_agg(row_to_json(g)), '[]'::json)::text FROM (
          SELECT k.norm_name, k.norm_state AS state,
                 k.id AS keep_id, k.name AS keep_name,
                 json_agg(d.id ORDER BY d.id ASC) AS drop_ids
          FROM ranked k
          JOIN ranked d
            ON d.norm_name = k.norm_name
           AND d.norm_state = k.norm_state
           AND d.rn > 1
          WHERE k.rn = 1 AND k.grp_size > 1
          GROUP BY k.norm_name, k.norm_state, k.id, k.name
          ORDER BY COUNT(d.id) DESC, k.id ASC
          LIMIT {int(limit)}
        ) g;
        """
        groups = self.run_sql_json(sql)
        all_drop_ids = [int(did) for g in groups for did in (g.get("drop_ids") or [])]

        preview = {
            "action": "curation.batch-deduplicate",
            "state_filter": state,
            "duplicate_groups_count": len(groups),
            "companies_to_deactivate_count": len(all_drop_ids),
            "groups": groups,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not groups:
            return preview

        stmts = ["BEGIN;"]
        for g in groups:
            kid = int(g["keep_id"])
            for did in (g.get("drop_ids") or []):
                did_int = int(did)
                stmts.append(f"UPDATE reviews SET company_id = {kid}, updated_at = NOW() WHERE company_id = {did_int};")
                stmts.append(f"UPDATE leads SET company_id = {kid}, updated_at = NOW() WHERE company_id = {did_int};")
                stmts.append(
                    f"INSERT INTO categories_companies (company_id, category_id) "
                    f"SELECT {kid}, cc.category_id FROM categories_companies cc "
                    f"WHERE cc.company_id = {did_int} AND NOT EXISTS ("
                    f"SELECT 1 FROM categories_companies e WHERE e.company_id = {kid} AND e.category_id = cc.category_id);"
                )
                stmts.append(f"DELETE FROM categories_companies WHERE company_id = {did_int};")
                stmts.append(
                    f"UPDATE companies SET status = 'inactive', "
                    f"rejected_reason = {sql_literal(f'Deduplicado em lote (mantido ID {kid}): {cleaned_reason}')}, "
                    f"updated_at = NOW() WHERE id = {did_int};"
                )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('deduplicated_groups', {len(groups)}, 'deactivated_companies', {len(all_drop_ids)})::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def badge_auto_award_eligible(
        self,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = """
        SELECT json_build_object(
          'default_badge', (
            SELECT row_to_json(b) FROM (
              SELECT id, name, category_label, public_slug
              FROM badges
              WHERE active = TRUE
              ORDER BY position ASC NULLS LAST, id ASC
              LIMIT 1
            ) b
          ),
          'eligible_companies', COALESCE((
            SELECT json_agg(row_to_json(c)) FROM (
              SELECT c.id, c.name, c.verified, c.plan_id,
                     COALESCE(p.name, 'Free') AS plan_name,
                     COALESCE(c.rating_avg, 0)::float AS rating_avg,
                     COALESCE(c.reviews_count, 0) AS reviews_count
              FROM companies c
              LEFT JOIN plans p ON p.id = c.plan_id
              WHERE c.status = 'active'
                AND (COALESCE(p.price, 0) > 0 OR COALESCE(c.verified, FALSE) = TRUE OR (COALESCE(c.rating_avg, 0) >= 4.5 AND COALESCE(c.reviews_count, 0) >= 1))
                AND NOT EXISTS (SELECT 1 FROM company_badges cb WHERE cb.company_id = c.id)
              ORDER BY COALESCE(p.price, 0) DESC, c.verified DESC, c.id ASC
            ) c
          ), '[]'::json)
        )::text;
        """
        info = self.run_sql_json(sql)
        badge = info.get("default_badge")
        eligible = info.get("eligible_companies", [])
        if not badge:
            raise AvaliaValidationError("Nenhum badge ativo encontrado na tabela 'badges'.")

        preview = {
            "action": "badge.auto-award-eligible",
            "badge_id": badge["id"],
            "badge_name": badge["name"],
            "eligible_companies_count": len(eligible),
            "eligible_companies": eligible,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not eligible:
            return preview

        bid = int(badge["id"])
        stmts = ["BEGIN;"]
        for comp in eligible:
            cid = int(comp["id"])
            stmts.append(
                f"INSERT INTO company_badges (company_id, badge_id, created_at, updated_at) "
                f"SELECT {cid}, {bid}, NOW(), NOW() "
                f"WHERE NOT EXISTS (SELECT 1 FROM company_badges WHERE company_id = {cid} AND badge_id = {bid});"
            )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('awarded_count', {len(eligible)})::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def content_publish_article(
        self,
        article_id: int,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = f"""
        SELECT COALESCE(row_to_json(a), '{{}}'::json)::text FROM (
          SELECT id, title, slug, status, published_at, views_count
          FROM articles WHERE id = {int(article_id)}
        ) a;
        """
        art = self.run_sql_json(sql)
        if not art or "id" not in art:
            raise AvaliaValidationError(f"Artigo ID {article_id} não encontrado.")

        preview = {
            "action": "content.publish-article",
            "article_id": art["id"],
            "title": art["title"],
            "slug": art.get("slug"),
            "before": {"status": art.get("status"), "published_at": art.get("published_at")},
            "after": {"status": "published"},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        mutate_sql = f"""
        BEGIN;
        UPDATE articles
        SET status = 'published',
            published_at = COALESCE(published_at, NOW()),
            updated_at = NOW()
        WHERE id = {int(article_id)};
        COMMIT;
        SELECT json_build_object('published_article_id', {int(article_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def content_faqs_audit(self, limit: int = 25) -> Dict[str, Any]:
        sql = f"""
        SELECT json_build_object(
          'global_faqs_count', (SELECT COUNT(*) FROM faqs),
          'company_faqs_count', (SELECT COUNT(*) FROM company_faqs),
          'company_faqs_published', (SELECT COUNT(*) FROM company_faqs WHERE status = 'published'),
          'companies_with_faqs_count', (SELECT COUNT(DISTINCT company_id) FROM company_faqs),
          'sample_company_faqs', COALESCE((
            SELECT json_agg(row_to_json(cf)) FROM (
              SELECT cf.id, cf.company_id, c.name AS company_name, cf.question, cf.status
              FROM company_faqs cf
              LEFT JOIN companies c ON c.id = cf.company_id
              ORDER BY cf.id DESC
              LIMIT {int(limit)}
            ) cf
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def reputation_sync_ratings(
        self,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = """
        WITH actual_stats AS (
          SELECT c.id, c.name,
                 COALESCE(c.reviews_count, 0) AS cached_count,
                 COALESCE(c.rating_avg, 0)::float AS cached_avg,
                 COUNT(r.id) AS actual_count,
                 COALESCE(ROUND(AVG(r.rating)::numeric, 2), 0)::float AS actual_avg
          FROM companies c
          LEFT JOIN reviews r ON r.company_id = c.id AND r.status = 1
          GROUP BY c.id, c.name, c.reviews_count, c.rating_avg
        )
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT * FROM actual_stats
          WHERE cached_count <> actual_count OR ABS(cached_avg - actual_avg) > 0.01
          ORDER BY id ASC
        ) t;
        """
        drifted = self.run_sql_json(sql)
        preview = {
            "action": "reputation.sync-ratings",
            "drifted_companies_count": len(drifted),
            "drifted_companies": drifted,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not drifted:
            return preview

        mutate_sql = """
        BEGIN;
        UPDATE companies c
        SET reviews_count = sub.actual_count,
            rating_avg = sub.actual_avg,
            updated_at = NOW()
        FROM (
          SELECT comp.id,
                 COUNT(r.id) AS actual_count,
                 COALESCE(ROUND(AVG(r.rating)::numeric, 2), 0) AS actual_avg
          FROM companies comp
          LEFT JOIN reviews r ON r.company_id = comp.id AND r.status = 1
          GROUP BY comp.id
        ) sub
        WHERE c.id = sub.id
          AND (COALESCE(c.reviews_count, 0) <> sub.actual_count OR ABS(COALESCE(c.rating_avg, 0) - sub.actual_avg) > 0.01);
        COMMIT;
        SELECT json_build_object('synced_ratings_count', 1)::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def catalog_seed_company_products(
        self,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = """
        SELECT COALESCE(json_agg(row_to_json(c)), '[]'::json)::text FROM (
          SELECT c.id, c.name, c.city, c.state, p.name AS plan_name
          FROM companies c
          JOIN plans p ON p.id = c.plan_id
          WHERE c.status = 'active'
            AND COALESCE(p.price, 0) > 0
            AND NOT EXISTS (SELECT 1 FROM products pr WHERE pr.company_id = c.id)
          ORDER BY c.id ASC
        ) c;
        """
        pro_without_products = self.run_sql_json(sql)
        templates = [
            {
                "name": "Kit Gerador Solar Residencial On-Grid 5,5 kWp",
                "short_description": "Sistema fotovoltaico completo homologado para residências (economia até 95%).",
                "price": 16900.0,
                "sku_suffix": "RES-55KWP",
            },
            {
                "name": "Sistema Fotovoltaico Comercial 15 kWp Alta Eficiência",
                "short_description": "Solução solar trifásica para comércios e pequenas indústrias com monitoramento.",
                "price": 42500.0,
                "sku_suffix": "COM-15KWP",
            },
        ]
        preview = {
            "action": "catalog.seed-company-products",
            "pro_companies_without_products_count": len(pro_without_products),
            "products_to_create_count": len(pro_without_products) * len(templates),
            "target_companies": pro_without_products,
            "product_templates": templates,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not pro_without_products:
            return preview

        stmts = ["BEGIN;"]
        for comp in pro_without_products:
            cid = int(comp["id"])
            cname = comp["name"]
            for tpl in templates:
                sku = f"AS-{cid}-{tpl['sku_suffix']}"
                seo_t = f"{tpl['name']} | {cname} no Avalia Solar"
                stmts.append(
                    f"INSERT INTO products (company_id, name, short_description, description, price, sku, status, featured, seo_title, seo_description, created_at, updated_at) "
                    f"VALUES ({cid}, {sql_literal(tpl['name'])}, {sql_literal(tpl['short_description'])}, "
                    f"{sql_literal(tpl['short_description'])}, {tpl['price']}, {sql_literal(sku)}, 'active', TRUE, "
                    f"{sql_literal(seo_t)}, {sql_literal(tpl['short_description'])}, NOW(), NOW());"
                )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('seeded_products_count', {len(pro_without_products) * len(templates)})::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def crm_sync_pro_accounts(
        self,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = """
        SELECT COALESCE(json_agg(row_to_json(c)), '[]'::json)::text FROM (
          SELECT c.id, c.name, c.city, c.state, c.phone, c.email, c.website, p.name AS plan_name
          FROM companies c
          JOIN plans p ON p.id = c.plan_id
          WHERE c.status = 'active'
            AND COALESCE(p.price, 0) > 0
            AND NOT EXISTS (SELECT 1 FROM sales_accounts sa WHERE sa.company_id = c.id)
          ORDER BY c.id ASC
        ) c;
        """
        missing_accounts = self.run_sql_json(sql)
        preview = {
            "action": "crm.sync-pro-accounts",
            "pro_companies_missing_sales_account_count": len(missing_accounts),
            "companies_to_sync": missing_accounts,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not missing_accounts:
            return preview

        stmts = ["BEGIN;"]
        for c in missing_accounts:
            cid = int(c["id"])
            stmts.append(
                f"INSERT INTO sales_accounts (company_id, name, website, phone, email, city, state, country, segment, status, source, created_at, updated_at) "
                f"VALUES ({cid}, {sql_literal(c['name'])}, {sql_literal(c.get('website'))}, {sql_literal(c.get('phone'))}, "
                f"{sql_literal(c.get('email'))}, {sql_literal(c.get('city'))}, {sql_literal(c.get('state'))}, 'BR', "
                f"'solar_pro', 'active_customer', 'cli_anything_sync', NOW(), NOW());"
            )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('synced_sales_accounts', {len(missing_accounts)})::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def founder_execute_launch_plan(
        self,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        if not dry_run:
            raise AvaliaValidationError(
                "Launch plan --apply bloqueado antes de qualquer alteração: "
                "as etapas de SEO e geolocalização exigem aprovação individual."
            )
        s1 = self.curation_infer_uf_from_ddd(reason=cleaned_reason, fill_regional_city=True, dry_run=dry_run)
        s2 = self.company_fix_corrupted_coords(reason=cleaned_reason, quarantine_outside_brazil=True, dry_run=dry_run)
        s3 = self.curation_resolve_invalid_ufs(reason=cleaned_reason, quarantine_foreign=True, dry_run=dry_run)
        s4 = self.company_autofill_coords(reason=cleaned_reason, dry_run=dry_run)
        s5 = self.company_sync_pro_flags(reason=cleaned_reason, verify_companies=True, dry_run=dry_run)
        s6 = self.catalog_seed_solar_brands(reason=cleaned_reason, remove_placeholders=True, dry_run=dry_run)
        s7 = self.ads_auto_clean_expired(reason=cleaned_reason, dry_run=dry_run)
        s8 = self.reputation_sync_ratings(reason=cleaned_reason, dry_run=dry_run)
        s9 = self.reputation_recalculate_trust(reason=cleaned_reason, dry_run=dry_run)
        s10_companies = self.seo_autofill_metadata(target="companies", limit=500, reason=cleaned_reason, dry_run=True)
        s10_categories = self.seo_autofill_metadata(target="categories", limit=500, reason=cleaned_reason, dry_run=True)
        s11 = self.seo_generate_landing_pages(reason=cleaned_reason, limit=30, dry_run=dry_run)
        s12 = self.system_sync_all_counters(reason=cleaned_reason, dry_run=dry_run)

        return {
            "action": "founder.execute-launch-plan",
            "applied": not dry_run,
            "reason": cleaned_reason,
            "playbook_steps": {
                "1_infer_uf_from_ddd": {"inferred_count": s1.get("inferred_count", 0)},
                "2_fix_corrupted_coords": {
                    "coords_fixed_count": s2.get("coords_fixed_count", 0),
                    "foreign_quarantined_count": s2.get("foreign_quarantined_count", 0),
                },
                "3_resolve_invalid_ufs": {"total_invalid_active": s3.get("total_invalid_active", 0)},
                "4_autofill_coords": {"resolvable_companies_count": s4.get("resolvable_companies_count", 0)},
                "5_sync_pro_flags": {"companies_needing_sync_count": s5.get("companies_needing_sync_count", 0)},
                "6_seed_solar_brands": {
                    "missing_brands_count": s6.get("missing_brands_count", 0),
                    "placeholders_to_deactivate_count": s6.get("placeholders_to_deactivate_count", 0),
                },
                "7_auto_clean_expired_ads": {"expired_active_count": s7.get("expired_active_count", 0)},
                "8_sync_ratings": {"drifted_companies_count": s8.get("drifted_companies_count", 0)},
                "9_recalculate_trust": {"companies_to_update_count": s9.get("companies_to_update_count", 0)},
                "10_seo_autofill_metadata": {
                    "companies_to_fill_count": s10_companies.get("records_to_update_count", 0),
                    "categories_to_fill_count": s10_categories.get("records_to_update_count", 0),
                    "publication_status": "blocked_pending_editorial_approval",
                },
                "11_seo_generate_landing_pages": {"pages_to_generate_count": s11.get("pages_to_generate_count", 0)},
                "12_sync_all_counters": {"total_drifted_records": s12.get("total_drifted_records", 0)},
            },
        }

    # -------------------------------------------------------------------------
    # 15. WAVE 7 COMMANDS (#77 to #86) — REVENUE INTELLIGENCE, ANEEL TARIFFS & LIVE VERIFY
    # -------------------------------------------------------------------------
    def revenue_traffic_leaders(
        self,
        days: int = 30,
        only_free: bool = True,
        limit: int = 20,
    ) -> Dict[str, Any]:
        free_filter = "AND COALESCE(p.price, 0) = 0" if only_free else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT c.id, c.name, c.city, c.state, c.verified,
                 COALESCE(p.name, 'Free / Sem Plano') AS plan_name,
                 COALESCE(SUM(cds.profile_views), 0) AS profile_views,
                 COALESCE(SUM(cds.whatsapp_clicks), 0) AS whatsapp_clicks,
                 COALESCE(SUM(cds.cta_clicks), 0) AS cta_clicks,
                 COALESCE(SUM(cds.quote_clicks), 0) AS quote_clicks,
                 COALESCE(SUM(cds.website_clicks), 0) AS website_clicks,
                 COUNT(cds.id) AS active_stat_days
          FROM companies c
          JOIN company_daily_stats cds ON cds.company_id = c.id
          LEFT JOIN plans p ON p.id = c.plan_id
          WHERE c.status = 'active'
            AND cds.day >= (CURRENT_DATE - INTERVAL '{int(days)} days')
            {free_filter}
          GROUP BY c.id, c.name, c.city, c.state, c.verified, p.name
          ORDER BY (COALESCE(SUM(cds.whatsapp_clicks), 0) * 5 + COALESCE(SUM(cds.quote_clicks), 0) * 5 + COALESCE(SUM(cds.cta_clicks), 0) * 3 + COALESCE(SUM(cds.profile_views), 0)) DESC,
                   c.id ASC
          LIMIT {int(limit)}
        ) t;
        """
        leaders = self.run_sql_json(sql)
        return {
            "window_days": days,
            "only_free": only_free,
            "leaders_count": len(leaders),
            "leaders": leaders,
        }

    def revenue_generate_roi_pitch(
        self,
        company_id: int,
        days: int = 30,
    ) -> Dict[str, Any]:
        sql = f"""
        SELECT json_build_object(
          'company', (
            SELECT row_to_json(c) FROM (
              SELECT comp.id, comp.name, comp.city, comp.state, comp.verified,
                     comp.phone, comp.whatsapp, comp.email,
                     COALESCE(p.name, 'Free / Sem Plano') AS plan_name,
                     COALESCE(p.price, 0)::float AS plan_price
              FROM companies comp
              LEFT JOIN plans p ON p.id = comp.plan_id
              WHERE comp.id = {int(company_id)}
            ) c
          ),
          'traffic', (
            SELECT row_to_json(tr) FROM (
              SELECT COALESCE(SUM(profile_views), 0) AS profile_views,
                     COALESCE(SUM(whatsapp_clicks), 0) AS whatsapp_clicks,
                     COALESCE(SUM(cta_clicks), 0) AS cta_clicks,
                     COALESCE(SUM(quote_clicks), 0) AS quote_clicks
              FROM company_daily_stats
              WHERE company_id = {int(company_id)}
                AND day >= (CURRENT_DATE - INTERVAL '{int(days)} days')
            ) tr
          ),
          'intent', (
            SELECT row_to_json(ins) FROM (
              SELECT COUNT(*) AS sessions_tracked,
                     COALESCE(MAX(total_score), 0) AS max_intent_score,
                     COALESCE(SUM(hot_signals_count), 0) AS total_hot_signals
              FROM intent_scores
              WHERE company_id = {int(company_id)}
            ) ins
          ),
          'regional_leads_open', (
            SELECT COUNT(*) FROM leads l
            WHERE UPPER(TRIM(COALESCE(l.state, ''))) = (
              SELECT UPPER(TRIM(COALESCE(state, ''))) FROM companies WHERE id = {int(company_id)}
            )
          )
        )::text;
        """
        info = self.run_sql_json(sql)
        comp = info.get("company")
        if not comp:
            raise AvaliaValidationError(f"Empresa ID {company_id} não encontrada.")
        tr = info.get("traffic") or {}
        ins = info.get("intent") or {}
        reg_leads = int(info.get("regional_leads_open") or 0)
        views = int(tr.get("profile_views") or 0)
        clicks = int(tr.get("whatsapp_clicks") or 0) + int(tr.get("cta_clicks") or 0) + int(tr.get("quote_clicks") or 0)
        hot_sigs = int(ins.get("total_hot_signals") or 0)

        pitch_msg = (
            f"Olá, equipe da {comp['name']}! Seu perfil no Avalia Solar registrou {views} visualizações, "
            f"{clicks} interações de contato/orçamento e {hot_sigs} sinais de alta intenção de compra nos últimos {days} dias, "
            f"além de {reg_leads} leads solares mapeados em {comp.get('state') or 'sua região'}. "
            f"Ative o Plano Pro (R$ 1.500) para habilitar o Selo Verificado, Chat P2P, Botão Direto de WhatsApp e recebimento prioritário de leads."
        )
        return {
            "company": comp,
            "window_days": days,
            "traffic_metrics": tr,
            "buyer_intent_metrics": ins,
            "regional_leads_in_state": reg_leads,
            "estimated_pro_plan_brl": 1500.0,
            "outbound_whatsapp_pitch": pitch_msg,
        }

    def revenue_intent_radar(
        self,
        level: Optional[str] = None,
        limit: int = 25,
    ) -> Dict[str, Any]:
        lvl_filter = f"AND LOWER(TRIM(i.intent_level)) = {sql_literal(level.lower())}" if level else ""
        sql = f"""
        SELECT json_build_object(
          'total_intent_records', (SELECT COUNT(*) FROM intent_scores),
          'by_level', COALESCE((
            SELECT json_agg(row_to_json(bl)) FROM (
              SELECT COALESCE(intent_level, 'unknown') AS intent_level,
                     COUNT(*) AS records_count,
                     ROUND(AVG(total_score)::numeric, 1)::float AS avg_score
              FROM intent_scores
              GROUP BY 1 ORDER BY records_count DESC
            ) bl
          ), '[]'::json),
          'top_companies_by_intent', COALESCE((
            SELECT json_agg(row_to_json(tc)) FROM (
              SELECT i.company_id, c.name AS company_name, c.city, c.state,
                     COALESCE(p.name, 'Free') AS plan_name,
                     COUNT(i.id) AS intent_sessions,
                     MAX(i.total_score) AS peak_score,
                     SUM(COALESCE(i.hot_signals_count, 0)) AS hot_signals_sum,
                     MAX(i.recommended_action) AS recommended_action,
                     MAX(i.last_interaction_at) AS latest_interaction_at
              FROM intent_scores i
              LEFT JOIN companies c ON c.id = i.company_id
              LEFT JOIN plans p ON p.id = c.plan_id
              WHERE 1=1 {lvl_filter}
              GROUP BY i.company_id, c.name, c.city, c.state, p.name
              ORDER BY MAX(i.total_score) DESC, SUM(COALESCE(i.hot_signals_count, 0)) DESC
              LIMIT {int(limit)}
            ) tc
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def crm_generate_upgrade_opportunities(
        self,
        reason: str,
        limit: int = 10,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT c.id, c.name, c.city, c.state, c.phone, c.email, c.website,
                 COALESCE(SUM(cds.profile_views), 0) AS views_30d,
                 COALESCE(SUM(cds.whatsapp_clicks + cds.cta_clicks + cds.quote_clicks), 0) AS clicks_30d
          FROM companies c
          LEFT JOIN company_daily_stats cds ON cds.company_id = c.id AND cds.day >= (CURRENT_DATE - INTERVAL '30 days')
          LEFT JOIN plans p ON p.id = c.plan_id
          WHERE c.status = 'active'
            AND COALESCE(p.price, 0) = 0
            AND NOT EXISTS (SELECT 1 FROM sales_accounts sa WHERE sa.company_id = c.id)
          GROUP BY c.id, c.name, c.city, c.state, c.phone, c.email, c.website
          ORDER BY (COALESCE(SUM(cds.whatsapp_clicks + cds.cta_clicks + cds.quote_clicks), 0) * 5 + COALESCE(SUM(cds.profile_views), 0)) DESC,
                   c.verified DESC, c.id ASC
          LIMIT {int(limit)}
        ) t;
        """
        candidates = self.run_sql_json(sql)
        preview = {
            "action": "crm.generate-upgrade-opportunities",
            "candidates_count": len(candidates),
            "target_opportunity_value_brl": 1500.0,
            "total_pipeline_to_generate_brl": len(candidates) * 1500.0,
            "candidates": candidates,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not candidates:
            return preview

        stmts = ["BEGIN;"]
        for c in candidates:
            cid = int(c["id"])
            stmts.append(
                f"INSERT INTO sales_accounts (company_id, name, website, phone, email, city, state, country, segment, status, source, created_at, updated_at) "
                f"VALUES ({cid}, {sql_literal(c['name'])}, {sql_literal(c.get('website'))}, {sql_literal(c.get('phone'))}, "
                f"{sql_literal(c.get('email'))}, {sql_literal(c.get('city'))}, {sql_literal(c.get('state'))}, 'BR', "
                f"'solar_upgrade_candidate', 'prospect', 'cli_anything_traffic_leaders', NOW(), NOW());"
            )
            opp_title = f"Upgrade Plano Pro - {c['name']}"
            stmts.append(
                f"INSERT INTO sales_opportunities (sales_account_id, sales_pipeline_id, sales_stage_id, name, value_cents, currency, status, source, created_at, updated_at) "
                f"SELECT sa.id, 1, 1, {sql_literal(opp_title)}, 150000, 'BRL', 'open', 'cli_anything', NOW(), NOW() "
                f"FROM sales_accounts sa WHERE sa.company_id = {cid} LIMIT 1;"
            )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('created_opportunities', {len(candidates)})::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def leads_distribution_funnel(self) -> Dict[str, Any]:
        sql = """
        SELECT json_build_object(
          'total_distributions', (SELECT COUNT(*) FROM lead_distributions),
          'by_status', COALESCE((
            SELECT json_agg(row_to_json(bs)) FROM (
              SELECT COALESCE(status, 'unknown') AS status,
                     COUNT(*) AS count,
                     ROUND(AVG(COALESCE(match_score, 0))::numeric, 1)::float AS avg_match_score
              FROM lead_distributions
              GROUP BY 1 ORDER BY count DESC
            ) bs
          ), '[]'::json),
          'funnel_timestamps', (
            SELECT row_to_json(ft) FROM (
              SELECT COUNT(*) FILTER (WHERE assigned_at IS NOT NULL) AS assigned_count,
                     COUNT(*) FILTER (WHERE sent_at IS NOT NULL) AS sent_count,
                     COUNT(*) FILTER (WHERE viewed_at IS NOT NULL) AS viewed_count,
                     COUNT(*) FILTER (WHERE accepted_at IS NOT NULL) AS accepted_count,
                     COUNT(*) FILTER (WHERE rejected_at IS NOT NULL) AS rejected_count,
                     COUNT(*) FILTER (WHERE converted_at IS NOT NULL) AS converted_count
              FROM lead_distributions
            ) ft
          ),
          'top_receiving_companies', COALESCE((
            SELECT json_agg(row_to_json(tr)) FROM (
              SELECT ld.company_id, c.name AS company_name, c.city, c.state,
                     COUNT(ld.id) AS distributions_count
              FROM lead_distributions ld
              LEFT JOIN companies c ON c.id = ld.company_id
              GROUP BY ld.company_id, c.name, c.city, c.state
              ORDER BY distributions_count DESC
              LIMIT 15
            ) tr
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def financing_seed_aneel_tariffs(
        self,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        canonical_tariffs = [
            {"cep_prefix": "01", "distributor": "Enel SP", "tariff_kwh": 0.92},
            {"cep_prefix": "13", "distributor": "CPFL Paulista", "tariff_kwh": 0.96},
            {"cep_prefix": "20", "distributor": "Light RJ", "tariff_kwh": 1.12},
            {"cep_prefix": "29", "distributor": "EDP ES", "tariff_kwh": 0.94},
            {"cep_prefix": "30", "distributor": "Cemig MG", "tariff_kwh": 1.05},
            {"cep_prefix": "40", "distributor": "Neoenergia Coelba (BA)", "tariff_kwh": 0.99},
            {"cep_prefix": "50", "distributor": "Neoenergia Pernambuco", "tariff_kwh": 0.97},
            {"cep_prefix": "60", "distributor": "Enel CE", "tariff_kwh": 0.98},
            {"cep_prefix": "70", "distributor": "Neoenergia Brasília", "tariff_kwh": 0.89},
            {"cep_prefix": "74", "distributor": "Equatorial GO", "tariff_kwh": 0.95},
            {"cep_prefix": "78", "distributor": "Energisa MT", "tariff_kwh": 1.08},
            {"cep_prefix": "80", "distributor": "Copel PR", "tariff_kwh": 0.88},
            {"cep_prefix": "88", "distributor": "Celesc SC", "tariff_kwh": 0.84},
            {"cep_prefix": "90", "distributor": "CEEE Equatorial RS", "tariff_kwh": 0.93},
        ]
        existing = self.run_sql_json("SELECT COALESCE(json_agg(cep_prefix), '[]'::json)::text FROM external_tariffs_caches;")
        existing_set = {str(p).strip() for p in existing}
        to_seed = [t for t in canonical_tariffs if t["cep_prefix"] not in existing_set]

        preview = {
            "action": "financing.seed-aneel-tariffs",
            "existing_cached_prefixes_count": len(existing_set),
            "tariffs_to_seed_count": len(to_seed),
            "tariffs_to_seed": to_seed,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not to_seed:
            return preview

        stmts = ["BEGIN;"]
        for t in to_seed:
            stmts.append(
                f"INSERT INTO external_tariffs_caches (cep_prefix, distributor, tariff_kwh, created_at, updated_at) "
                f"VALUES ({sql_literal(t['cep_prefix'])}, {sql_literal(t['distributor'])}, {t['tariff_kwh']}, NOW(), NOW());"
            )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('seeded_tariffs', {len(to_seed)})::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def content_seed_global_faqs(
        self,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        canonical_faqs = [
            {
                "category": "Economia & Payback",
                "position": 1,
                "question": "Quanto custa instalar energia solar residencial em 2026 e qual o tempo de retorno (payback)?",
                "answer": "Em 2026, um sistema residencial médio de 5,5 kWp custa entre R$ 14.500 e R$ 18.900 instalado e homologado, gerando economia de até 90% na conta de luz e payback médio de 2,8 a 3,8 anos.",
            },
            {
                "category": "Regulamentação (Lei 14.300)",
                "position": 2,
                "question": "A energia solar continua valendo a pena com o Marco Legal da Geração Distribuída (Lei 14.300)?",
                "answer": "Sim! A queda de mais de 35% no preço dos módulos fotovoltaicos e inversores compensou integralmente a transição gradual do Fio B da Lei 14.300, mantendo a TIR acima de 28% ao ano.",
            },
            {
                "category": "Funcionamento Técnico",
                "position": 3,
                "question": "Como funciona o sistema de energia solar à noite ou em dias chuvosos?",
                "answer": "No sistema on-grid conectado à concessionária, o excedente produzido durante o dia vira créditos de energia válidos por 60 meses para abater o consumo noturno. Já os sistemas híbridos com baterias garantem backup mesmo em quedas de rede.",
            },
            {
                "category": "Financiamento Solar",
                "position": 4,
                "question": "É possível financiar 100% do sistema de energia solar e pagar com a própria economia da conta?",
                "answer": "Sim. Linhas de financiamento solar em até 60 ou 72 meses com carência de até 90 dias permitem que a parcela mensal fique próxima ou inferior ao valor que você já pagava na fatura de energia.",
            },
            {
                "category": "Homologação & Garantias",
                "position": 5,
                "question": "Qual é a vida útil e a garantia dos painéis solares e inversores?",
                "answer": "Os módulos fotovoltaicos possuem vida útil superior a 25 anos com garantia de performance linear de 80% a 85%, enquanto os inversores solares contam com garantia de fábrica de 5 a 10 anos.",
            },
            {
                "category": "Escolha de Integradora",
                "position": 6,
                "question": "Como escolher uma empresa integradora de energia solar confiável no Avalia Solar?",
                "answer": "Priorize empresas com Selo Verificado no Avalia Solar, Trust Score ativo, avaliações reais de clientes, engenheiro responsável registrado no CREA e histórico de homologação na concessionária da sua região.",
            },
        ]
        existing_q = self.run_sql_json("SELECT COALESCE(json_agg(LOWER(TRIM(question))), '[]'::json)::text FROM faqs;")
        existing_set = {str(q) for q in existing_q}
        to_seed = [f for f in canonical_faqs if f["question"].strip().lower() not in existing_set]

        preview = {
            "action": "content.seed-global-faqs",
            "existing_global_faqs_count": len(existing_set),
            "faqs_to_seed_count": len(to_seed),
            "faqs_to_seed": to_seed,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not to_seed:
            return preview

        stmts = ["BEGIN;"]
        for f in to_seed:
            stmts.append(
                f"INSERT INTO faqs (question, answer, category, position, active, helpful_yes, helpful_no, created_at, updated_at) "
                f"VALUES ({sql_literal(f['question'])}, {sql_literal(f['answer'])}, {sql_literal(f['category'])}, "
                f"{int(f['position'])}, TRUE, 0, 0, NOW(), NOW());"
            )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('seeded_global_faqs', {len(to_seed)})::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def storefront_seed_pro_portfolio(
        self,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = """
        SELECT COALESCE(json_agg(row_to_json(c)), '[]'::json)::text FROM (
          SELECT c.id, c.name, c.city, c.state, p.name AS plan_name
          FROM companies c
          JOIN plans p ON p.id = c.plan_id
          WHERE c.status = 'active'
            AND COALESCE(p.price, 0) > 0
            AND NOT EXISTS (SELECT 1 FROM company_projects cp WHERE cp.company_id = c.id AND cp.status = 'published')
          ORDER BY c.id ASC
        ) c;
        """
        targets = self.run_sql_json(sql)
        preview = {
            "action": "storefront.seed-pro-portfolio",
            "pro_companies_without_portfolio_count": len(targets),
            "target_companies": targets,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not targets:
            return preview

        stmts = ["BEGIN;"]
        for comp in targets:
            cid = int(comp["id"])
            city = comp.get("city") or "Florianópolis"
            state = comp.get("state") or "SC"
            title = f"Usina Fotovoltaica Comercial de Alta Eficiência — {comp['name']} ({city}/{state})"
            slug = f"usina-solar-comercial-{cid}-{state.lower()}"
            summary = f"Projeto solar homologado pela {comp['name']} em {city}/{state} com monitoramento inteligente e módulos Tier-1."
            stmts.append(
                f"INSERT INTO company_projects (company_id, title, slug, summary, project_type, segment, technology, city, state, capacity_value, capacity_unit, status, published_at, position, created_at, updated_at) "
                f"VALUES ({cid}, {sql_literal(title)}, {sql_literal(slug)}, {sql_literal(summary)}, 'on_grid', 'commercial', 'Monocristalino N-Type', "
                f"{sql_literal(city)}, {sql_literal(state)}, 25.0, 'kWp', 'published', NOW(), 1, NOW(), NOW());"
            )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('seeded_projects', {len(targets)})::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def curation_sanitize_strings_and_cities(
        self,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = """
        SELECT json_build_object(
          'untrimmed_companies', COALESCE((
            SELECT json_agg(row_to_json(u)) FROM (
              SELECT id, name, TRIM(name) AS trimmed_name, city, state
              FROM companies
              WHERE status = 'active' AND name <> TRIM(name)
              ORDER BY id ASC
            ) u
          ), '[]'::json),
          'empty_city_with_state', COALESCE((
            SELECT json_agg(row_to_json(ec)) FROM (
              SELECT id, name, city, state, phone, whatsapp,
                     REGEXP_REPLACE(COALESCE(NULLIF(TRIM(phone), ''), NULLIF(TRIM(whatsapp), ''), ''), '\\D', '', 'g') AS digits
              FROM companies
              WHERE status = 'active'
                AND (city IS NULL OR TRIM(city) = '')
                AND state IS NOT NULL AND TRIM(state) <> ''
              ORDER BY id ASC
            ) ec
          ), '[]'::json)
        )::text;
        """
        info = self.run_sql_json(sql)
        untrimmed = info.get("untrimmed_companies", [])
        empty_city_rows = info.get("empty_city_with_state", [])

        city_recoveries: List[Dict[str, Any]] = []
        orphan_foreign_seeds: List[Dict[str, Any]] = []

        for r in empty_city_rows:
            digits = str(r.get("digits") or "")
            ddd: Optional[str] = None
            if digits.startswith("55") and len(digits) >= 12:
                ddd = digits[2:4]
            elif len(digits) in (10, 11):
                ddd = digits[0:2]

            if ddd and ddd in ANATEL_DDD_TO_UF_CITY:
                uf, hub_city = ANATEL_DDD_TO_UF_CITY[ddd]
                city_recoveries.append({
                    "id": int(r["id"]),
                    "name": r["name"],
                    "ddd": ddd,
                    "before_state": r.get("state"),
                    "inferred_state": uf,
                    "inferred_city": hub_city,
                })
            elif int(r["id"]) < 100:
                orphan_foreign_seeds.append({
                    "id": int(r["id"]),
                    "name": r["name"],
                    "state": r.get("state"),
                })

        preview = {
            "action": "curation.sanitize-strings-and-cities",
            "untrimmed_names_count": len(untrimmed),
            "untrimmed_companies": untrimmed,
            "cities_recovered_via_ddd_count": len(city_recoveries),
            "city_recoveries": city_recoveries,
            "orphan_foreign_seeds_to_quarantine_count": len(orphan_foreign_seeds),
            "orphan_foreign_seeds": orphan_foreign_seeds,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or (not untrimmed and not city_recoveries and not orphan_foreign_seeds):
            return preview

        stmts = ["BEGIN;"]
        if untrimmed:
            stmts.append("UPDATE companies SET name = TRIM(name), updated_at = NOW() WHERE status = 'active' AND name <> TRIM(name);")
        for cr in city_recoveries:
            stmts.append(
                f"UPDATE companies SET city = {sql_literal(cr['inferred_city'])}, state = {sql_literal(cr['inferred_state'])}, "
                f"updated_at = NOW() WHERE id = {cr['id']};"
            )
        if orphan_foreign_seeds:
            q_ids = ", ".join(str(o["id"]) for o in orphan_foreign_seeds)
            stmts.append(
                f"UPDATE companies SET status = 'inactive', "
                f"rejected_reason = {sql_literal(f'Seed estrangeiro sem cidade/DDD: {cleaned_reason}')}, "
                f"updated_at = NOW() WHERE id IN ({q_ids});"
            )
        stmts.append("COMMIT;")
        stmts.append("SELECT json_build_object('sanitized', true)::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def check_http_endpoint(self, endpoint: str, timeout: float = 6.0) -> Dict[str, Any]:
        """Read-only HTTP probe; preserves status on HTTPError and reports network failures."""
        from cli_anything.avalia.utils.seo_http import probe_http
        api_url = DEFAULT_LOCAL_API_URL if self.env == "local" else DEFAULT_PROD_API_URL
        return probe_http(api_url, endpoint, timeout=timeout)

    def seo_inspect_metadata(self, path: str) -> Dict[str, Any]:
        """Inspect the metadata actually delivered in the public HTML response."""
        from cli_anything.avalia.utils.seo_http import inspect_metadata
        base = (os.environ.get("AVALIA_LOCAL_WEB_URL", "http://127.0.0.1:3000")
                if self.env == "local" else "https://www.avaliasolar.com.br")
        try:
            return inspect_metadata(base, path)
        except ValueError as exc:
            raise AvaliaValidationError(str(exc)) from exc

    def seo_verify_live_urls(self) -> Dict[str, Any]:
        endpoints = [
            "/api/v1/companies",
            "/api/v1/categories",
            "/api/v1/plans",
            "/api/v1/badges",
        ]
        results = []
        for ep in endpoints:
            res = self.check_http_endpoint(ep, timeout=6.0)
            results.append({"endpoint": ep, **res})
        all_ok = all(r.get("ok") for r in results)
        return {
            "all_endpoints_healthy": all_ok,
            "checked_count": len(results),
            "endpoints": results,
        }

    # -------------------------------------------------------------------------
    # 16. WAVE 8 COMMANDS (#87 to #96) — DEEP CURATION FOR ALL FAQS, CATEGORIES & ARTICLES
    # -------------------------------------------------------------------------
    def content_curate_company_faqs(
        self,
        reason: str,
        company_id: Optional[int] = None,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        comp_filter = f"AND cf.company_id = {int(company_id)}" if company_id else ""
        sql = f"""
        WITH ranked_faqs AS (
          SELECT cf.id, cf.company_id, c.name AS company_name,
                 cf.question, cf.answer, cf.status,
                 ROW_NUMBER() OVER (
                   PARTITION BY cf.company_id, LOWER(TRIM(cf.question))
                   ORDER BY cf.id DESC
                 ) AS dup_rn
          FROM company_faqs cf
          LEFT JOIN companies c ON c.id = cf.company_id
          WHERE cf.status = 'published' {comp_filter}
        )
        SELECT COALESCE(json_agg(row_to_json(ranked_faqs) ORDER BY id ASC), '[]'::json)::text FROM ranked_faqs;
        """
        rows = self.run_sql_json(sql)
        untrimmed_ids: List[int] = []
        duplicate_faqs: List[Dict[str, Any]] = []
        short_malformed_faqs: List[Dict[str, Any]] = []

        for r in rows:
            fid = int(r["id"])
            q = str(r.get("question") or "")
            a = str(r.get("answer") or "")
            cname = r.get("company_name") or "nossa empresa"

            if q != q.strip() or a != a.strip():
                untrimmed_ids.append(fid)
            if int(r.get("dup_rn") or 1) > 1:
                duplicate_faqs.append({
                    "id": fid,
                    "company_id": r["company_id"],
                    "company_name": cname,
                    "question": q.strip(),
                })
            elif len(q.strip()) < 18 or not q.strip().endswith("?"):
                topic = q.strip().rstrip("?.!")
                expanded = f"Como funciona {topic.lower()} de energia solar com a {cname}?"
                short_malformed_faqs.append({
                    "id": fid,
                    "company_id": r["company_id"],
                    "company_name": cname,
                    "before_question": q,
                    "after_question": expanded,
                })

        preview = {
            "action": "content.curate-company-faqs",
            "company_filter": company_id,
            "evaluated_published_faqs": len(rows),
            "untrimmed_faqs_count": len(untrimmed_ids),
            "duplicate_faqs_to_archive_count": len(duplicate_faqs),
            "malformed_short_questions_to_expand_count": len(short_malformed_faqs),
            "duplicate_faqs": duplicate_faqs,
            "malformed_short_questions": short_malformed_faqs,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or (not untrimmed_ids and not duplicate_faqs and not short_malformed_faqs):
            return preview

        stmts = ["BEGIN;"]
        if untrimmed_ids:
            u_list = ", ".join(str(i) for i in untrimmed_ids)
            stmts.append(f"UPDATE company_faqs SET question = TRIM(question), answer = TRIM(answer), updated_at = NOW() WHERE id IN ({u_list});")
        if duplicate_faqs:
            d_list = ", ".join(str(d["id"]) for d in duplicate_faqs)
            stmts.append(f"DELETE FROM company_faqs WHERE id IN ({d_list});")
        for mf in short_malformed_faqs:
            stmts.append(
                f"UPDATE company_faqs SET question = {sql_literal(mf['after_question'])}, updated_at = NOW() WHERE id = {mf['id']};"
            )
        stmts.append("COMMIT;")
        stmts.append("SELECT json_build_object('curated_company_faqs', true)::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def content_generate_company_faqs(
        self,
        reason: str,
        company_id: Optional[int] = None,
        only_pro_or_verified: bool = True,
        limit: int = 15,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        comp_filter = f"AND c.id = {int(company_id)}" if company_id else ""
        tier_filter = "AND (COALESCE(p.price, 0) > 0 OR COALESCE(c.verified, FALSE) = TRUE)" if (only_pro_or_verified and not company_id) else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT c.id, c.name, c.city, c.state, c.verified,
                 COALESCE(p.name, 'Free') AS plan_name
          FROM companies c
          LEFT JOIN plans p ON p.id = c.plan_id
          WHERE c.status = 'active'
            AND NOT EXISTS (SELECT 1 FROM company_faqs cf WHERE cf.company_id = c.id)
            {comp_filter}
            {tier_filter}
          ORDER BY COALESCE(p.price, 0) DESC, c.verified DESC, c.id ASC
          LIMIT {int(limit)}
        ) t;
        """
        targets = self.run_sql_json(sql)
        preview = {
            "action": "content.generate-company-faqs",
            "companies_without_faqs_count": len(targets),
            "faqs_per_company": 4,
            "total_faqs_to_generate": len(targets) * 4,
            "target_companies": targets,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not targets:
            return preview

        stmts = ["BEGIN;"]
        for comp in targets:
            cid = int(comp["id"])
            cname = comp["name"]
            loc = f"{comp.get('city') or 'sua cidade'}/{comp.get('state') or 'BR'}"
            qas = [
                (
                    1,
                    f"Quais soluções de energia solar a {cname} oferece em {loc}?",
                    f"A {cname} atua com projetos fotovoltaicos residenciais, comerciais e industriais em {loc}, utilizando equipamentos homologados pelo INMETRO e engenharia própria.",
                ),
                (
                    2,
                    f"A {cname} realiza a homologação completa do sistema solar junto à concessionária de energia?",
                    f"Sim. A equipe de engenharia da {cname} cuida de todo o processo de projeto, ART, vistoria e homologação junto à distribuidora local até a troca para o medidor bidirecional.",
                ),
                (
                    3,
                    f"Quais são as opções de garantia e suporte técnico oferecidas pela {cname}?",
                    f"A {cname} oferece garantia de instalação e suporte pós-venda dedicado, além das garantias oficiais de fábrica de até 25 anos de performance nos módulos e 10 anos nos inversores.",
                ),
                (
                    4,
                    f"Como solicitar um orçamento e simulação de economia solar com a {cname}?",
                    f"Você pode solicitar uma simulação personalizada diretamente pelo perfil verificado da {cname} no Avalia Solar informando seu consumo médio mensal em kWh ou valor da conta de luz.",
                ),
            ]
            for pos, q, a in qas:
                stmts.append(
                    f"INSERT INTO company_faqs (company_id, question, answer, position, status, views_count, helpful_yes, helpful_no, created_at, updated_at) "
                    f"VALUES ({cid}, {sql_literal(q)}, {sql_literal(a)}, {pos}, 'published', 0, 0, 0, NOW(), NOW());"
                )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('generated_company_faqs', {len(targets) * 4})::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def content_moderate_faq(
        self,
        faq_type: str,
        faq_id: int,
        action: str,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        if faq_type not in ("global", "company"):
            raise AvaliaValidationError("Tipo de FAQ inválido. Use 'global' ou 'company'.")
        if action not in ("publish", "archive"):
            raise AvaliaValidationError("Ação inválida. Use 'publish' ou 'archive'.")

        table = "faqs" if faq_type == "global" else "company_faqs"
        row = self.run_sql_json(f"SELECT COALESCE(row_to_json(t), '{{}}'::json)::text FROM (SELECT * FROM {table} WHERE id = {int(faq_id)}) t;")
        if not row or "id" not in row:
            raise AvaliaValidationError(f"FAQ ({faq_type}) ID {faq_id} não encontrada.")

        preview = {
            "action": "content.moderate-faq",
            "faq_type": faq_type,
            "faq_id": int(faq_id),
            "question": row.get("question"),
            "moderation_action": action,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        if faq_type == "global":
            active_val = "TRUE" if action == "publish" else "FALSE"
            sql = f"BEGIN; UPDATE faqs SET active = {active_val}, updated_at = NOW() WHERE id = {int(faq_id)}; COMMIT; SELECT json_build_object('updated', {int(faq_id)})::text;"
        else:
            st_val = "'published'" if action == "publish" else "'archived'"
            sql = f"BEGIN; UPDATE company_faqs SET status = {st_val}, updated_at = NOW() WHERE id = {int(faq_id)}; COMMIT; SELECT json_build_object('updated', {int(faq_id)})::text;"
        self.run_sql_json(sql)
        return preview

    def category_audit_tree(self) -> Dict[str, Any]:
        sql = """
        WITH cat_stats AS (
          SELECT cat.id, cat.name, cat.seo_url, cat.parent_id, cat.status, cat.featured,
                 cat.short_description, cat.description, cat.seo_title, cat.seo_description,
                 cat.companies_count AS cached_companies_count,
                 COUNT(c.id) FILTER (WHERE c.status = 'active') AS actual_active_companies,
                 (SELECT COUNT(*) FROM categories ch WHERE ch.parent_id = cat.id) AS children_count
          FROM categories cat
          LEFT JOIN categories_companies cc ON cc.category_id = cat.id
          LEFT JOIN companies c ON c.id = cc.company_id
          GROUP BY cat.id
        )
        SELECT json_build_object(
          'summary', (
            SELECT row_to_json(s) FROM (
              SELECT COUNT(*) AS total_categories,
                     COUNT(*) FILTER (WHERE status = 'active') AS active_categories,
                     COUNT(*) FILTER (WHERE parent_id IS NULL) AS root_categories,
                     COUNT(*) FILTER (WHERE parent_id IS NOT NULL) AS child_categories,
                     COUNT(*) FILTER (WHERE featured = TRUE) AS featured_categories,
                     COUNT(*) FILTER (WHERE status = 'active' AND actual_active_companies = 0 AND children_count = 0) AS empty_leaf_categories,
                     COUNT(*) FILTER (WHERE status = 'active' AND (description IS NULL OR TRIM(description) = '' OR short_description IS NULL OR TRIM(short_description) = '')) AS missing_descriptions_count
              FROM cat_stats
            ) s
          ),
          'top_categories', COALESCE((
            SELECT json_agg(row_to_json(tc)) FROM (
              SELECT id, name, seo_url, parent_id, featured, actual_active_companies, children_count
              FROM cat_stats
              WHERE status = 'active'
              ORDER BY actual_active_companies DESC, children_count DESC, id ASC
              LIMIT 20
            ) tc
          ), '[]'::json),
          'empty_leaf_categories', COALESCE((
            SELECT json_agg(row_to_json(ec)) FROM (
              SELECT id, name, seo_url, parent_id
              FROM cat_stats
              WHERE status = 'active' AND actual_active_companies = 0 AND children_count = 0
              ORDER BY id ASC
              LIMIT 25
            ) ec
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def category_curate_hierarchy(
        self,
        reason: str,
        deactivate_empty: bool = False,
        fill_descriptions: bool = True,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = """
        WITH cat_stats AS (
          SELECT cat.id, cat.name, cat.seo_url, cat.parent_id, cat.status,
                 cat.short_description, cat.description, cat.seo_title, cat.seo_description,
                 COUNT(c.id) FILTER (WHERE c.status = 'active') AS actual_active_companies,
                 (SELECT COUNT(*) FROM categories ch WHERE ch.parent_id = cat.id) AS children_count
          FROM categories cat
          LEFT JOIN categories_companies cc ON cc.category_id = cat.id
          LEFT JOIN companies c ON c.id = cc.company_id
          WHERE cat.status = 'active'
          GROUP BY cat.id
        )
        SELECT json_build_object(
          'missing_descriptions', COALESCE((
            SELECT json_agg(row_to_json(md)) FROM (
              SELECT id, name, seo_url, actual_active_companies
              FROM cat_stats
              WHERE description IS NULL OR TRIM(description) = ''
                 OR short_description IS NULL OR TRIM(short_description) = ''
                 OR seo_title IS NULL OR TRIM(seo_title) = ''
                 OR seo_description IS NULL OR TRIM(seo_description) = ''
              ORDER BY actual_active_companies DESC, id ASC
            ) md
          ), '[]'::json),
          'empty_leaves', COALESCE((
            SELECT json_agg(row_to_json(el)) FROM (
              SELECT id, name, seo_url
              FROM cat_stats
              WHERE actual_active_companies = 0 AND children_count = 0
              ORDER BY id ASC
            ) el
          ), '[]'::json)
        )::text;
        """
        info = self.run_sql_json(sql)
        missing_desc = info.get("missing_descriptions", []) if fill_descriptions else []
        empty_leaves = info.get("empty_leaves", []) if deactivate_empty else []

        preview = {
            "action": "category.curate-hierarchy",
            "fill_descriptions": fill_descriptions,
            "deactivate_empty": deactivate_empty,
            "categories_to_enrich_count": len(missing_desc),
            "empty_categories_to_deactivate_count": len(empty_leaves),
            "sample_categories_to_enrich": missing_desc[:15],
            "sample_empty_to_deactivate": empty_leaves[:15],
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or (not missing_desc and not empty_leaves):
            return preview

        stmts = ["BEGIN;"]
        if fill_descriptions and missing_desc:
            stmts.append("""
            UPDATE categories
            SET short_description = COALESCE(NULLIF(TRIM(short_description), ''), CONCAT('Encontre as melhores empresas e soluções verificadas de ', name, ' no Avalia Solar.')),
                description = COALESCE(NULLIF(TRIM(description), ''), CONCAT('Catálogo completo de ', name, ' no Brasil: compare integradoras verificadas, avaliações reais, preços em R$/kWp e solicite orçamento grátis no Avalia Solar.')),
                seo_title = COALESCE(NULLIF(TRIM(seo_title), ''), CONCAT(name, ' — Empresas Verificadas, Preços e Avaliações | Avalia Solar')),
                seo_description = COALESCE(NULLIF(TRIM(seo_description), ''), CONCAT('Compare empresas de ', name, ' no Avalia Solar. Veja avaliações reais, portfólio de projetos e peça orçamento.')),
                editorial_status = COALESCE(NULLIF(TRIM(editorial_status), ''), 'published'),
                updated_at = NOW()
            WHERE status = 'active'
              AND (description IS NULL OR TRIM(description) = ''
                   OR short_description IS NULL OR TRIM(short_description) = ''
                   OR seo_title IS NULL OR TRIM(seo_title) = ''
                   OR seo_description IS NULL OR TRIM(seo_description) = '');
            """)
        if deactivate_empty and empty_leaves:
            e_ids = ", ".join(str(e["id"]) for e in empty_leaves)
            stmts.append(f"UPDATE categories SET status = 'inactive', updated_at = NOW() WHERE id IN ({e_ids});")
        stmts.append("COMMIT;")
        stmts.append("SELECT json_build_object('curated_categories', true)::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def category_merge(
        self,
        keep_id: int,
        drop_id: int,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        if int(keep_id) == int(drop_id):
            raise AvaliaValidationError("IDs --keep e --drop devem ser diferentes.")
        sql = f"""
        SELECT json_build_object(
          'keep', (SELECT row_to_json(k) FROM (SELECT id, name, seo_url, status, companies_count FROM categories WHERE id = {int(keep_id)}) k),
          'drop', (SELECT row_to_json(d) FROM (SELECT id, name, seo_url, status, companies_count FROM categories WHERE id = {int(drop_id)}) d),
          'companies_to_transfer', (SELECT COUNT(*) FROM categories_companies WHERE category_id = {int(drop_id)}),
          'articles_to_transfer', (SELECT COUNT(*) FROM articles WHERE category_id = {int(drop_id)}),
          'children_to_reparent', (SELECT COUNT(*) FROM categories WHERE parent_id = {int(drop_id)})
        )::text;
        """
        info = self.run_sql_json(sql)
        keep_cat = info.get("keep")
        drop_cat = info.get("drop")
        if not keep_cat:
            raise AvaliaValidationError(f"Categoria --keep ID {keep_id} não encontrada.")
        if not drop_cat:
            raise AvaliaValidationError(f"Categoria --drop ID {drop_id} não encontrada.")

        preview = {
            "action": "category.merge",
            "keep_category": keep_cat,
            "drop_category": drop_cat,
            "relations_to_transfer": {
                "companies": int(info.get("companies_to_transfer") or 0),
                "articles": int(info.get("articles_to_transfer") or 0),
                "child_categories": int(info.get("children_to_reparent") or 0),
            },
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        kid = int(keep_id)
        did = int(drop_id)
        mutate_sql = f"""
        BEGIN;
        INSERT INTO categories_companies (company_id, category_id)
        SELECT cc.company_id, {kid}
        FROM categories_companies cc
        WHERE cc.category_id = {did}
          AND NOT EXISTS (SELECT 1 FROM categories_companies e WHERE e.company_id = cc.company_id AND e.category_id = {kid});

        DELETE FROM categories_companies WHERE category_id = {did};
        UPDATE articles SET category_id = {kid}, updated_at = NOW() WHERE category_id = {did};
        UPDATE categories SET parent_id = {kid}, updated_at = NOW() WHERE parent_id = {did};
        UPDATE categories SET status = 'inactive', companies_count = 0, updated_at = NOW() WHERE id = {did};
        UPDATE categories
        SET companies_count = (
          SELECT COUNT(c.id) FROM categories_companies cc JOIN companies c ON c.id = cc.company_id
          WHERE cc.category_id = {kid} AND c.status = 'active'
        ), updated_at = NOW()
        WHERE id = {kid};
        COMMIT;
        SELECT json_build_object('merged_category_into', {kid})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def category_recommend_featured(
        self,
        reason: str,
        top_n: int = 6,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT cat.id, cat.name, cat.seo_url, COALESCE(cat.featured, FALSE) AS current_featured,
                 COUNT(c.id) FILTER (WHERE c.status = 'active') AS active_companies
          FROM categories cat
          LEFT JOIN categories_companies cc ON cc.category_id = cat.id
          LEFT JOIN companies c ON c.id = cc.company_id
          WHERE cat.status = 'active'
          GROUP BY cat.id
          HAVING COUNT(c.id) FILTER (WHERE c.status = 'active') > 0
          ORDER BY COUNT(c.id) FILTER (WHERE c.status = 'active') DESC, cat.id ASC
          LIMIT {int(top_n)}
        ) t;
        """
        top_cats = self.run_sql_json(sql)
        to_promote = [c for c in top_cats if not c.get("current_featured")]

        preview = {
            "action": "category.recommend-featured",
            "top_n": top_n,
            "recommended_featured_categories": top_cats,
            "newly_promoted_count": len(to_promote),
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not to_promote:
            return preview

        ids_sql = ", ".join(str(c["id"]) for c in top_cats)
        mutate_sql = f"""
        BEGIN;
        UPDATE categories SET featured = TRUE, updated_at = NOW() WHERE id IN ({ids_sql});
        COMMIT;
        SELECT json_build_object('featured_count', {len(top_cats)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def content_audit_articles(self) -> Dict[str, Any]:
        sql = """
        SELECT json_build_object(
          'summary', (
            SELECT row_to_json(s) FROM (
              SELECT COUNT(*) AS total_articles,
                     COUNT(*) FILTER (WHERE status = 'published') AS published_articles,
                     COUNT(*) FILTER (WHERE status <> 'published') AS draft_articles,
                     COUNT(*) FILTER (WHERE category_id IS NULL) AS missing_category_count,
                     COUNT(*) FILTER (WHERE excerpt IS NULL OR TRIM(excerpt) = '') AS missing_excerpt_count,
                     COUNT(*) FILTER (WHERE seo_title IS NULL OR TRIM(seo_title) = '' OR meta_description IS NULL OR TRIM(meta_description) = '') AS missing_seo_count
              FROM articles
            ) s
          ),
          'articles', COALESCE((
            SELECT json_agg(row_to_json(a)) FROM (
              SELECT ar.id, ar.title, ar.slug, ar.status, ar.category_id,
                     cat.name AS category_name,
                     COALESCE(ar.featured, FALSE) AS featured,
                     COALESCE(ar.views_count, 0) AS views_count,
                     LENGTH(COALESCE(ar.content, '')) AS content_chars,
                     (ar.excerpt IS NOT NULL AND TRIM(ar.excerpt) <> '') AS has_excerpt,
                     (ar.seo_title IS NOT NULL AND TRIM(ar.seo_title) <> '') AS has_seo_title,
                     (ar.meta_description IS NOT NULL AND TRIM(ar.meta_description) <> '') AS has_meta_description,
                     ar.published_at
              FROM articles ar
              LEFT JOIN categories cat ON cat.id = ar.category_id
              ORDER BY ar.id DESC
            ) a
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def content_curate_articles(
        self,
        reason: str,
        default_category_id: int = 70,
        publish_drafts: bool = True,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        audit = self.content_audit_articles()
        articles = audit.get("articles", [])
        to_curate = [
            a for a in articles
            if a.get("category_id") is None
            or not a.get("has_excerpt")
            or not a.get("has_seo_title")
            or not a.get("has_meta_description")
            or (publish_drafts and a.get("status") != "published")
        ]

        preview = {
            "action": "content.curate-articles",
            "default_category_id": default_category_id,
            "publish_drafts": publish_drafts,
            "articles_evaluated": len(articles),
            "articles_to_curate_count": len(to_curate),
            "articles_to_curate": to_curate,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not to_curate:
            return preview

        pub_clause = ", status = 'published', published_at = COALESCE(published_at, NOW())" if publish_drafts else ""
        mutate_sql = f"""
        BEGIN;
        UPDATE articles
        SET category_id = COALESCE(category_id, {int(default_category_id)}),
            excerpt = COALESCE(NULLIF(TRIM(excerpt), ''), CONCAT(title, ' — Guia completo e atualizado no Avalia Solar.')),
            meta_title = COALESCE(NULLIF(TRIM(meta_title), ''), CONCAT(title, ' | Avalia Solar')),
            seo_title = COALESCE(NULLIF(TRIM(seo_title), ''), CONCAT(title, ' | Avalia Solar')),
            meta_description = COALESCE(NULLIF(TRIM(meta_description), ''), CONCAT('Leia sobre ', title, ' no Avalia Solar: comparativo técnico, economia na conta de luz e empresas verificadas.')),
            seo_description = COALESCE(NULLIF(TRIM(seo_description), ''), CONCAT('Leia sobre ', title, ' no Avalia Solar: comparativo técnico, economia na conta de luz e empresas verificadas.')),
            seo_keywords = COALESCE(NULLIF(TRIM(seo_keywords), ''), 'energia solar, painel solar, avalia solar, economia de energia, fotovoltaico')
            {pub_clause},
            updated_at = NOW();
        COMMIT;
        SELECT json_build_object('curated_articles', {len(to_curate)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def content_seed_regional_articles(
        self,
        reason: str,
        category_id: int = 70,
        limit: int = 5,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        regional_guides = [
            {
                "city": "São Paulo",
                "state": "SP",
                "utility": "Enel SP e CPFL",
                "slug": "guia-energia-solar-em-sao-paulo-sp-2026",
                "title": "Energia Solar em São Paulo (SP) em 2026: Preços, Payback e Melhores Empresas",
            },
            {
                "city": "Cuiabá",
                "state": "MT",
                "utility": "Energisa MT",
                "slug": "guia-energia-solar-em-cuiaba-mt-2026",
                "title": "Energia Solar em Cuiabá (MT): Quanto Custa e Como Economizar até 90% na Energisa",
            },
            {
                "city": "Belo Horizonte",
                "state": "MG",
                "utility": "Cemig",
                "slug": "guia-energia-solar-em-belo-horizonte-mg-2026",
                "title": "Energia Solar em Belo Horizonte (MG): Guia Completo de Homologação Cemig e Preços",
            },
            {
                "city": "Rio de Janeiro",
                "state": "RJ",
                "utility": "Light e Enel RJ",
                "slug": "guia-energia-solar-no-rio-de-janeiro-rj-2026",
                "title": "Energia Solar no Rio de Janeiro (RJ): Retorno do Investimento e Integradoras Verificadas",
            },
            {
                "city": "Goiânia",
                "state": "GO",
                "utility": "Equatorial GO",
                "slug": "guia-energia-solar-em-goiania-go-2026",
                "title": "Energia Solar em Goiânia (GO): Financiamento, Irradiação Solar e Empresas Homologadas",
            },
        ][:int(limit)]

        existing_slugs = set(self.run_sql_json("SELECT COALESCE(json_agg(slug), '[]'::json)::text FROM articles;"))
        to_seed = [g for g in regional_guides if g["slug"] not in existing_slugs]

        preview = {
            "action": "content.seed-regional-articles",
            "category_id": category_id,
            "articles_to_seed_count": len(to_seed),
            "articles_to_seed": to_seed,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not to_seed:
            return preview

        stmts = ["BEGIN;"]
        for g in to_seed:
            excerpt = f"Descubra quanto custa instalar energia solar em {g['city']}/{g['state']}, tempo de retorno com a {g['utility']} e como comparar integradoras verificadas."
            content = (
                f"## Vale a pena instalar energia solar em {g['city']} ({g['state']}) em 2026?\n\n"
                f"Sim! A região de **{g['city']}/{g['state']}** possui excelente índice de irradiação solar e tarifas residenciais/comerciais da **{g['utility']}** que tornam o retorno sobre o investimento (payback) um dos mais rápidos do Brasil (entre 2,8 e 3,6 anos).\n\n"
                f"### Como escolher uma integradora confiável em {g['city']}\n"
                f"No **Avalia Solar**, você compara gratuitamente as empresas homologadas em {g['city']}/{g['state']}, verifica o Trust Score, avaliações reais e solicita orçamento direto pelo WhatsApp."
            )
            kw_str = f"energia solar {g['city']}, empresas solares {g['state']}, {g['utility']}"
            stmts.append(
                f"INSERT INTO articles (title, slug, excerpt, content, category_id, status, featured, views_count, meta_title, meta_description, seo_title, seo_description, seo_keywords, published_at, created_at, updated_at) "
                f"VALUES ({sql_literal(g['title'])}, {sql_literal(g['slug'])}, {sql_literal(excerpt)}, {sql_literal(content)}, "
                f"{int(category_id)}, 'published', TRUE, 0, {sql_literal(g['title'])}, {sql_literal(excerpt)}, "
                f"{sql_literal(g['title'])}, {sql_literal(excerpt)}, {sql_literal(kw_str)}, "
                f"NOW(), NOW(), NOW());"
            )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('seeded_regional_articles', {len(to_seed)})::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    # -------------------------------------------------------------------------
    # 17. WAVE 9 COMMANDS (#97 to #100) — CATEGORY FAQS (category_faqs) AUDIT, CURATION & CRUD
    # -------------------------------------------------------------------------
    def category_faqs_audit(self, category_id: Optional[int] = None) -> Dict[str, Any]:
        cat_filter = f"WHERE cf.category_id = {int(category_id)}" if category_id else ""
        sql = f"""
        SELECT json_build_object(
          'total_category_faqs', (SELECT COUNT(*) FROM category_faqs cf {cat_filter}),
          'published_category_faqs', (
            SELECT COUNT(*) FROM category_faqs cf
            WHERE cf.status = 'published' {f"AND cf.category_id = {int(category_id)}" if category_id else ""}
          ),
          'categories_with_faqs_count', (SELECT COUNT(DISTINCT category_id) FROM category_faqs),
          'by_category', COALESCE((
            SELECT json_agg(row_to_json(bc)) FROM (
              SELECT cf.category_id, cat.name AS category_name, cat.seo_url,
                     COUNT(cf.id) AS faqs_count,
                     COUNT(cf.id) FILTER (WHERE cf.status = 'published') AS published_count
              FROM category_faqs cf
              LEFT JOIN categories cat ON cat.id = cf.category_id
              {cat_filter}
              GROUP BY cf.category_id, cat.name, cat.seo_url
              ORDER BY faqs_count DESC, cf.category_id ASC
            ) bc
          ), '[]'::json),
          'top_categories_missing_faqs', COALESCE((
            SELECT json_agg(row_to_json(mc)) FROM (
              SELECT cat.id, cat.name, cat.seo_url,
                     COUNT(c.id) FILTER (WHERE c.status = 'active') AS active_companies
              FROM categories cat
              LEFT JOIN categories_companies cc ON cc.category_id = cat.id
              LEFT JOIN companies c ON c.id = cc.company_id
              WHERE cat.status = 'active'
                AND NOT EXISTS (SELECT 1 FROM category_faqs cf WHERE cf.category_id = cat.id)
              GROUP BY cat.id
              HAVING COUNT(c.id) FILTER (WHERE c.status = 'active') > 0
              ORDER BY COUNT(c.id) FILTER (WHERE c.status = 'active') DESC, cat.id ASC
              LIMIT 15
            ) mc
          ), '[]'::json),
          'anomalies', json_build_object(
            'untrimmed_or_broken_start', COALESCE((
              SELECT json_agg(row_to_json(ub)) FROM (
                SELECT cf.id, cf.category_id, cat.name AS category_name, cf.question,
                       LEFT(cf.answer, 90) AS answer_preview
                FROM category_faqs cf
                LEFT JOIN categories cat ON cat.id = cf.category_id
                WHERE cf.question <> TRIM(cf.question)
                   OR cf.answer <> TRIM(cf.answer)
                   OR LEFT(TRIM(cf.answer), 1) ~ '^[a-z]'
                ORDER BY cf.id ASC
              ) ub
            ), '[]'::json),
            'duplicate_questions', COALESCE((
              SELECT json_agg(row_to_json(dq)) FROM (
                SELECT cf.category_id, cat.name AS category_name,
                       LOWER(TRIM(cf.question)) AS norm_question,
                       COUNT(*) AS count,
                       json_agg(cf.id ORDER BY cf.id ASC) AS faq_ids
                FROM category_faqs cf
                LEFT JOIN categories cat ON cat.id = cf.category_id
                GROUP BY cf.category_id, cat.name, LOWER(TRIM(cf.question))
                HAVING COUNT(*) > 1
              ) dq
            ), '[]'::json)
          )
        )::text;
        """
        return self.run_sql_json(sql)

    def category_curate_faqs(
        self,
        reason: str,
        category_id: Optional[int] = None,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        cat_filter = f"AND cf.category_id = {int(category_id)}" if category_id else ""
        sql = f"""
        WITH ranked AS (
          SELECT cf.id, cf.category_id, cat.name AS category_name,
                 cf.question, cf.answer, cf.position, cf.status,
                 ROW_NUMBER() OVER (
                   PARTITION BY cf.category_id, LOWER(TRIM(cf.question))
                   ORDER BY cf.id ASC
                 ) AS dup_rn
          FROM category_faqs cf
          LEFT JOIN categories cat ON cat.id = cf.category_id
          WHERE 1=1 {cat_filter}
        )
        SELECT COALESCE(json_agg(row_to_json(ranked) ORDER BY id ASC), '[]'::json)::text FROM ranked;
        """
        rows = self.run_sql_json(sql)
        text_fixes: List[Dict[str, Any]] = []
        duplicates_to_delete: List[Dict[str, Any]] = []

        for r in rows:
            fid = int(r["id"])
            q = str(r.get("question") or "")
            a = str(r.get("answer") or "")
            if int(r.get("dup_rn") or 1) > 1:
                duplicates_to_delete.append({
                    "id": fid,
                    "category_id": r["category_id"],
                    "category_name": r.get("category_name"),
                    "question": q.strip(),
                })
                continue

            new_q = q.strip()
            new_a = a.strip()
            if new_a.startswith("o ambiente em que"):
                new_a = "É " + new_a
            elif new_a and new_a[0].islower():
                new_a = new_a[0].upper() + new_a[1:]

            if new_q != q or new_a != a:
                text_fixes.append({
                    "id": fid,
                    "category_id": r["category_id"],
                    "category_name": r.get("category_name"),
                    "before_question": q,
                    "after_question": new_q,
                    "before_answer_start": a[:60],
                    "after_answer_start": new_a[:60],
                })

        preview = {
            "action": "category.curate-faqs",
            "category_filter": category_id,
            "evaluated_faqs_count": len(rows),
            "text_fixes_count": len(text_fixes),
            "duplicates_to_remove_count": len(duplicates_to_delete),
            "reindex_positions": True,
            "text_fixes": text_fixes,
            "duplicates_to_remove": duplicates_to_delete,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        stmts = ["BEGIN;"]
        for tf in text_fixes:
            row_match = next(x for x in rows if int(x["id"]) == tf["id"])
            full_a = str(row_match.get("answer") or "").strip()
            if full_a.startswith("o ambiente em que"):
                full_a = "É " + full_a
            elif full_a and full_a[0].islower():
                full_a = full_a[0].upper() + full_a[1:]
            stmts.append(
                f"UPDATE category_faqs SET question = {sql_literal(tf['after_question'])}, "
                f"answer = {sql_literal(full_a)}, updated_at = NOW() WHERE id = {tf['id']};"
            )
        if duplicates_to_delete:
            d_ids = ", ".join(str(d["id"]) for d in duplicates_to_delete)
            stmts.append(f"DELETE FROM category_faqs WHERE id IN ({d_ids});")

        pos_where = f"WHERE category_id = {int(category_id)}" if category_id else ""
        stmts.append(f"""
        WITH ordered AS (
          SELECT id, ROW_NUMBER() OVER (PARTITION BY category_id ORDER BY position ASC, id ASC) AS new_pos
          FROM category_faqs {pos_where}
        )
        UPDATE category_faqs cf
        SET position = ordered.new_pos, updated_at = NOW()
        FROM ordered
        WHERE cf.id = ordered.id AND cf.position <> ordered.new_pos;
        """)
        stmts.append("COMMIT;")
        stmts.append("SELECT json_build_object('curated_category_faqs', true)::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def category_generate_faqs(
        self,
        reason: str,
        category_id: Optional[int] = None,
        limit: int = 10,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        cat_filter = f"AND cat.id = {int(category_id)}" if category_id else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT cat.id, cat.name, cat.seo_url,
                 COUNT(c.id) FILTER (WHERE c.status = 'active') AS active_companies
          FROM categories cat
          LEFT JOIN categories_companies cc ON cc.category_id = cat.id
          LEFT JOIN companies c ON c.id = cc.company_id
          WHERE cat.status = 'active'
            AND NOT EXISTS (SELECT 1 FROM category_faqs cf WHERE cf.category_id = cat.id)
            {cat_filter}
          GROUP BY cat.id
          HAVING COUNT(c.id) FILTER (WHERE c.status = 'active') > 0 OR { "TRUE" if category_id else "FALSE" }
          ORDER BY COUNT(c.id) FILTER (WHERE c.status = 'active') DESC, cat.id ASC
          LIMIT {int(limit)}
        ) t;
        """
        targets = self.run_sql_json(sql)
        bespoke_faq_bank: Dict[int, List[Tuple[str, str]]] = {
            70: [
                ("Como funciona a energia solar fotovoltaica conectada à rede (on-grid)?", "Os painéis solares convertem a luz do sol em corrente contínua e o inversor a transforma em corrente alternada sincronizada com a concessionária. O excedente injetado na rede gera créditos de energia válidos por 60 meses."),
                ("Quanto custa instalar energia solar em 2026 e qual o payback médio?", "Sistemas residenciais partem de R$ 12.500 a R$ 18.900 (4 a 6 kWp) e sistemas comerciais/industriais têm custo por kWp ainda menor, com retorno do investimento (payback) médio entre 2,5 e 3,8 anos."),
                ("Como a Lei 14.300 (Marco Legal da Geração Distribuída) impacta a economia?", "Mesmo com a cobrança gradual do Fio B sobre a energia injetada, o autoconsumo simultâneo é 100% isento e a queda no preço dos equipamentos manteve a rentabilidade acima de 28% ao ano."),
                ("Como comparar e escolher uma empresa de energia solar no Avalia Solar?", "No Avalia Solar você compara gratuitamente integradoras verificadas na sua cidade, analisa o Trust Score, avaliações reais de clientes, marcas utilizadas e solicita até 3 orçamentos sem compromisso."),
            ],
            71: [
                ("O que faz um instalador/integrador de energia solar homologado?", "O integrador realiza o dimensionamento técnico, projeto elétrico com ART assinada por engenheiro no CREA, fornecimento dos kits, instalação física no telhado ou solo e homologação completa junto à concessionária."),
                ("Quais certificações exigir ao contratar um instalador de energia solar?", "Verifique o registro ativo da empresa e do engenheiro responsável no CREA/CFT, certificação NR-10 e NR-35 da equipe de instalação em altura e uso de módulos/inversores com selo INMETRO."),
                ("Qual a diferença entre garantia de instalação e garantia dos equipamentos?", "A garantia de serviço e vedação do telhado é fornecida pelo instalador (geralmente 1 a 5 anos), enquanto os fabricantes oferecem 10 anos nos inversores e 25 anos de performance nos módulos solares."),
                ("Quanto tempo leva a instalação e homologação de um sistema solar?", "A instalação física em residências leva de 1 a 3 dias úteis, e o prazo regulamentar da ANEEL para vistoria e troca do medidor bidirecional pela distribuidora é de até 30 dias após o protocolo."),
            ],
            72: [
                ("Qual o tamanho ideal de sistema solar residencial para minha conta de luz?", "Para faturas de R$ 350 a R$ 500/mês (400 a 550 kWh), um kit de 4,0 a 5,5 kWp com 8 a 10 painéis de 550W+ ocupa cerca de 22 m² de telhado e reduz a conta em até 90%."),
                ("Qualquer tipo de telhado residencial suporta painéis solares?", "Sim. Existem estruturas de alumínio anodizado e inox específicas para telhados cerâmicos, fibrocimento, metálicos, shingle e lajes impermeabilizadas, com peso adicional de apenas ~12 kg/m²."),
                ("Posso abater a conta de luz de outra casa ou apartamento do mesmo titular?", "Sim! Pela modalidade de Autoconsumo Remoto da ANEEL, o excedente gerado na sua residência ou casa de campo pode abater a fatura de outro imóvel de mesmo CPF/CNPJ na área da mesma concessionária."),
                ("O sistema residencial valoriza o imóvel e funciona com carro elétrico?", "Sim. Estudos apontam valorização imobiliária de 4% a 8%, e o sistema pode ser dimensionado com folga para abastecer um carregador residencial (Wallbox) para veículo elétrico."),
            ],
            73: [
                ("Quais as vantagens da energia solar para comércios e indústrias?", "Empresas consomem grande parte da energia durante o horário comercial (9h às 17h), aproveitando o autoconsumo instantâneo sem incidência de Fio B e obtendo payback acelerado de 2,0 a 3,2 anos."),
                ("Como funciona para empresas atendidas em Média Tensão (Grupo A / Demanda Contratada)?", "No Grupo A, o projeto é dimensionado considerando a tarifa horossazonal (Ponta e Fora Ponta) e o fator de ajuste entre tarifas, podendo ser combinado com armazenamento em baterias (BESS) para peak shaving."),
                ("Condomínios e galerias comerciais podem compartilhar a geração solar?", "Sim, através da Geração Compartilhada (consórcio ou cooperativa) ou Empreendimento com Múltiplas Unidades Consumidoras (EMUC), abatendo tanto a energia das áreas comuns quanto das salas/lojas."),
                ("Quais linhas de financiamento PJ existem para energia solar empresarial?", "Empresas contam com BNDES Finame, FCO/FNE/FNO, Proger e linhas bancárias verdes com carência de até 6 meses e prazos de 60 a 96 meses, permitindo fluxo de caixa positivo desde o primeiro mês."),
            ],
            74: [
                ("Quais aplicações do agronegócio mais economizam com energia solar rural?", "Pivôs de irrigação, bombeamento solar de água, aviários, suinocultura, resfriadores de leite, silos de secagem de grãos e agroindústrias reduzem em até 90% o custo energético da propriedade."),
                ("Quais linhas de crédito rural financiam energia solar com juros subsidiados?", "Produtores rurais podem acessar o Pronaf Eco / Mais Alimentos, Pronamp, Inovagro e FCO/FNE/FNO Rural com taxas prefixadas reduzidas e parcelas anuais alinhadas ao ciclo da safra."),
                ("É possível instalar bombeamento solar em áreas rurais sem rede elétrica?", "Sim. Sistemas off-grid com inversores de bombeamento solar (drive solar) acionam bombas submersas ou de superfície diretamente com a luz do sol, armazenando água em reservatórios elevados sem precisar de baterias."),
                ("Usinas solares de solo na fazenda exigem licenciamento ambiental?", "Para micro e minigeração distribuída em áreas rurais já antropizadas, a maioria dos estados oferece dispensa ou licenciamento simplificado, exigindo apenas reserva de área cercada e estudo de conexão."),
            ],
            81: [
                ("Como funciona o financiamento de energia solar sem entrada?", "Os principais bancos e fintechs solares financiam até 100% dos equipamentos e da mão de obra de instalação, liberando o pagamento diretamente ao integrador após a entrega e confirmação do cliente."),
                ("Qual a taxa de juros média e o prazo do financiamento solar em 2026?", "As taxas variam conforme o score de crédito e modalidade (PF, PJ ou Rural), partindo de 1,29% a 1,89% ao mês em prazos de 24 a 84 meses, com carência de até 90 ou 120 dias para a primeira parcela."),
                ("Vale a pena financiar se eu não tiver o valor à vista?", "Sim. Como a carência cobre o prazo de instalação e homologação, quando a primeira prestação vence você já está economizando na conta de luz, trocando um gasto vitalício por um patrimônio próprio."),
                ("Quais documentos são necessários para aprovar o financiamento solar?", "Para Pessoa Física: RG/CNH, comprovante de renda e última conta de luz. Para Pessoa Jurídica: CNPJ, contrato social, faturamento dos últimos 12 meses e fatura de energia da empresa."),
            ],
        }

        generated_plan: List[Dict[str, Any]] = []
        for cat in targets:
            cid = int(cat["id"])
            cname = cat["name"]
            qas = bespoke_faq_bank.get(cid) or [
                (f"O que é e como funciona a categoria de {cname}?", f"A categoria {cname} reúne empresas, equipamentos e integradoras homologadas no Brasil para projetos de energia limpa, eficiência energética e redução de custos."),
                (f"Quanto custa contratar soluções de {cname} em 2026?", f"Os valores variam conforme o porte do projeto residencial, comercial ou industrial. No Avalia Solar você compara orçamentos gratuitos de empresas verificadas em {cname}."),
                (f"Quais garantias e certificações exigir em {cname}?", f"Verifique sempre a homologação técnica, registro no CREA/INMETRO, histórico de projetos entregues e avaliações reais de clientes no Avalia Solar."),
                (f"Como escolher a melhor empresa de {cname} na minha região?", f"Utilize os filtros por estado e cidade no Avalia Solar, compare o Trust Score e solicite atendimento direto pelo WhatsApp das empresas verificadas."),
            ]
            generated_plan.append({
                "category_id": cid,
                "category_name": cname,
                "seo_url": cat.get("seo_url"),
                "active_companies": cat.get("active_companies", 0),
                "faqs_count": len(qas),
                "questions": [q for q, _a in qas],
                "_qas": qas,
            })

        preview = {
            "action": "category.generate-faqs",
            "categories_to_populate_count": len(generated_plan),
            "total_faqs_to_insert": sum(g["faqs_count"] for g in generated_plan),
            "categories": [
                {k: v for k, v in g.items() if k != "_qas"}
                for g in generated_plan
            ],
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not generated_plan:
            return preview

        stmts = ["BEGIN;"]
        for g in generated_plan:
            cid = g["category_id"]
            for idx, (q, a) in enumerate(g["_qas"], start=1):
                stmts.append(
                    f"INSERT INTO category_faqs (category_id, question, answer, position, status, created_at, updated_at) "
                    f"VALUES ({cid}, {sql_literal(q)}, {sql_literal(a)}, {idx}, 'published', NOW(), NOW());"
                )
        stmts.append("COMMIT;")
        stmts.append(f"SELECT json_build_object('inserted_category_faqs', {preview['total_faqs_to_insert']})::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def category_upsert_faq(
        self,
        category_id: int,
        question: str,
        answer: str,
        reason: str,
        faq_id: Optional[int] = None,
        status: str = "published",
        position: int = 1,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        if status not in ("published", "draft", "archived"):
            raise AvaliaValidationError("Status inválido. Use 'published', 'draft' ou 'archived'.")
        q_clean = (question or "").strip()
        a_clean = (answer or "").strip()
        if len(q_clean) < 10 or len(a_clean) < 10:
            raise AvaliaValidationError("Pergunta e resposta devem ter pelo menos 10 caracteres.")

        cat = self.run_sql_json(f"SELECT COALESCE(row_to_json(c), '{{}}'::json)::text FROM (SELECT id, name, seo_url FROM categories WHERE id = {int(category_id)}) c;")
        if not cat or "id" not in cat:
            raise AvaliaValidationError(f"Categoria ID {category_id} não encontrada.")

        existing = None
        if faq_id is not None:
            existing = self.run_sql_json(f"SELECT COALESCE(row_to_json(cf), '{{}}'::json)::text FROM (SELECT * FROM category_faqs WHERE id = {int(faq_id)}) cf;")
            if not existing or "id" not in existing:
                raise AvaliaValidationError(f"CategoryFaq ID {faq_id} não encontrada.")

        preview = {
            "action": "category.upsert-faq",
            "operation": "update" if faq_id else "create",
            "faq_id": faq_id,
            "category_id": int(category_id),
            "category_name": cat["name"],
            "question": q_clean,
            "answer": a_clean,
            "status": status,
            "position": int(position),
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        if faq_id:
            sql = f"""
            BEGIN;
            UPDATE category_faqs
            SET category_id = {int(category_id)},
                question = {sql_literal(q_clean)},
                answer = {sql_literal(a_clean)},
                status = {sql_literal(status)},
                position = {int(position)},
                updated_at = NOW()
            WHERE id = {int(faq_id)};
            COMMIT;
            SELECT json_build_object('updated_faq_id', {int(faq_id)})::text;
            """
        else:
            sql = f"""
            BEGIN;
            INSERT INTO category_faqs (category_id, question, answer, status, position, created_at, updated_at)
            VALUES ({int(category_id)}, {sql_literal(q_clean)}, {sql_literal(a_clean)}, {sql_literal(status)}, {int(position)}, NOW(), NOW());
            COMMIT;
            SELECT json_build_object('created_for_category_id', {int(category_id)})::text;
            """
        self.run_sql_json(sql)
        return preview



    # -------------------------------------------------------------------------
    # 20. ACTIVEADMIN PARITY — COMPANIES, PRODUCTS & CATEGORIES (WAVE 10)
    # -------------------------------------------------------------------------

    def admin_companies_moderation_queue(
        self, limit: int = 50, state: Optional[str] = None
    ) -> Dict[str, Any]:
        """ActiveAdmin scope :pending_review equivalent for Companies."""
        where_conds = ["(moderation_status = 'pending_review' OR status = 'pending_review')"]
        if state:
            where_conds.append(f"UPPER(state) = {sql_literal(state.upper())}")
        where_clause = " AND ".join(where_conds)
        sql = f"""
        SELECT json_build_object(
            'pending_count', (SELECT count(*) FROM companies WHERE {where_clause}),
            'companies', COALESCE((
                SELECT json_agg(c) FROM (
                    SELECT 
                        id, name, slug, cnpj, state, city, segment, email, phone,
                        moderation_status, status, created_at,
                        (SELECT count(*) FROM company_access_requests WHERE company_id = companies.id AND status = 'pending') as pending_claims_count
                    FROM companies
                    WHERE {where_clause}
                    ORDER BY created_at ASC
                    LIMIT {int(limit)}
                ) c
            ), '[]'::json)
        );
        """
        return self.run_sql_json(sql)

    def admin_companies_moderate(
        self,
        company_id: int,
        action: str,
        reason: Optional[str] = None,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """ActiveAdmin member_action (:approve, :reject, :suspend) and batch_action (:ativar)."""
        valid_actions = ["approve", "reject", "suspend", "reinstate"]
        if action not in valid_actions:
            raise AvaliaBackendError(f"Ação de moderação inválida '{action}'. Válidas: {valid_actions}")

        cleaned_reason = reason.strip() if reason else None
        if action in ["reject", "suspend"]:
            if not cleaned_reason or len(cleaned_reason) < 10:
                raise AvaliaBackendError(f"Ação '{action}' exige justificativa (--reason) com no mínimo 10 caracteres.")

        check_sql = f"""
        SELECT row_to_json(c) FROM (
            SELECT id, name, slug, moderation_status, status, rejected_reason
            FROM companies WHERE id = {int(company_id)}
        ) c;
        """
        company = self.run_sql_json(check_sql)
        if not company:
            raise AvaliaBackendError(f"Empresa id {company_id} não encontrada.")

        preview = {
            "company_id": int(company_id),
            "company_name": company["name"],
            "previous_moderation_status": company["moderation_status"],
            "previous_status": company["status"],
            "action": action,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        if action == "approve":
            sql = f"""
            BEGIN;
            UPDATE companies
            SET moderation_status = 'approved',
                status = 'active',
                rejected_reason = NULL,
                updated_at = NOW()
            WHERE id = {int(company_id)};
            UPDATE company_access_requests
            SET status = 'approved',
                reviewed_at = NOW()
            WHERE company_id = {int(company_id)} AND status = 'pending';
            COMMIT;
            SELECT json_build_object('moderated_company_id', {int(company_id)}, 'new_status', 'active')::text;
            """
        elif action == "reject":
            sql = f"""
            BEGIN;
            UPDATE companies
            SET moderation_status = 'rejected',
                status = 'blocked',
                rejected_reason = {sql_literal(cleaned_reason)},
                updated_at = NOW()
            WHERE id = {int(company_id)};
            UPDATE company_access_requests
            SET status = 'rejected',
                rejection_reason = {sql_literal(cleaned_reason)}
            WHERE company_id = {int(company_id)} AND status = 'pending';
            COMMIT;
            SELECT json_build_object('moderated_company_id', {int(company_id)}, 'new_status', 'blocked')::text;
            """
        elif action == "suspend":
            sql = f"""
            BEGIN;
            UPDATE companies
            SET moderation_status = 'suspended',
                status = 'suspended',
                rejected_reason = {sql_literal(cleaned_reason)},
                updated_at = NOW()
            WHERE id = {int(company_id)};
            COMMIT;
            SELECT json_build_object('moderated_company_id', {int(company_id)}, 'new_status', 'suspended')::text;
            """
        elif action == "reinstate":
            sql = f"""
            BEGIN;
            UPDATE companies
            SET moderation_status = 'approved',
                status = 'active',
                rejected_reason = NULL,
                updated_at = NOW()
            WHERE id = {int(company_id)};
            COMMIT;
            SELECT json_build_object('moderated_company_id', {int(company_id)}, 'new_status', 'active')::text;
            """
        self.run_sql_json(sql)
        return preview

    def admin_companies_show(
        self, company_id: Optional[int] = None, slug: Optional[str] = None
    ) -> Dict[str, Any]:
        """ActiveAdmin Empresa 360 Full Inspector (covers all 14 panels)."""
        if not company_id and not slug:
            raise AvaliaBackendError("Informe --id ou --slug da empresa.")
        where = f"id = {int(company_id)}" if company_id else f"slug = {sql_literal(slug)}"
        sql = f"""
        SELECT json_build_object(
            'identity', (
                SELECT row_to_json(i) FROM (
                    SELECT id, name, slug, cnpj, segment, primary_category_id,
                           status, moderation_status, rejected_reason,
                           verified, featured, sponsored, priority_score, trust_score,
                           plan_id, created_at, updated_at
                    FROM companies WHERE {where}
                ) i
            ),
            'operations', (
                SELECT row_to_json(o) FROM (
                    SELECT email, email_public, phone, phone_alt, whatsapp,
                           address, state, city, latitude, longitude, geocoding_status,
                           founded_year, employees_count, working_hours, response_time_sla, languages
                    FROM companies WHERE {where}
                ) o
            ),
            'comparator_profile', (
                SELECT row_to_json(cp) FROM (
                    SELECT warranty_years, installation_warranty_years, minimum_ticket, maximum_ticket,
                           engineering_insurance, post_sales_support, post_sales_capacity,
                           financing_enabled, financing_tab_visible, payment_methods,
                           project_types, niche_tags, services_offered
                    FROM companies WHERE {where}
                ) cp
            ),
            'seo_and_flags', (
                SELECT row_to_json(sf) FROM (
                    SELECT seo_title, seo_description, meta_description, seo_keywords,
                           active_admin, p2p_chat_enabled, effect
                    FROM companies WHERE {where}
                ) sf
            ),
            'scores', (
                SELECT row_to_json(sc) FROM (
                    SELECT 
                        (SELECT score FROM company_trust_score WHERE company_id = companies.id) as read_model_trust_score,
                        (SELECT score FROM company_ranking_score WHERE company_id = companies.id) as read_model_ranking_score
                    FROM companies WHERE {where}
                ) sc
            ),
            'icp_profile', (
                SELECT row_to_json(icp) FROM (
                    SELECT min_monthly_bill, max_monthly_bill, min_system_kwp, min_ev_chargers_count,
                           target_audiences, preferred_roof_types, target_states, target_cities,
                           nationwide, strictness_level, auto_reject_out_of_icp, notify_only_high_match
                    FROM company_icp_profiles WHERE company_id = (SELECT id FROM companies WHERE {where})
                ) icp
            ),
            'categories', COALESCE((
                SELECT json_agg(cat) FROM (
                    SELECT c.id, c.name, c.seo_url as slug, c.kind
                    FROM categories c
                    JOIN categories_companies cc ON cc.category_id = c.id
                    WHERE cc.company_id = (SELECT id FROM companies WHERE {where})
                ) cat
            ), '[]'::json),
            'buttons', COALESCE((
                SELECT json_agg(b) FROM (
                    SELECT id, label, url, button_type, position, active
                    FROM company_buttons
                    WHERE company_id = (SELECT id FROM companies WHERE {where})
                    ORDER BY position ASC
                ) b
            ), '[]'::json),
            'products', COALESCE((
                SELECT json_agg(p) FROM (
                    SELECT cp.id as company_product_id, cp.relationship_type, cp.authorized, cp.status,
                           pr.id as product_id, pr.name as product_name, pr.sku, pr.price
                    FROM company_products cp
                    JOIN products pr ON pr.id = cp.product_id
                    WHERE cp.company_id = (SELECT id FROM companies WHERE {where})
                ) p
            ), '[]'::json),
            'faqs_count', (
                SELECT count(*) FROM company_faqs WHERE company_id = (SELECT id FROM companies WHERE {where})
            ),
            'members_count', (
                SELECT count(*) FROM company_members WHERE company_id = (SELECT id FROM companies WHERE {where})
            ),
            'reviews_summary', (
                SELECT row_to_json(r) FROM (
                    SELECT count(*) as total_reviews, COALESCE(ROUND(AVG(rating), 2), 0) as average_rating
                    FROM reviews WHERE company_id = (SELECT id FROM companies WHERE {where})
                ) r
            )
        );
        """
        res = self.run_sql_json(sql)
        if not res or not res.get("identity"):
            raise AvaliaBackendError(f"Empresa '{company_id or slug}' não encontrada.")
        return res

    def admin_companies_update(
        self,
        company_id: int,
        fields: Dict[str, Any],
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Update editable company profile fields (activeadmin form parity)."""
        cleaned_reason = validate_reason(reason)
        check = self.run_sql_json(f"SELECT row_to_json(c) FROM (SELECT id, name FROM companies WHERE id = {int(company_id)}) c;")
        if not check:
            raise AvaliaBackendError(f"Empresa id {company_id} não encontrada.")

        allowed_fields = [
            "name", "slug", "email", "email_public", "phone", "phone_alt", "whatsapp",
            "website", "address", "city", "state", "cnpj", "status", "moderation_status",
            "verified", "featured", "sponsored", "segment", "priority_score", "trust_score",
            "minimum_ticket", "maximum_ticket", "warranty_years", "warranty_confirmed",
            "seo_title", "seo_description", "primary_category_id", "working_hours", "languages",
        ]
        set_clauses = []
        applied_fields = {}
        for k, v in fields.items():
            if k in allowed_fields and v is not None:
                applied_fields[k] = v
                set_clauses.append(f"{k} = {sql_literal(v)}")

        if not set_clauses:
            raise AvaliaBackendError(f"Nenhum campo válido para atualização. Permitidos: {allowed_fields}")

        preview = {
            "company_id": int(company_id),
            "company_name": check["name"],
            "fields_to_update": applied_fields,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        set_expr = ", ".join(set_clauses)
        sql = f"""
        BEGIN;
        UPDATE companies
        SET {set_expr}, updated_at = NOW()
        WHERE id = {int(company_id)};
        COMMIT;
        SELECT json_build_object('updated_company_id', {int(company_id)})::text;
        """
        self.run_sql_json(sql)
        return preview

    def admin_companies_sync_primary_category(self, dry_run: bool = True) -> Dict[str, Any]:
        """Fill primary_category_id for active companies missing it from categories_companies."""
        find_sql = """
        SELECT json_build_object(
            'candidates_count', (
                SELECT count(*) FROM companies c
                WHERE c.primary_category_id IS NULL
                  AND EXISTS (SELECT 1 FROM categories_companies cc WHERE cc.company_id = c.id)
            ),
            'sample', COALESCE((
                SELECT json_agg(s) FROM (
                    SELECT c.id, c.name, (
                        SELECT cc.category_id 
                        FROM categories_companies cc 
                        WHERE cc.company_id = c.id 
                        ORDER BY cc.category_id ASC 
                        LIMIT 1
                    ) as assigned_category_id
                    FROM companies c
                    WHERE c.primary_category_id IS NULL
                      AND EXISTS (SELECT 1 FROM categories_companies cc WHERE cc.company_id = c.id)
                    LIMIT 20
                ) s
            ), '[]'::json)
        );
        """
        analysis = self.run_sql_json(find_sql)
        count = analysis.get("candidates_count", 0)
        preview = {
            "candidates_count": count,
            "sample_mappings": analysis.get("sample", []),
            "applied": not dry_run,
        }
        if dry_run or count == 0:
            return preview

        update_sql = """
        BEGIN;
        UPDATE companies c
        SET primary_category_id = sub.first_category_id,
            updated_at = NOW()
        FROM (
            SELECT cc.company_id, MIN(cc.category_id) as first_category_id
            FROM categories_companies cc
            GROUP BY cc.company_id
        ) sub
        WHERE c.id = sub.company_id
          AND c.primary_category_id IS NULL;
        COMMIT;
        SELECT json_build_object('synced_count', (
            SELECT count(*) FROM companies WHERE primary_category_id IS NOT NULL
        ))::text;
        """
        self.run_sql_json(update_sql)
        return preview

    def admin_companies_sync_score_tables(self, dry_run: bool = True) -> Dict[str, Any]:
        """Sync read-model trust and ranking scores into companies.trust_score & priority_score."""
        drift_sql = """
        SELECT json_build_object(
            'drift_count', (
                SELECT count(*) FROM companies c
                JOIN company_trust_score cts ON cts.company_id = c.id
                WHERE c.trust_score IS NULL OR c.trust_score != ROUND(cts.score)
            ),
            'sample', COALESCE((
                SELECT json_agg(s) FROM (
                    SELECT c.id, c.name, c.trust_score as current_trust_score,
                           ROUND(cts.score) as target_trust_score,
                           c.priority_score as current_priority_score,
                           ROUND(crs.score) as target_priority_score
                    FROM companies c
                    JOIN company_trust_score cts ON cts.company_id = c.id
                    LEFT JOIN company_ranking_score crs ON crs.company_id = c.id
                    WHERE c.trust_score IS NULL OR c.trust_score != ROUND(cts.score)
                    LIMIT 20
                ) s
            ), '[]'::json)
        );
        """
        res = self.run_sql_json(drift_sql)
        count = res.get("drift_count", 0)
        preview = {
            "drift_count": count,
            "sample": res.get("sample", []),
            "applied": not dry_run,
        }
        if dry_run or count == 0:
            return preview

        sync_sql = """
        BEGIN;
        UPDATE companies c
        SET trust_score = ROUND(cts.score),
            priority_score = COALESCE(ROUND(crs.score), c.priority_score),
            updated_at = NOW()
        FROM company_trust_score cts
        LEFT JOIN company_ranking_score crs ON crs.company_id = cts.company_id
        WHERE c.id = cts.company_id
          AND (c.trust_score IS NULL OR c.trust_score != ROUND(cts.score));
        COMMIT;
        SELECT json_build_object('synced_scores', TRUE)::text;
        """
        self.run_sql_json(sync_sql)
        return preview

    def admin_companies_icp(
        self,
        company_id: int,
        icp_data: Optional[Dict[str, Any]] = None,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Get or upsert company_icp_profiles configuration."""
        check = self.run_sql_json(f"SELECT row_to_json(c) FROM (SELECT id, name FROM companies WHERE id = {int(company_id)}) c;")
        if not check:
            raise AvaliaBackendError(f"Empresa id {company_id} não encontrada.")

        if icp_data is None:
            sql = f"""
            SELECT row_to_json(icp) FROM (
                SELECT id, company_id, min_monthly_bill, max_monthly_bill, min_system_kwp,
                       min_ev_chargers_count, target_audiences, preferred_roof_types,
                       ev_charger_types, target_cities, target_states, nationwide,
                       strictness_level, auto_reject_out_of_icp, notify_only_high_match,
                       updated_at
                FROM company_icp_profiles
                WHERE company_id = {int(company_id)}
            ) icp;
            """
            data = self.run_sql_json(sql)
            return {
                "company_id": int(company_id),
                "company_name": check["name"],
                "has_icp": data is not None and bool(data),
                "icp": data or {},
            }

        preview = {
            "company_id": int(company_id),
            "company_name": check["name"],
            "icp_data": icp_data,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        min_bill = icp_data.get("min_monthly_bill", 0)
        max_bill = icp_data.get("max_monthly_bill", 100000)
        min_kwp = icp_data.get("min_system_kwp", 0)
        strictness = icp_data.get("strictness_level", "flexible")
        nationwide = bool(icp_data.get("nationwide", False))
        auto_reject = bool(icp_data.get("auto_reject_out_of_icp", False))
        notify_high = bool(icp_data.get("notify_only_high_match", False))
        target_states = json.dumps(icp_data.get("target_states", []))
        preferred_roofs = json.dumps(icp_data.get("preferred_roof_types", []))
        target_audiences = json.dumps(icp_data.get("target_audiences", ["residential", "commercial"]))

        sql = f"""
        BEGIN;
        INSERT INTO company_icp_profiles (
            company_id, min_monthly_bill, max_monthly_bill, min_system_kwp,
            strictness_level, nationwide, auto_reject_out_of_icp, notify_only_high_match,
            target_states, preferred_roof_types, target_audiences, created_at, updated_at
        ) VALUES (
            {int(company_id)}, {float(min_bill)}, {float(max_bill)}, {float(min_kwp)},
            {sql_literal(strictness)}, {nationwide}, {auto_reject}, {notify_high},
            {sql_literal(target_states)}::jsonb, {sql_literal(preferred_roofs)}::jsonb, {sql_literal(target_audiences)}::jsonb,
            NOW(), NOW()
        )
        ON CONFLICT (company_id) DO UPDATE SET
            min_monthly_bill = EXCLUDED.min_monthly_bill,
            max_monthly_bill = EXCLUDED.max_monthly_bill,
            min_system_kwp = EXCLUDED.min_system_kwp,
            strictness_level = EXCLUDED.strictness_level,
            nationwide = EXCLUDED.nationwide,
            auto_reject_out_of_icp = EXCLUDED.auto_reject_out_of_icp,
            notify_only_high_match = EXCLUDED.notify_only_high_match,
            target_states = EXCLUDED.target_states,
            preferred_roof_types = EXCLUDED.preferred_roof_types,
            target_audiences = EXCLUDED.target_audiences,
            updated_at = NOW();
        COMMIT;
        SELECT json_build_object('upserted_icp_for_company_id', {int(company_id)})::text;
        """
        self.run_sql_json(sql)
        return preview

    def admin_companies_buttons(
        self,
        company_id: int,
        action: str = "list",
        button_id: Optional[int] = None,
        label: Optional[str] = None,
        url: Optional[str] = None,
        button_type: Optional[str] = None,
        position: int = 1,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """ActiveAdmin company_buttons association manager."""
        check = self.run_sql_json(f"SELECT row_to_json(c) FROM (SELECT id, name FROM companies WHERE id = {int(company_id)}) c;")
        if not check:
            raise AvaliaBackendError(f"Empresa id {company_id} não encontrada.")

        if action == "list":
            sql = f"""
            SELECT json_build_object(
                'company_id', {int(company_id)},
                'company_name', {sql_literal(check['name'])},
                'buttons', COALESCE((
                    SELECT json_agg(b) FROM (
                        SELECT id, label, url, button_type, position, active, created_at, updated_at
                        FROM company_buttons
                        WHERE company_id = {int(company_id)}
                        ORDER BY position ASC
                    ) b
                ), '[]'::json)
            );
            """
            return self.run_sql_json(sql)
        elif action == "add":
            if not label or not url:
                raise AvaliaBackendError("Ação 'add' exige --label e --url.")
            btype = button_type or "whatsapp"
            preview = {
                "company_id": int(company_id),
                "action": "add",
                "label": label,
                "url": url,
                "button_type": btype,
                "position": int(position),
                "applied": not dry_run,
            }
            if dry_run:
                return preview
            sql = f"""
            BEGIN;
            INSERT INTO company_buttons (company_id, label, url, button_type, position, active, created_at, updated_at)
            VALUES ({int(company_id)}, {sql_literal(label)}, {sql_literal(url)}, {sql_literal(btype)}, {int(position)}, TRUE, NOW(), NOW());
            COMMIT;
            SELECT json_build_object('created_button_for', {int(company_id)})::text;
            """
            self.run_sql_json(sql)
            return preview
        elif action == "remove":
            if not button_id:
                raise AvaliaBackendError("Ação 'remove' exige --button-id.")
            preview = {
                "company_id": int(company_id),
                "action": "remove",
                "button_id": int(button_id),
                "applied": not dry_run,
            }
            if dry_run:
                return preview
            sql = f"""
            BEGIN;
            DELETE FROM company_buttons WHERE id = {int(button_id)} AND company_id = {int(company_id)};
            COMMIT;
            SELECT json_build_object('removed_button_id', {int(button_id)})::text;
            """
            self.run_sql_json(sql)
            return preview
        else:
            raise AvaliaBackendError(f"Ação desconhecida '{action}'. Válidas: list, add, remove.")

    # -------------------------------------------------------------------------
    # CATEGORIES PARITY METHODS
    # -------------------------------------------------------------------------

    def admin_categories_show(
        self, category_id: Optional[int] = None, slug: Optional[str] = None
    ) -> Dict[str, Any]:
        """ActiveAdmin Category 360 & SEO Health Advisory (IndexabilityPolicy)."""
        if not category_id and not slug:
            raise AvaliaBackendError("Informe --id ou --slug da categoria.")
        where = f"id = {int(category_id)}" if category_id else f"seo_url = {sql_literal(slug)}"
        sql = f"""
        SELECT json_build_object(
            'details', (
                SELECT row_to_json(d) FROM (
                    SELECT id, name, seo_url as slug, seo_url, kind, parent_id, status, featured,
                           companies_count, products_count, views_count,
                           created_at, updated_at
                    FROM categories WHERE {where}
                ) d
            ),
            'seo_advisory', (
                SELECT row_to_json(seo) FROM (
                    SELECT 
                        description,
                        short_description,
                        LENGTH(COALESCE(description, '')) - LENGTH(REPLACE(COALESCE(description, ''), ' ', '')) + 1 as word_count,
                        (SELECT count(*) FROM category_faqs WHERE category_id = categories.id AND status = 'published') as published_faqs_count,
                        (SELECT count(*) FROM category_solution_types WHERE category_id = categories.id AND active = TRUE) as active_solution_types_count,
                        (SELECT count(*) FROM categories_companies cc JOIN companies comp ON comp.id = cc.company_id WHERE cc.category_id = categories.id AND comp.status = 'active') as eligible_companies_count,
                        seo_title,
                        seo_description,
                        COALESCE(seo_title, name || ' — Empresas, Avaliações e Orçamento | Avalia Solar') as serp_title_preview,
                        'https://www.avaliasolar.com.br/categories/' || COALESCE(seo_url, id::text) as serp_url_canonical,
                        COALESCE(seo_description, short_description, 'Sem descrição definida') as serp_description_preview
                    FROM categories WHERE {where}
                ) seo
            ),
            'lead_wizard', (
                SELECT row_to_json(lw) FROM (
                    SELECT 
                        (SELECT count(*) FROM lead_wizard_versions WHERE category_id = categories.id) as versions_count,
                        (SELECT row_to_json(latest) FROM (
                            SELECT id, version_number, template_key, template_version, status,
                                   CASE WHEN company_id IS NOT NULL THEN 'Company' WHEN category_id IS NOT NULL THEN 'Category' ELSE 'Global' END as scope_label,
                                   updated_at
                            FROM lead_wizard_versions
                            WHERE category_id = categories.id
                            ORDER BY version_number DESC LIMIT 1
                        ) latest) as latest_version,
                        EXISTS(SELECT 1 FROM category_lead_wizards WHERE category_id = categories.id AND enabled = TRUE) as has_legacy_wizard
                    FROM categories WHERE {where}
                ) lw
            ),
            'editorial_revisions', COALESCE((
                SELECT json_agg(r) FROM (
                    SELECT id, version_number, status, change_reason, published_at, updated_at
                    FROM category_editorial_revisions
                    WHERE category_id = (SELECT id FROM categories WHERE {where})
                    ORDER BY version_number DESC
                    LIMIT 10
                ) r
            ), '[]'::json),
            'faqs', COALESCE((
                SELECT json_agg(f) FROM (
                    SELECT id, position, question, status
                    FROM category_faqs
                    WHERE category_id = (SELECT id FROM categories WHERE {where})
                    ORDER BY position ASC
                ) f
            ), '[]'::json),
            'solution_types', COALESCE((
                SELECT json_agg(st) FROM (
                    SELECT id, position, name, slug, technology_family, speed_class, active, featured
                    FROM category_solution_types
                    WHERE category_id = (SELECT id FROM categories WHERE {where})
                    ORDER BY position ASC
                ) st
            ), '[]'::json)
        );
        """
        res = self.run_sql_json(sql)
        if not res or not res.get("details"):
            raise AvaliaBackendError(f"Categoria '{category_id or slug}' não encontrada.")
        seo = res.get("seo_advisory", {}) or {}
        reasons = []
        if (seo.get("word_count") or 0) < 50:
            reasons.append("LOW_DESCRIPTION_WORD_COUNT")
        if (seo.get("published_faqs_count") or 0) < 3:
            reasons.append("INSUFFICIENT_PUBLISHED_FAQS")
        if (seo.get("active_solution_types_count") or 0) < 1:
            reasons.append("NO_ACTIVE_SOLUTION_TYPES")
        if (seo.get("eligible_companies_count") or 0) < 1:
            reasons.append("NO_ELIGIBLE_COMPANIES")
        seo["indexable"] = len(reasons) == 0
        seo["reason_codes"] = reasons if reasons else ["ALL_SIGNALS_HEALTHY"]
        return res

    def admin_categories_upsert(
        self,
        category_id: Optional[int] = None,
        data: Optional[Dict[str, Any]] = None,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Upsert category details with automated SEO redirect handling."""
        cleaned_reason = validate_reason(reason)
        if not data:
            raise AvaliaBackendError("Nenhum dado informado para upsert da categoria.")

        name = data.get("name", "").strip()
        slug = data.get("slug", "").strip()
        if not name:
            raise AvaliaBackendError("Nome da categoria é obrigatório.")
        if not slug:
            slug = name.lower().replace(" ", "-").replace("/", "-")

        description = data.get("description", "")
        short_desc = data.get("short_description", "")
        status = data.get("status", "active")
        kind = data.get("kind", "service")
        parent_id = data.get("parent_id")
        featured = bool(data.get("featured", False))
        seo_title = data.get("seo_title", f"{name} — Empresas, Avaliações e Orçamento | Avalia Solar")
        seo_desc = data.get("seo_description", short_desc)

        preview = {
            "category_id": category_id,
            "name": name,
            "slug": slug,
            "status": status,
            "kind": kind,
            "parent_id": parent_id,
            "featured": featured,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        if category_id:
            # Check old slug for redirect
            old = self.run_sql_json(f"SELECT row_to_json(c) FROM (SELECT seo_url FROM categories WHERE id = {int(category_id)}) c;")
            old_slug = old.get("seo_url") if old else None
            sql = f"""
            BEGIN;
            UPDATE categories
            SET name = {sql_literal(name)},
                seo_url = {sql_literal(slug)},
                description = {sql_literal(description)},
                short_description = {sql_literal(short_desc)},
                status = {sql_literal(status)},
                kind = {sql_literal(kind)},
                parent_id = {int(parent_id) if parent_id else 'NULL'},
                featured = {featured},
                seo_title = {sql_literal(seo_title)},
                seo_description = {sql_literal(seo_desc)},
                updated_at = NOW()
            WHERE id = {int(category_id)};
            """
            if old_slug and old_slug != slug:
                sql += f"""
                INSERT INTO category_slug_redirects (category_id, old_slug, new_slug, created_at, updated_at)
                VALUES ({int(category_id)}, {sql_literal(old_slug)}, {sql_literal(slug)}, NOW(), NOW())
                ON CONFLICT DO NOTHING;
                """
            sql += f"""
            COMMIT;
            SELECT json_build_object('updated_category_id', {int(category_id)})::text;
            """
        else:
            sql = f"""
            BEGIN;
            INSERT INTO categories (
                name, seo_url, description, short_description, status, kind, parent_id,
                featured, seo_title, seo_description, created_at, updated_at
            ) VALUES (
                {sql_literal(name)}, {sql_literal(slug)}, {sql_literal(description)},
                {sql_literal(short_desc)}, {sql_literal(status)}, {sql_literal(kind)},
                {int(parent_id) if parent_id else 'NULL'}, {featured}, {sql_literal(seo_title)},
                {sql_literal(seo_desc)}, NOW(), NOW()
            );
            COMMIT;
            SELECT json_build_object('created_category_slug', {sql_literal(slug)})::text;
            """
        self.run_sql_json(sql)
        return preview

    def admin_categories_unassign(
        self, company_id: int, category_id: int, reason: str, dry_run: bool = True
    ) -> Dict[str, Any]:
        """Unassign company from category in categories_companies and decrement counter."""
        cleaned_reason = validate_reason(reason)
        check = self.run_sql_json(
            f"SELECT row_to_json(c) FROM (SELECT 1 as exists FROM categories_companies WHERE company_id = {int(company_id)} AND category_id = {int(category_id)}) c;"
        )
        if not check:
            raise AvaliaBackendError(f"Vínculo entre empresa {company_id} e categoria {category_id} não existe.")

        preview = {
            "company_id": int(company_id),
            "category_id": int(category_id),
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        sql = f"""
        BEGIN;
        DELETE FROM categories_companies WHERE company_id = {int(company_id)} AND category_id = {int(category_id)};
        UPDATE categories SET companies_count = GREATEST(0, companies_count - 1), updated_at = NOW() WHERE id = {int(category_id)};
        COMMIT;
        SELECT json_build_object('unassigned', TRUE)::text;
        """
        self.run_sql_json(sql)
        return preview

    def admin_categories_solution_types(
        self,
        category_id: int,
        action: str = "list",
        name: Optional[str] = None,
        slug: Optional[str] = None,
        technology_family: Optional[str] = None,
        speed_class: Optional[str] = None,
        solution_id: Optional[int] = None,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Manage category_solution_types (unblocks IndexabilityPolicy)."""
        check = self.run_sql_json(f"SELECT row_to_json(c) FROM (SELECT id, name FROM categories WHERE id = {int(category_id)}) c;")
        if not check:
            raise AvaliaBackendError(f"Categoria id {category_id} não encontrada.")

        if action == "list":
            sql = f"""
            SELECT json_build_object(
                'category_id', {int(category_id)},
                'category_name', {sql_literal(check['name'])},
                'solutions', COALESCE((
                    SELECT json_agg(st) FROM (
                        SELECT id, position, name, slug, technology_family, speed_class, active, featured, created_at
                        FROM category_solution_types
                        WHERE category_id = {int(category_id)}
                        ORDER BY position ASC
                    ) st
                ), '[]'::json)
            );
            """
            return self.run_sql_json(sql)

        elif action == "seed_defaults":
            # Seeds 4 standard solar solution types
            defaults = [
                ("Sistemas Fotovoltaicos On-Grid (Conectados à Rede)", "on-grid", "fotovoltaico", "standard", 1),
                ("Sistemas Fotovoltaicos Off-Grid com Baterias", "off-grid", "fotovoltaico_baterias", "premium", 2),
                ("Sistemas Solares Híbridos com Armazenamento Inteligente", "hibrido-storage", "hibrido", "premium", 3),
                ("Sistemas de Bombeamento Solar e Irrigação Rural", "bombeamento-solar", "solar_rural", "standard", 4),
            ]
            preview = {
                "category_id": int(category_id),
                "category_name": check["name"],
                "action": "seed_defaults",
                "solutions_to_seed": [d[0] for d in defaults],
                "applied": not dry_run,
            }
            if dry_run:
                return preview

            insert_clauses = []
            for sol_name, sol_slug, fam, spd, pos in defaults:
                insert_clauses.append(
                    f"({int(category_id)}, {sql_literal(sol_name)}, {sql_literal(sol_slug)}, {sql_literal(fam)}, {sql_literal(spd)}, {pos}, TRUE, TRUE, NOW(), NOW())"
                )
            values_str = ",\n".join(insert_clauses)
            sql = f"""
            BEGIN;
            INSERT INTO category_solution_types (category_id, name, slug, technology_family, speed_class, position, active, featured, created_at, updated_at)
            VALUES {values_str}
            ON CONFLICT DO NOTHING;
            COMMIT;
            SELECT json_build_object('seeded_category_id', {int(category_id)})::text;
            """
            self.run_sql_json(sql)
            return preview

        elif action == "create":
            if not name:
                raise AvaliaBackendError("Ação 'create' exige --name.")
            s_slug = slug or name.lower().replace(" ", "-").replace("/", "-")
            fam = technology_family or "fotovoltaico"
            spd = speed_class or "standard"
            preview = {
                "category_id": int(category_id),
                "name": name,
                "slug": s_slug,
                "technology_family": fam,
                "speed_class": spd,
                "applied": not dry_run,
            }
            if dry_run:
                return preview
            sql = f"""
            BEGIN;
            INSERT INTO category_solution_types (category_id, name, slug, technology_family, speed_class, position, active, featured, created_at, updated_at)
            VALUES ({int(category_id)}, {sql_literal(name)}, {sql_literal(s_slug)}, {sql_literal(fam)}, {sql_literal(spd)}, 1, TRUE, FALSE, NOW(), NOW());
            COMMIT;
            SELECT json_build_object('created_solution_for', {int(category_id)})::text;
            """
            self.run_sql_json(sql)
            return preview

        elif action == "delete":
            if not solution_id:
                raise AvaliaBackendError("Ação 'delete' exige --solution-id.")
            preview = {
                "category_id": int(category_id),
                "solution_id": int(solution_id),
                "action": "delete",
                "applied": not dry_run,
            }
            if dry_run:
                return preview
            sql = f"""
            BEGIN;
            DELETE FROM category_solution_types WHERE id = {int(solution_id)} AND category_id = {int(category_id)};
            COMMIT;
            SELECT json_build_object('deleted_solution_id', {int(solution_id)})::text;
            """
            self.run_sql_json(sql)
            return preview

        else:
            raise AvaliaBackendError(f"Ação desconhecida '{action}'. Válidas: list, seed_defaults, create, delete.")

    def admin_categories_wizard_audit(self, category_id: int) -> Dict[str, Any]:
        """ActiveAdmin Lead Wizard inspector panel."""
        check = self.run_sql_json(f"SELECT row_to_json(c) FROM (SELECT id, name FROM categories WHERE id = {int(category_id)}) c;")
        if not check:
            raise AvaliaBackendError(f"Categoria id {category_id} não encontrada.")

        sql = f"""
        SELECT json_build_object(
            'category_id', {int(category_id)},
            'category_name', {sql_literal(check['name'])},
            'legacy_wizard', (
                SELECT row_to_json(lw) FROM (
                    SELECT id, enabled, schema, created_at, updated_at
                    FROM category_lead_wizards WHERE category_id = {int(category_id)}
                ) lw
            ),
            'wizard_versions', COALESCE((
                SELECT json_agg(v) FROM (
                    SELECT id, version_number, template_key, template_version, status,
                           CASE WHEN company_id IS NOT NULL THEN 'Company' WHEN category_id IS NOT NULL THEN 'Category' ELSE 'Global' END as scope_label,
                           created_at, updated_at
                    FROM lead_wizard_versions
                    WHERE category_id = {int(category_id)}
                    ORDER BY version_number DESC
                ) v
            ), '[]'::json)
        );
        """
        return self.run_sql_json(sql)

    def admin_categories_editorial_revisions(
        self,
        category_id: int,
        action: str = "list",
        revision_id: Optional[int] = None,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """ActiveAdmin panel :category_editorial_revisions and member actions."""
        check = self.run_sql_json(f"SELECT row_to_json(c) FROM (SELECT id, name FROM categories WHERE id = {int(category_id)}) c;")
        if not check:
            raise AvaliaBackendError(f"Categoria id {category_id} não encontrada.")

        if action == "list":
            sql = f"""
            SELECT json_build_object(
                'category_id', {int(category_id)},
                'category_name', {sql_literal(check['name'])},
                'revisions', COALESCE((
                    SELECT json_agg(r) FROM (
                        SELECT id, version_number, status, change_reason, published_at, created_at, updated_at
                        FROM category_editorial_revisions
                        WHERE category_id = {int(category_id)}
                        ORDER BY version_number DESC
                    ) r
                ), '[]'::json)
            );
            """
            return self.run_sql_json(sql)

        elif action in ["publish", "rollback"]:
            if not revision_id:
                raise AvaliaBackendError(f"Ação '{action}' exige --revision-id.")
            preview = {
                "category_id": int(category_id),
                "revision_id": int(revision_id),
                "action": action,
                "reason": reason,
                "applied": not dry_run,
            }
            if dry_run:
                return preview

            if action == "publish":
                sql = f"""
                BEGIN;
                UPDATE category_editorial_revisions
                SET status = 'published', published_at = NOW(), updated_at = NOW()
                WHERE id = {int(revision_id)} AND category_id = {int(category_id)};
                COMMIT;
                SELECT json_build_object('published_revision_id', {int(revision_id)})::text;
                """
            else:
                sql = f"""
                BEGIN;
                UPDATE category_editorial_revisions
                SET status = 'rolled_back', updated_at = NOW()
                WHERE id = {int(revision_id)} AND category_id = {int(category_id)};
                COMMIT;
                SELECT json_build_object('rolled_back_revision_id', {int(revision_id)})::text;
                """
            self.run_sql_json(sql)
            return preview

        else:
            raise AvaliaBackendError(f"Ação desconhecida '{action}'. Válidas: list, publish, rollback.")

    # -------------------------------------------------------------------------
    # PRODUCTS PARITY METHODS
    # -------------------------------------------------------------------------

    def admin_products_list(
        self,
        category_id: Optional[int] = None,
        status: Optional[str] = None,
        brand_id: Optional[int] = None,
        limit: int = 50,
    ) -> Dict[str, Any]:
        """ActiveAdmin Products index view with filtering."""
        where_conds = ["1=1"]
        if category_id:
            where_conds.append(
                f"EXISTS(SELECT 1 FROM categories_products cp WHERE cp.product_id = p.id AND cp.category_id = {int(category_id)})"
            )
        if status:
            where_conds.append(f"p.status = {sql_literal(status)}")
        if brand_id:
            where_conds.append(f"p.brand_id = {int(brand_id)}")
        where_clause = " AND ".join(where_conds)

        sql = f"""
        SELECT json_build_object(
            'total_count', (SELECT count(*) FROM products p WHERE {where_clause}),
            'products', COALESCE((
                SELECT json_agg(pr) FROM (
                    SELECT 
                        p.id, p.name, p.sku, p.price, p.stock, p.status, p.featured, p.price_mode,
                        p.image_url, p.created_at, p.updated_at,
                        (SELECT b.name FROM brands b WHERE b.id = p.brand_id) as brand_name,
                        (SELECT c.name FROM companies c WHERE c.id = p.company_id) as company_name,
                        (SELECT count(*) FROM company_products cp WHERE cp.product_id = p.id) as linked_companies_count,
                        (SELECT count(*) FROM product_offers po WHERE po.company_product_id IN (SELECT id FROM company_products WHERE product_id = p.id)) as offers_count,
                        COALESCE((
                            SELECT json_agg(cat.name) 
                            FROM categories_products cp_link
                            JOIN categories cat ON cat.id = cp_link.category_id
                            WHERE cp_link.product_id = p.id
                        ), '[]'::json) as categories
                    FROM products p
                    WHERE {where_clause}
                    ORDER BY p.id ASC
                    LIMIT {int(limit)}
                ) pr
            ), '[]'::json)
        );
        """
        return self.run_sql_json(sql)

    def admin_products_get(
        self, product_id: Optional[int] = None, sku: Optional[str] = None
    ) -> Dict[str, Any]:
        """ActiveAdmin Product show view details."""
        if not product_id and not sku:
            raise AvaliaBackendError("Informe --id ou --sku do produto.")
        where = f"p.id = {int(product_id)}" if product_id else f"p.sku = {sql_literal(sku)}"
        sql = f"""
        SELECT row_to_json(pr) FROM (
            SELECT 
                p.id, p.name, p.sku, p.description, p.short_description, p.price, p.stock,
                p.status, p.featured, p.price_mode, p.image_url, p.brand_id, p.company_id,
                p.seo_title, p.seo_description, p.created_at, p.updated_at,
                (SELECT b.name FROM brands b WHERE b.id = p.brand_id) as brand_name,
                (SELECT c.name FROM companies c WHERE c.id = p.company_id) as company_name,
                COALESCE((
                    SELECT json_agg(row_to_json(cat)) FROM (
                        SELECT cat.id, cat.name, cat.slug
                        FROM categories_products cp
                        JOIN categories cat ON cat.id = cp.category_id
                        WHERE cp.product_id = p.id
                    ) cat
                ), '[]'::json) as categories
            FROM products p
            WHERE {where}
        ) pr;
        """
        res = self.run_sql_json(sql)
        if not res:
            raise AvaliaBackendError(f"Produto '{product_id or sku}' não encontrado.")
        return res

    def admin_products_create(
        self, data: Dict[str, Any], reason: str, dry_run: bool = True
    ) -> Dict[str, Any]:
        """Create catalog product (ActiveAdmin form parity)."""
        cleaned_reason = validate_reason(reason)
        name = data.get("name", "").strip()
        sku = data.get("sku", "").strip()
        if not name:
            raise AvaliaBackendError("Nome do produto é obrigatório.")
        price = float(data.get("price", 0))
        stock = int(data.get("stock", 0))
        status = data.get("status", "active")
        featured = bool(data.get("featured", False))
        price_mode = data.get("price_mode", "fixed")
        image_url = data.get("image_url")
        desc = data.get("description", "")
        short_desc = data.get("short_description", "")
        brand_id = data.get("brand_id")
        company_id = data.get("company_id")
        category_ids = data.get("category_ids", [])

        preview = {
            "name": name,
            "sku": sku,
            "price": price,
            "stock": stock,
            "status": status,
            "featured": featured,
            "category_ids": category_ids,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        sql = f"""
        BEGIN;
        INSERT INTO products (
            name, sku, price, stock, status, featured, price_mode, image_url,
            description, short_description, brand_id, company_id, created_at, updated_at
        ) VALUES (
            {sql_literal(name)}, {sql_literal(sku)}, {price}, {stock}, {sql_literal(status)},
            {featured}, {sql_literal(price_mode)}, {sql_literal(image_url)},
            {sql_literal(desc)}, {sql_literal(short_desc)},
            {int(brand_id) if brand_id else NULL}, {int(company_id) if company_id else NULL},
            NOW(), NOW()
        );
        """
        for cat_id in category_ids:
            sql += f"""
            INSERT INTO categories_products (product_id, category_id)
            SELECT currval(pg_get_serial_sequence('products', 'id')), {int(cat_id)}
            ON CONFLICT DO NOTHING;
            """
        sql += """
        COMMIT;
        SELECT json_build_object('created_product_sku', """ + sql_literal(sku) + "):text;"""
        # Fix string ending
        sql = sql.replace(":text;", "::text;")
        self.run_sql_json(sql)
        return preview

    def admin_products_update(
        self, product_id: int, data: Dict[str, Any], reason: str, dry_run: bool = True
    ) -> Dict[str, Any]:
        """Update catalog product fields."""
        cleaned_reason = validate_reason(reason)
        check = self.run_sql_json(f"SELECT row_to_json(c) FROM (SELECT id, name FROM products WHERE id = {int(product_id)}) c;")
        if not check:
            raise AvaliaBackendError(f"Produto id {product_id} não encontrado.")

        allowed = [
            "name", "sku", "description", "short_description", "price", "stock",
            "status", "featured", "price_mode", "image_url", "brand_id", "company_id",
            "seo_title", "seo_description"
        ]
        set_clauses = []
        applied_fields = {}
        for k, v in data.items():
            if k in allowed and v is not None:
                applied_fields[k] = v
                set_clauses.append(f"{k} = {sql_literal(v)}")

        if not set_clauses:
            raise AvaliaBackendError(f"Nenhum campo válido para atualização. Permitidos: {allowed}")

        preview = {
            "product_id": int(product_id),
            "product_name": check["name"],
            "fields_to_update": applied_fields,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        set_expr = ", ".join(set_clauses)
        sql = f"""
        BEGIN;
        UPDATE products
        SET {set_expr}, updated_at = NOW()
        WHERE id = {int(product_id)};
        COMMIT;
        SELECT json_build_object('updated_product_id', {int(product_id)})::text;
        """
        self.run_sql_json(sql)
        return preview

    def admin_products_archive(
        self, product_id: int, reason: str, dry_run: bool = True
    ) -> Dict[str, Any]:
        """Archive catalog product."""
        cleaned_reason = validate_reason(reason)
        check = self.run_sql_json(f"SELECT row_to_json(c) FROM (SELECT id, name, status FROM products WHERE id = {int(product_id)}) c;")
        if not check:
            raise AvaliaBackendError(f"Produto id {product_id} não encontrado.")

        preview = {
            "product_id": int(product_id),
            "product_name": check["name"],
            "previous_status": check["status"],
            "new_status": "archived",
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        sql = f"""
        BEGIN;
        UPDATE products
        SET status = 'archived', updated_at = NOW()
        WHERE id = {int(product_id)};
        COMMIT;
        SELECT json_build_object('archived_product_id', {int(product_id)})::text;
        """
        self.run_sql_json(sql)
        return preview

    def admin_products_overview_360(self, product_id: int) -> Dict[str, Any]:
        """ActiveAdmin app/admin/product_360.rb aggregated equivalent."""
        sql = f"""
        SELECT json_build_object(
            'product', (
                SELECT row_to_json(pr) FROM (
                    SELECT id, name, sku, price, stock, status, featured, image_url, updated_at,
                           (SELECT b.name FROM brands b WHERE b.id = products.brand_id) as brand_name
                    FROM products WHERE id = {int(product_id)}
                ) pr
            ),
            'linked_companies', COALESCE((
                SELECT json_agg(cp) FROM (
                    SELECT 
                        c.id as company_id, c.name as company_name, c.state, c.city,
                        cp_rel.relationship_type, cp_rel.authorized, cp_rel.status, cp_rel.territories
                    FROM company_products cp_rel
                    JOIN companies c ON c.id = cp_rel.company_id
                    WHERE cp_rel.product_id = {int(product_id)}
                ) cp
            ), '[]'::json),
            'offers', COALESCE((
                SELECT json_agg(o) FROM (
                    SELECT 
                        po.id, po.price, po.stock, po.lead_time_days, po.installation_available, po.status,
                        c.name as company_name
                    FROM product_offers po
                    JOIN company_products cp ON cp.id = po.company_product_id
                    JOIN companies c ON c.id = cp.company_id
                    WHERE cp.product_id = {int(product_id)}
                ) o
            ), '[]'::json),
            'price_history', COALESCE((
                SELECT json_agg(h) FROM (
                    SELECT price, recorded_at, metadata
                    FROM product_price_histories
                    WHERE product_id = {int(product_id)}
                    ORDER BY recorded_at DESC
                    LIMIT 20
                ) h
            ), '[]'::json),
            'reviews_summary', (
                SELECT row_to_json(r) FROM (
                    SELECT count(*) as total_reviews, COALESCE(ROUND(AVG(rating), 2), 0) as average_rating
                    FROM reviews WHERE reviewable_type = 'Product' AND reviewable_id = {int(product_id)}
                ) r
            )
        );
        """
        res = self.run_sql_json(sql)
        if not res or not res.get("product"):
            raise AvaliaBackendError(f"Produto id {product_id} não encontrado.")
        return res

    def admin_products_offers(
        self,
        product_id: int,
        action: str = "list",
        company_id: Optional[int] = None,
        price: Optional[float] = None,
        stock: Optional[int] = None,
        lead_time_days: Optional[int] = None,
        installation_available: bool = False,
        offer_id: Optional[int] = None,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Manage commercial offers for products (app/admin/product_offers.rb)."""
        check = self.run_sql_json(f"SELECT row_to_json(c) FROM (SELECT id, name FROM products WHERE id = {int(product_id)}) c;")
        if not check:
            raise AvaliaBackendError(f"Produto id {product_id} não encontrado.")

        if action == "list":
            sql = f"""
            SELECT json_build_object(
                'product_id', {int(product_id)},
                'product_name', {sql_literal(check['name'])},
                'offers', COALESCE((
                    SELECT json_agg(o) FROM (
                        SELECT 
                            po.id, po.price, po.stock, po.lead_time_days, po.installation_available,
                            po.commercial_terms, po.status, c.id as company_id, c.name as company_name,
                            po.created_at, po.updated_at
                        FROM product_offers po
                        JOIN company_products cp ON cp.id = po.company_product_id
                        JOIN companies c ON c.id = cp.company_id
                        WHERE cp.product_id = {int(product_id)}
                    ) o
                ), '[]'::json)
            );
            """
            return self.run_sql_json(sql)

        elif action == "create":
            if not company_id or price is None:
                raise AvaliaBackendError("Ação 'create' exige --company-id e --price.")
            preview = {
                "product_id": int(product_id),
                "company_id": int(company_id),
                "price": float(price),
                "stock": int(stock or 0),
                "lead_time_days": int(lead_time_days or 7),
                "installation_available": bool(installation_available),
                "applied": not dry_run,
            }
            if dry_run:
                return preview
            # Find or create company_product linkage
            sql = f"""
            BEGIN;
            INSERT INTO company_products (company_id, product_id, relationship_type, authorized, status, created_at, updated_at)
            VALUES ({int(company_id)}, {int(product_id)}, 'distributor', TRUE, 'active', NOW(), NOW())
            ON CONFLICT DO NOTHING;

            INSERT INTO product_offers (
                company_product_id, price, stock, lead_time_days, installation_available, status, created_at, updated_at
            ) VALUES (
                (SELECT id FROM company_products WHERE company_id = {int(company_id)} AND product_id = {int(product_id)} LIMIT 1),
                {float(price)}, {int(stock or 0)}, {int(lead_time_days or 7)}, {bool(installation_available)}, 'active', NOW(), NOW()
            );
            COMMIT;
            SELECT json_build_object('created_offer_for_product', {int(product_id)})::text;
            """
            self.run_sql_json(sql)
            return preview

        elif action == "archive":
            if not offer_id:
                raise AvaliaBackendError("Ação 'archive' exige --offer-id.")
            preview = {
                "product_id": int(product_id),
                "offer_id": int(offer_id),
                "action": "archive",
                "applied": not dry_run,
            }
            if dry_run:
                return preview
            sql = f"""
            BEGIN;
            UPDATE product_offers SET status = 'archived', updated_at = NOW() WHERE id = {int(offer_id)};
            COMMIT;
            SELECT json_build_object('archived_offer_id', {int(offer_id)})::text;
            """
            self.run_sql_json(sql)
            return preview

        else:
            raise AvaliaBackendError(f"Ação desconhecida '{action}'. Válidas: list, create, archive.")

    # -------------------------------------------------------------------------
    # ENTERPRISE MEDIA & ACTIVESTORAGE SUBSYSTEM (R0 / R2)
    # -------------------------------------------------------------------------
    def admin_products_media_list(self, product_id: Optional[int] = None) -> Dict[str, Any]:
        """List active storage attachments and blobs for products [R0]."""
        filter_clause = f"AND p.id = {int(product_id)}" if product_id else ""
        sql = f"""
        SELECT COALESCE(json_agg(t), '[]'::json) FROM (
          SELECT 
            att.id as attachment_id,
            p.id as product_id,
            p.name as product_name,
            p.sku as product_sku,
            p.image_url as product_image_url,
            b.id as blob_id,
            b.key as blob_key,
            b.filename,
            b.content_type,
            b.byte_size,
            b.service_name,
            att.created_at,
            CASE WHEN p.image_url ILIKE '%' || b.key || '%' OR p.image_url ILIKE '%' || b.filename || '%' THEN TRUE ELSE FALSE END as is_primary
          FROM active_storage_attachments att
          JOIN active_storage_blobs b ON att.blob_id = b.id
          JOIN products p ON att.record_id = p.id
          WHERE att.record_type = 'Product' AND att.name = 'images'
          {filter_clause}
          ORDER BY p.id ASC, att.created_at ASC
        ) t;
        """
        raw = self.run_sql_json(sql)
        items = raw if isinstance(raw, list) else []
        for item in items:
            key = item.get("blob_key") or ""
            item["direct_url"] = get_spaces_url(key)
            byte_size = item.get("byte_size") or 0
            if byte_size > 1024 * 1024:
                item["formatted_size"] = f"{byte_size / (1024 * 1024):.2f} MB"
            else:
                item["formatted_size"] = f"{byte_size / 1024:.1f} KB"

        return {
            "product_id": product_id,
            "total_attachments": len(items),
            "attachments": items,
        }

    def admin_products_media_get(self, attachment_id: int) -> Dict[str, Any]:
        """Inspect detailed ActiveStorage metadata for a specific product attachment [R0]."""
        sql = f"""
        SELECT row_to_json(t) FROM (
          SELECT 
            att.id as attachment_id,
            att.name as attachment_name,
            att.record_type,
            att.record_id as product_id,
            att.created_at as attached_at,
            p.name as product_name,
            p.sku as product_sku,
            p.status as product_status,
            p.image_url as current_product_image_url,
            b.id as blob_id,
            b.key as blob_key,
            b.filename,
            b.content_type,
            b.byte_size,
            b.checksum,
            b.service_name,
            b.metadata,
            b.created_at as blob_created_at
          FROM active_storage_attachments att
          JOIN active_storage_blobs b ON att.blob_id = b.id
          JOIN products p ON att.record_id = p.id
          WHERE att.id = {int(attachment_id)}
        ) t;
        """
        record = self.run_sql_json(sql)
        if not record or not isinstance(record, dict) or not record.get("attachment_id"):
            raise AvaliaBackendError(f"Anexo de mídia ID {attachment_id} não encontrado no ActiveStorage.")

        key = record.get("blob_key") or ""
        record["direct_url"] = get_spaces_url(key)
        byte_size = record.get("byte_size") or 0
        if byte_size > 1024 * 1024:
            record["formatted_size"] = f"{byte_size / (1024 * 1024):.2f} MB"
        else:
            record["formatted_size"] = f"{byte_size / 1024:.1f} KB"

        curr_url = record.get("current_product_image_url") or ""
        record["is_primary"] = bool(curr_url and (key in curr_url or record.get("filename") in curr_url))
        return record

    def admin_products_media_upload(
        self,
        product_id: int,
        file_path: str,
        set_primary: bool = False,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Upload a local image file to ActiveStorage/Spaces and attach to product [R2]."""
        if not dry_run:
            validate_reason(reason)

        if not os.path.isfile(file_path):
            raise AvaliaValidationError(f"Arquivo local não encontrado: {file_path}")

        try:
            with open(file_path, "rb") as f:
                content_bytes = f.read()
        except Exception as e:
            raise AvaliaBackendError(f"Não foi possível ler o arquivo local {file_path}: {e}")

        byte_size = len(content_bytes)
        if byte_size > IMAGE_MAX_SIZE:
            raise AvaliaValidationError(
                f"Arquivo excede o limite máximo de 5MB ({byte_size / (1024*1024):.2f}MB)."
            )

        filename = os.path.basename(file_path)
        guessed_type, _ = mimetypes.guess_type(filename)
        mime_type = guessed_type or "image/jpeg"
        if mime_type not in ALLOWED_IMAGE_CONTENT_TYPES:
            raise AvaliaValidationError(
                f"Tipo MIME '{mime_type}' inválido. Permitidos: {', '.join(sorted(ALLOWED_IMAGE_CONTENT_TYPES))}."
            )

        sql_check = f"""
        SELECT row_to_json(t) FROM (
          SELECT 
            p.id, p.name, p.sku, p.company_id, p.image_url,
            c.name as company_name,
            pl.name as plan_name,
            CASE WHEN pl.name ILIKE '%enterprise%' THEN 'enterprise' WHEN pl.name ILIKE '%pro%' THEN 'pro' ELSE 'free' END as plan_tier,
            (SELECT COUNT(*) FROM active_storage_attachments WHERE record_type = 'Product' AND record_id = p.id AND name = 'images') as current_image_count
          FROM products p
          LEFT JOIN companies c ON p.company_id = c.id
          LEFT JOIN plans pl ON c.plan_id = pl.id
          WHERE p.id = {int(product_id)}
        ) t;
        """
        record = self.run_sql_json(sql_check)
        if not record or not isinstance(record, dict) or not record.get("id"):
            raise AvaliaBackendError(f"Produto ID {product_id} não encontrado no catálogo.")

        company_id = record.get("company_id")
        plan_tier = (record.get("plan_tier") or "free").lower()
        limit = IMAGE_TIER_LIMITS.get(plan_tier, 1) if company_id else IMAGE_TIER_LIMITS["canonical"]
        current_count = int(record.get("current_image_count") or 0)

        if current_count >= limit:
            raise AvaliaValidationError(
                f"Produto já atingiu o limite de {limit} imagens para o plano '{record.get('plan_name') or plan_tier}'. Upgrade necessário."
            )

        key = "".join(secrets.choice("abcdefghijklmnopqrstuvwxyz0123456789") for _ in range(28))
        checksum = base64.b64encode(hashlib.md5(content_bytes).digest()).decode("ascii")
        direct_url = get_spaces_url(key)

        preview = {
            "product_id": int(product_id),
            "product_name": record.get("name"),
            "product_sku": record.get("sku"),
            "filename": filename,
            "byte_size": byte_size,
            "formatted_size": f"{byte_size / 1024:.1f} KB",
            "content_type": mime_type,
            "key": key,
            "checksum": checksum,
            "direct_url": direct_url,
            "set_primary": set_primary,
            "current_image_count": current_count,
            "max_allowed": limit,
            "slots_remaining": max(0, limit - current_count - 1),
            "applied": not dry_run,
        }

        if dry_run:
            return preview

        # Upload binary to DigitalOcean Spaces
        upload_spaces_object(key, content_bytes, content_type=mime_type)

        # Insert ActiveStorage DB records
        safe_fn = sql_literal(filename)
        primary_sql = f"UPDATE products SET image_url = '{direct_url}', updated_at = NOW() WHERE id = {int(product_id)};" if (set_primary or not record.get("image_url")) else ""
        sql_insert = f"""
        BEGIN;
        INSERT INTO active_storage_blobs (key, filename, content_type, metadata, byte_size, checksum, service_name, created_at)
        VALUES ('{key}', {safe_fn}, '{mime_type}', '{{"identified":true}}', {byte_size}, '{checksum}', 'spaces', NOW());

        INSERT INTO active_storage_attachments (name, record_type, record_id, blob_id, created_at)
        VALUES ('images', 'Product', {int(product_id)}, (SELECT id FROM active_storage_blobs WHERE key = '{key}'), NOW());

        {primary_sql}
        COMMIT;
        SELECT json_build_object('success', TRUE, 'key', '{key}')::text;
        """
        self.run_sql_json(sql_insert)
        return preview

    def admin_products_media_import_url(
        self,
        product_id: int,
        url: str,
        set_primary: bool = True,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Download remote image URL and attach to ActiveStorage product [R2]."""
        if not dry_run:
            validate_reason(reason)

        clean_url = (url or "").strip()
        if not (clean_url.startswith("http://") or clean_url.startswith("https://")):
            raise AvaliaValidationError("URL deve iniciar com http:// ou https://.")

        sql_check = f"""
        SELECT row_to_json(t) FROM (
          SELECT 
            p.id, p.name, p.sku, p.company_id, p.image_url,
            CASE WHEN pl.name ILIKE '%enterprise%' THEN 'enterprise' WHEN pl.name ILIKE '%pro%' THEN 'pro' ELSE 'free' END as plan_tier,
            (SELECT COUNT(*) FROM active_storage_attachments WHERE record_type = 'Product' AND record_id = p.id AND name = 'images') as current_image_count
          FROM products p
          LEFT JOIN companies c ON p.company_id = c.id
          LEFT JOIN plans pl ON c.plan_id = pl.id
          WHERE p.id = {int(product_id)}
        ) t;
        """
        record = self.run_sql_json(sql_check)
        if not record or not isinstance(record, dict) or not record.get("id"):
            raise AvaliaBackendError(f"Produto ID {product_id} não encontrado no catálogo.")

        company_id = record.get("company_id")
        plan_tier = (record.get("plan_tier") or "free").lower()
        limit = IMAGE_TIER_LIMITS.get(plan_tier, 1) if company_id else IMAGE_TIER_LIMITS["canonical"]
        current_count = int(record.get("current_image_count") or 0)

        if current_count >= limit:
            raise AvaliaValidationError(
                f"Produto já atingiu o limite de {limit} imagens. Upgrade de plano necessário."
            )

        url_path = urllib.parse.urlparse(clean_url).path
        inferred_filename = os.path.basename(url_path) or f"product_{product_id}_imported.jpg"
        guessed_type, _ = mimetypes.guess_type(inferred_filename)
        mime_type = guessed_type or "image/jpeg"

        preview = {
            "product_id": int(product_id),
            "product_name": record.get("name"),
            "product_sku": record.get("sku"),
            "source_url": clean_url,
            "inferred_filename": inferred_filename,
            "content_type": mime_type,
            "set_primary": set_primary,
            "current_image_count": current_count,
            "max_allowed": limit,
            "slots_remaining": max(0, limit - current_count - 1),
            "applied": not dry_run,
        }

        if dry_run:
            return preview

        req = urllib.request.Request(clean_url, headers={"User-Agent": "AvaliaSolar-EnterpriseMedia/1.0"})
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                content_bytes = resp.read()
                header_type = resp.headers.get("Content-Type")
                if header_type and header_type.split(";")[0].strip() in ALLOWED_IMAGE_CONTENT_TYPES:
                    mime_type = header_type.split(";")[0].strip()
        except Exception as e:
            raise AvaliaBackendError(f"Falha ao descarregar imagem da URL '{clean_url}': {e}")

        byte_size = len(content_bytes)
        if byte_size > IMAGE_MAX_SIZE:
            raise AvaliaValidationError(f"Imagem descarregada excede 5MB ({byte_size / (1024*1024):.2f}MB).")

        key = "".join(secrets.choice("abcdefghijklmnopqrstuvwxyz0123456789") for _ in range(28))
        checksum = base64.b64encode(hashlib.md5(content_bytes).digest()).decode("ascii")
        direct_url = get_spaces_url(key)

        upload_spaces_object(key, content_bytes, content_type=mime_type)

        safe_fn = sql_literal(inferred_filename)
        primary_sql = f"UPDATE products SET image_url = '{direct_url}', updated_at = NOW() WHERE id = {int(product_id)};" if (set_primary or not record.get("image_url")) else ""
        sql_insert = f"""
        BEGIN;
        INSERT INTO active_storage_blobs (key, filename, content_type, metadata, byte_size, checksum, service_name, created_at)
        VALUES ('{key}', {safe_fn}, '{mime_type}', '{{"identified":true,"imported_from_url":true}}', {byte_size}, '{checksum}', 'spaces', NOW());

        INSERT INTO active_storage_attachments (name, record_type, record_id, blob_id, created_at)
        VALUES ('images', 'Product', {int(product_id)}, (SELECT id FROM active_storage_blobs WHERE key = '{key}'), NOW());

        {primary_sql}
        COMMIT;
        SELECT json_build_object('success', TRUE, 'key', '{key}')::text;
        """
        self.run_sql_json(sql_insert)
        preview["key"] = key
        preview["checksum"] = checksum
        preview["direct_url"] = direct_url
        preview["byte_size"] = byte_size
        return preview

    def admin_products_media_bulk_upload(
        self,
        dir_path: str,
        match_by: str = "sku",
        set_primary: bool = False,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Scan directory, match files to products by SKU or ID, and batch upload [R2]."""
        if not dry_run:
            validate_reason(reason)

        if not os.path.isdir(dir_path):
            raise AvaliaValidationError(f"Diretório não encontrado: {dir_path}")

        valid_exts = {".jpg", ".jpeg", ".png", ".webp"}
        files_found = [
            f for f in os.listdir(dir_path)
            if os.path.isfile(os.path.join(dir_path, f)) and os.path.splitext(f)[1].lower() in valid_exts
        ]

        # Fetch products map
        sql_prods = """
        SELECT COALESCE(json_agg(t), '[]'::json) FROM (
          SELECT p.id, p.sku, p.name, p.company_id,
            COALESCE(CASE WHEN pl.name ILIKE '%enterprise%' THEN 'enterprise' WHEN pl.name ILIKE '%pro%' THEN 'pro' ELSE 'free' END, 'free') as plan_tier,
            (SELECT COUNT(*) FROM active_storage_attachments WHERE record_type = 'Product' AND record_id = p.id AND name = 'images') as current_count
          FROM products p
          LEFT JOIN companies c ON p.company_id = c.id
          LEFT JOIN plans pl ON c.plan_id = pl.id
        ) t;
        """
        prods_list = self.run_sql_json(sql_prods) or []
        sku_map = {str(p.get("sku", "")).upper(): p for p in prods_list if p.get("sku")}
        id_map = {int(p["id"]): p for p in prods_list if p.get("id")}

        matches = []
        unmatched = []

        for f in sorted(files_found):
            full_path = os.path.join(dir_path, f)
            stem, ext = os.path.splitext(f)
            matched_prod = None

            if match_by == "sku":
                clean_stem = stem.upper().split("_")[0]
                matched_prod = sku_map.get(clean_stem) or sku_map.get(stem.upper())
            else:
                digits = "".join([c for c in stem if c.isdigit()])
                if digits and int(digits) in id_map:
                    matched_prod = id_map[int(digits)]

            if not matched_prod:
                unmatched.append({"filename": f, "path": full_path, "reason": "Produto não encontrado"})
                continue

            tier = matched_prod.get("plan_tier", "free").lower()
            limit = IMAGE_TIER_LIMITS.get(tier, 1) if matched_prod.get("company_id") else IMAGE_TIER_LIMITS["canonical"]
            current_c = int(matched_prod.get("current_count") or 0)
            eligible = current_c < limit

            matches.append({
                "filename": f,
                "file_path": full_path,
                "product_id": matched_prod["id"],
                "product_sku": matched_prod.get("sku"),
                "product_name": matched_prod.get("name"),
                "eligible": eligible,
                "current_count": current_c,
                "limit": limit,
            })

        summary = {
            "dir_path": dir_path,
            "match_by": match_by,
            "total_files_found": len(files_found),
            "matched_files": len(matches),
            "eligible_for_upload": sum(1 for m in matches if m["eligible"]),
            "unmatched_files": len(unmatched),
            "applied": not dry_run,
            "matches": matches,
            "unmatched": unmatched,
        }

        if dry_run:
            return summary

        # In apply mode, upload eligible items
        uploaded = 0
        for m in matches:
            if not m["eligible"]:
                continue
            self.admin_products_media_upload(
                product_id=m["product_id"],
                file_path=m["file_path"],
                set_primary=set_primary,
                reason=reason,
                dry_run=False,
            )
            uploaded += 1

        summary["uploaded_count"] = uploaded
        return summary

    def admin_products_media_remove(
        self,
        attachment_id: int,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Remove a product ActiveStorage attachment and purge orphan blob [R2]."""
        if not dry_run:
            validate_reason(reason)

        sql_check = f"""
        SELECT row_to_json(t) FROM (
          SELECT att.id as attachment_id, att.record_id as product_id, att.blob_id,
                 b.key as blob_key, b.filename, p.name as product_name, p.sku as product_sku, p.image_url,
                 (SELECT COUNT(*) FROM active_storage_attachments WHERE blob_id = att.blob_id) as total_blob_references
          FROM active_storage_attachments att
          JOIN active_storage_blobs b ON att.blob_id = b.id
          JOIN products p ON att.record_id = p.id
          WHERE att.id = {int(attachment_id)}
        ) t;
        """
        record = self.run_sql_json(sql_check)
        if not record or not isinstance(record, dict) or not record.get("attachment_id"):
            raise AvaliaBackendError(f"Anexo de mídia ID {attachment_id} não encontrado.")

        blob_key = record.get("blob_key") or ""
        is_orphan = int(record.get("total_blob_references") or 1) <= 1

        preview = {
            "attachment_id": int(attachment_id),
            "product_id": record.get("product_id"),
            "product_name": record.get("product_name"),
            "product_sku": record.get("product_sku"),
            "filename": record.get("filename"),
            "blob_key": blob_key,
            "is_orphan_after_delete": is_orphan,
            "applied": not dry_run,
        }

        if dry_run:
            return preview

        # Delete from DB
        sql_delete = f"""
        BEGIN;
        DELETE FROM active_storage_attachments WHERE id = {int(attachment_id)};
        {f"DELETE FROM active_storage_blobs WHERE id = {int(record['blob_id'])};" if is_orphan else ""}
        COMMIT;
        SELECT json_build_object('success', TRUE, 'deleted_attachment_id', {int(attachment_id)})::text;
        """
        self.run_sql_json(sql_delete)

        # If orphan, delete from Spaces
        if is_orphan and blob_key:
            try:
                delete_spaces_object(blob_key)
            except Exception:
                pass

        return preview

    def admin_products_media_primary(
        self,
        product_id: int,
        attachment_id: int,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Set a specific attachment as the primary display image for the product [R2]."""
        if not dry_run:
            validate_reason(reason)

        sql_check = f"""
        SELECT row_to_json(t) FROM (
          SELECT att.id, b.key, b.filename, p.name as product_name, p.sku as product_sku, p.image_url as current_image_url
          FROM active_storage_attachments att
          JOIN active_storage_blobs b ON att.blob_id = b.id
          JOIN products p ON att.record_id = p.id
          WHERE att.id = {int(attachment_id)} AND p.id = {int(product_id)}
        ) t;
        """
        record = self.run_sql_json(sql_check)
        if not record or not isinstance(record, dict) or not record.get("id"):
            raise AvaliaBackendError(
                f"Anexo ID {attachment_id} não pertence ao produto ID {product_id}."
            )

        new_url = get_spaces_url(record["key"])
        preview = {
            "product_id": int(product_id),
            "attachment_id": int(attachment_id),
            "filename": record.get("filename"),
            "old_image_url": record.get("current_image_url"),
            "new_image_url": new_url,
            "applied": not dry_run,
        }

        if dry_run:
            return preview

        sql_update = f"""
        UPDATE products SET image_url = '{new_url}', updated_at = NOW() WHERE id = {int(product_id)};
        SELECT json_build_object('success', TRUE, 'product_id', {int(product_id)})::text;
        """
        self.run_sql_json(sql_update)
        return preview

    def admin_products_media_optimize(self, product_id: Optional[int] = None) -> Dict[str, Any]:
        """Audit product images and calculate optimization potential (WebP conversion, resize) [R0]."""
        filter_clause = f"AND p.id = {int(product_id)}" if product_id else ""
        sql = f"""
        SELECT COALESCE(json_agg(t), '[]'::json) FROM (
          SELECT 
            att.id as attachment_id,
            p.id as product_id,
            p.name as product_name,
            p.sku as product_sku,
            b.id as blob_id,
            b.key as blob_key,
            b.filename,
            b.content_type,
            b.byte_size
          FROM active_storage_attachments att
          JOIN active_storage_blobs b ON att.blob_id = b.id
          JOIN products p ON att.record_id = p.id
          WHERE att.record_type = 'Product' AND att.name = 'images'
          {filter_clause}
          ORDER BY b.byte_size DESC
        ) t;
        """
        raw = self.run_sql_json(sql)
        items = raw if isinstance(raw, list) else []

        candidates = []
        total_wasted_bytes = 0

        for it in items:
            ctype = (it.get("content_type") or "").lower()
            size = it.get("byte_size") or 0
            fn = it.get("filename") or ""

            issues = []
            est_saving = 0

            if "png" in ctype and size > 200 * 1024:
                issues.append("PNG pesado: converter para WebP")
                est_saving = int(size * 0.70)
            elif ("jpeg" in ctype or "jpg" in ctype) and size > 400 * 1024:
                issues.append("JPEG pesado: comprimir ou converter para WebP")
                est_saving = int(size * 0.50)

            if " " in fn or "%20" in fn:
                issues.append("Espaços no nome do arquivo")

            if issues:
                total_wasted_bytes += est_saving
                candidates.append({
                    "attachment_id": it["attachment_id"],
                    "product_id": it["product_id"],
                    "product_name": it["product_name"],
                    "product_sku": it["product_sku"],
                    "filename": fn,
                    "content_type": ctype,
                    "byte_size": size,
                    "formatted_size": f"{size / 1024:.1f} KB",
                    "issues": issues,
                    "estimated_savings_kb": round(est_saving / 1024, 1),
                })

        return {
            "total_images_scanned": len(items),
            "optimization_candidates_count": len(candidates),
            "potential_storage_saved_mb": round(total_wasted_bytes / (1024 * 1024), 2),
            "candidates": candidates,
        }

    def admin_products_media_duplicates(self) -> Dict[str, Any]:
        """Detect duplicate product images by identical MD5 checksum [R0]."""
        sql = """
        SELECT COALESCE(json_agg(t), '[]'::json) FROM (
          SELECT 
            b.checksum,
            b.byte_size,
            b.filename,
            COUNT(DISTINCT att.id) as attachment_count,
            COUNT(DISTINCT p.id) as product_count,
            json_agg(json_build_object(
              'attachment_id', att.id,
              'product_id', p.id,
              'product_name', p.name,
              'product_sku', p.sku
            )) as appearances
          FROM active_storage_attachments att
          JOIN active_storage_blobs b ON att.blob_id = b.id
          JOIN products p ON att.record_id = p.id
          WHERE att.record_type = 'Product' AND att.name = 'images'
          GROUP BY b.checksum, b.byte_size, b.filename
          HAVING COUNT(DISTINCT att.id) > 1
          ORDER BY b.byte_size DESC
        ) t;
        """
        raw = self.run_sql_json(sql)
        clusters = raw if isinstance(raw, list) else []

        wasted_bytes = sum((c.get("attachment_count", 1) - 1) * c.get("byte_size", 0) for c in clusters)
        return {
            "duplicate_clusters_count": len(clusters),
            "wasted_storage_mb": round(wasted_bytes / (1024 * 1024), 2),
            "clusters": clusters,
        }

    def admin_products_media_missing(self) -> Dict[str, Any]:
        """List products lacking ActiveStorage images and valid image_url [R0]."""
        sql = """
        SELECT COALESCE(json_agg(t), '[]'::json) FROM (
          SELECT 
            p.id, p.name, p.sku, p.status, p.company_id, c.name as company_name, p.image_url,
            (SELECT COUNT(*) FROM active_storage_attachments WHERE record_type = 'Product' AND record_id = p.id AND name = 'images') as attachment_count
          FROM products p
          LEFT JOIN companies c ON p.company_id = c.id
          ORDER BY p.status = 'active' DESC, p.id ASC
        ) t;
        """
        prods = self.run_sql_json(sql) or []
        missing = []
        covered = []

        for p in prods:
            has_attach = int(p.get("attachment_count") or 0) > 0
            has_url = bool(p.get("image_url") and not "placeholder" in p.get("image_url"))
            if has_attach or has_url:
                covered.append(p)
            else:
                missing.append({
                    "id": p["id"],
                    "name": p["name"],
                    "sku": p["sku"],
                    "status": p["status"],
                    "company_name": p.get("company_name") or "Canonical (Plataforma)",
                })

        total = len(prods)
        coverage_pct = round((len(covered) / total * 100), 1) if total > 0 else 0.0

        return {
            "total_products": total,
            "covered_products": len(covered),
            "missing_products": len(missing),
            "coverage_percentage": coverage_pct,
            "missing": missing,
        }

    def admin_products_media_doctor(self) -> Dict[str, Any]:
        """System diagnostic of ActiveStorage, Spaces storage health and media coverage [R0]."""
        sql = """
        SELECT json_build_object(
          'total_blobs', (SELECT COUNT(*) FROM active_storage_blobs),
          'total_attachments', (SELECT COUNT(*) FROM active_storage_attachments),
          'orphan_blobs', (SELECT COUNT(*) FROM active_storage_blobs b WHERE NOT EXISTS (SELECT 1 FROM active_storage_attachments WHERE blob_id = b.id)),
          'total_storage_bytes', COALESCE((SELECT SUM(byte_size) FROM active_storage_blobs), 0),
          'services', (SELECT COALESCE(json_agg(s), '[]'::json) FROM (SELECT service_name, COUNT(*) as count, SUM(byte_size) as bytes FROM active_storage_blobs GROUP BY service_name) s),
          'records', (SELECT COALESCE(json_agg(r), '[]'::json) FROM (SELECT record_type, name, COUNT(*) as count FROM active_storage_attachments GROUP BY record_type, name) r),
          'products_total', (SELECT COUNT(*) FROM products),
          'products_with_media', (SELECT COUNT(DISTINCT record_id) FROM active_storage_attachments WHERE record_type = 'Product' AND name = 'images'),
          'companies_total', (SELECT COUNT(*) FROM companies),
          'companies_with_logo', (SELECT COUNT(DISTINCT record_id) FROM active_storage_attachments WHERE record_type = 'Company' AND name = 'logo')
        );
        """
        raw = self.run_sql_json(sql)
        data = raw if isinstance(raw, dict) else {}

        orphan_count = data.get("orphan_blobs") or 0
        p_total = data.get("products_total") or 0
        p_with = data.get("products_with_media") or 0
        p_pct = round(p_with / p_total * 100, 1) if p_total > 0 else 0.0

        c_total = data.get("companies_total") or 0
        c_with = data.get("companies_with_logo") or 0
        c_pct = round(c_with / c_total * 100, 1) if c_total > 0 else 0.0

        status = "HEALTHY"
        recommendations = []

        if orphan_count > 100:
            status = "WARN"
            recommendations.append(f"{orphan_count} blobs órfãos detectados. Executar expurgo periódico.")

        if p_pct < 80.0:
            recommendations.append(f"Cobertura de mídia em produtos é {p_pct}%. Preencher com bulk-upload.")

        if c_pct < 60.0:
            recommendations.append(f"Cobertura de logos de empresas é {c_pct}%. Incentivar upload no onboarding.")

        data["status"] = status
        data["product_media_coverage_pct"] = p_pct
        data["company_logo_coverage_pct"] = c_pct
        data["recommendations"] = recommendations
        data["spaces_bucket"] = os.getenv("SPACES_BUCKET", SPACES_DEFAULT_BUCKET)
        data["spaces_region"] = os.getenv("SPACES_REGION", SPACES_DEFAULT_REGION)
        return data



    def admin_products_media_import_csv(
        self,
        csv_path: str,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Import multiple product media items from CSV file [R2]."""
        if not dry_run:
            validate_reason(reason)

        if not os.path.isfile(csv_path):
            raise AvaliaValidationError(f"Arquivo CSV não encontrado: {csv_path}")

        rows = []
        with open(csv_path, mode="r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for r in reader:
                rows.append(r)

        if not rows:
            raise AvaliaValidationError("O arquivo CSV está vazio.")

        items = []
        for idx, row in enumerate(rows, start=1):
            pid = row.get("product_id") or row.get("id")
            sku = row.get("sku")
            url_or_path = row.get("url") or row.get("path") or row.get("file") or row.get("file_path")
            set_prim = str(row.get("set_primary", "false")).lower() in ("true", "1", "yes", "sim")
            alt_txt = row.get("alt_text") or ""
            items.append({
                "line": idx,
                "product_id": int(pid) if pid and str(pid).isdigit() else None,
                "sku": sku,
                "url_or_path": url_or_path,
                "set_primary": set_prim,
                "alt_text": alt_txt,
            })

        preview = {
            "csv_path": csv_path,
            "total_rows": len(items),
            "valid_rows": [it for it in items if (it["product_id"] or it["sku"]) and it["url_or_path"]],
            "invalid_rows": [it for it in items if not (it["product_id"] or it["sku"]) or not it["url_or_path"]],
            "applied": not dry_run,
        }

        if dry_run:
            return preview

        results = []
        success_count = 0
        error_count = 0
        for item in preview["valid_rows"]:
            try:
                target_pid = item["product_id"]
                if not target_pid and item["sku"]:
                    lookup = self.run_sql_json(f"SELECT id FROM products WHERE sku = {sql_literal(item['sku'])} LIMIT 1;")
                    if lookup and isinstance(lookup, dict) and lookup.get("id"):
                        target_pid = int(lookup["id"])
                    else:
                        raise AvaliaBackendError(f"SKU {item['sku']} não encontrado.")

                target = item["url_or_path"]
                if target.startswith("http://") or target.startswith("https://"):
                    res = self.admin_products_media_import_url(
                        product_id=target_pid,
                        url=target,
                        set_primary=item["set_primary"],
                        reason=reason,
                        dry_run=False,
                    )
                else:
                    res = self.admin_products_media_upload(
                        product_id=target_pid,
                        file_path=target,
                        set_primary=item["set_primary"],
                        alt_text=item["alt_text"],
                        reason=reason,
                        dry_run=False,
                    )
                results.append({"line": item["line"], "status": "SUCCESS", "data": res})
                success_count += 1
            except Exception as e:
                results.append({"line": item["line"], "status": "ERROR", "error": str(e)})
                error_count += 1

        preview["results"] = results
        preview["success_count"] = success_count
        preview["error_count"] = error_count
        return preview

    def admin_products_media_replace(
        self,
        product_id: int,
        attachment_id: int,
        file_path_or_url: str,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Replace an existing product image attachment with new media [R2]."""
        if not dry_run:
            validate_reason(reason)

        sql_check = f"""
        SELECT row_to_json(t) FROM (
          SELECT 
            a.id as attachment_id, a.record_id as product_id, a.name, b.id as blob_id, b.key, b.filename, b.byte_size, b.content_type,
            p.name as product_name, p.image_url
          FROM active_storage_attachments a
          JOIN active_storage_blobs b ON a.blob_id = b.id
          JOIN products p ON a.record_id = p.id
          WHERE a.id = {int(attachment_id)} AND a.record_type = 'Product' AND a.record_id = {int(product_id)}
        ) t;
        """
        curr = self.run_sql_json(sql_check)
        if not curr or not isinstance(curr, dict) or not curr.get("attachment_id"):
            raise AvaliaBackendError(f"Anexo ID {attachment_id} não pertence ao Produto ID {product_id}.")

        is_remote = file_path_or_url.startswith("http://") or file_path_or_url.startswith("https://")
        if not is_remote and not os.path.isfile(file_path_or_url):
            raise AvaliaValidationError(f"Arquivo local não encontrado: {file_path_or_url}")

        preview = {
            "product_id": int(product_id),
            "product_name": curr.get("product_name"),
            "attachment_id": int(attachment_id),
            "old_blob_id": curr.get("blob_id"),
            "old_filename": curr.get("filename"),
            "old_key": curr.get("key"),
            "new_source": file_path_or_url,
            "is_remote": is_remote,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        if is_remote:
            req = urllib.request.Request(file_path_or_url, headers={"User-Agent": "AvaliaSolar-CLI/1.0"})
            with urllib.request.urlopen(req, timeout=15) as resp:
                content_bytes = resp.read()
                header_type = resp.headers.get("Content-Type")
                mime_type = header_type.split(";")[0].strip() if header_type else "image/jpeg"
            inferred_filename = os.path.basename(urllib.parse.urlparse(file_path_or_url).path) or f"replaced_{product_id}.jpg"
        else:
            with open(file_path_or_url, "rb") as f:
                content_bytes = f.read()
            mime_type, _ = mimetypes.guess_type(file_path_or_url)
            mime_type = mime_type or "image/jpeg"
            inferred_filename = os.path.basename(file_path_or_url)

        if len(content_bytes) > IMAGE_MAX_SIZE:
            raise AvaliaValidationError("Nova imagem excede o limite máximo de 5MB.")

        new_key = "".join(secrets.choice("abcdefghijklmnopqrstuvwxyz0123456789") for _ in range(28))
        checksum = base64.b64encode(hashlib.md5(content_bytes).digest()).decode("ascii")
        direct_url = get_spaces_url(new_key)

        upload_spaces_object(new_key, content_bytes, content_type=mime_type)

        safe_fn = sql_literal(inferred_filename)
        sql_replace = f"""
        BEGIN;
        INSERT INTO active_storage_blobs (key, filename, content_type, metadata, byte_size, checksum, service_name, created_at)
        VALUES ('{new_key}', {safe_fn}, '{mime_type}', '{{"replaced":true,"original_blob_id":{curr.get("blob_id")}}}', {len(content_bytes)}, '{checksum}', 'spaces', NOW());

        UPDATE active_storage_attachments
        SET blob_id = (SELECT id FROM active_storage_blobs WHERE key = '{new_key}')
        WHERE id = {int(attachment_id)};

        COMMIT;
        SELECT json_build_object('success', TRUE, 'new_key', '{new_key}')::text;
        """
        self.run_sql_json(sql_replace)

        old_k = curr.get("key")
        if old_k and old_k != new_key:
            try:
                delete_spaces_object(old_k)
            except Exception:
                pass

        preview["new_key"] = new_key
        preview["new_direct_url"] = direct_url
        preview["new_checksum"] = checksum
        preview["new_byte_size"] = len(content_bytes)
        return preview

    def admin_products_media_reorder(
        self,
        product_id: int,
        attachment_ids: List[int],
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Reorder gallery images for product and set primary image to first in sequence [R2]."""
        if not dry_run:
            validate_reason(reason)

        if not attachment_ids:
            raise AvaliaValidationError("Lista de attachment_ids não pode ser vazia.")

        sql_check = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT a.id as attachment_id, b.id as blob_id, b.key, b.filename
          FROM active_storage_attachments a
          JOIN active_storage_blobs b ON a.blob_id = b.id
          WHERE a.record_type = 'Product' AND a.record_id = {int(product_id)} AND a.name = 'images'
        ) t;
        """
        existing = self.run_sql_json(sql_check)
        existing_map = {item["attachment_id"]: item for item in (existing if isinstance(existing, list) else [])}

        missing = [aid for aid in attachment_ids if aid not in existing_map]
        if missing:
            raise AvaliaValidationError(f"Anexos não pertencem ao Produto {product_id}: {missing}")

        order_plan = []
        for pos, aid in enumerate(attachment_ids, start=1):
            info = existing_map[aid]
            order_plan.append({
                "position": pos,
                "attachment_id": aid,
                "blob_id": info["blob_id"],
                "filename": info["filename"],
                "key": info["key"],
                "direct_url": get_spaces_url(info["key"]),
            })

        preview = {
            "product_id": int(product_id),
            "new_order": order_plan,
            "new_primary_url": order_plan[0]["direct_url"] if order_plan else None,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        updates = []
        for item in order_plan:
            pos = item["position"]
            bid = item["blob_id"]
            updates.append(f"""
            UPDATE active_storage_blobs 
            SET metadata = COALESCE(metadata::jsonb, '{{}}'::jsonb) || '{{"position": {pos}}}'::jsonb 
            WHERE id = {bid};
            """)

        first_url = order_plan[0]["direct_url"]
        sql_run = f"""
        BEGIN;
        {''.join(updates)}
        UPDATE products SET image_url = '{first_url}', updated_at = NOW() WHERE id = {int(product_id)};
        COMMIT;
        SELECT json_build_object('success', TRUE)::text;
        """
        self.run_sql_json(sql_run)
        return preview

    def admin_products_media_broken(self, timeout_seconds: int = 5) -> Dict[str, Any]:
        """Scan catalog product image URLs and detect broken (404/unreachable) links [R0]."""
        sql = """
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT p.id, p.name, p.sku, p.image_url,
            COALESCE((
              SELECT json_agg(row_to_json(att)) FROM (
                SELECT a.id as attachment_id, b.key, b.filename
                FROM active_storage_attachments a
                JOIN active_storage_blobs b ON a.blob_id = b.id
                WHERE a.record_type = 'Product' AND a.record_id = p.id AND a.name = 'images'
              ) att
            ), '[]'::json) as attachments
          FROM products p
          ORDER BY p.id ASC
        ) t;
        """
        products = self.run_sql_json(sql)
        items = products if isinstance(products, list) else []

        broken_list = []
        healthy_count = 0
        tested_count = 0

        for p in items:
            urls_to_test = []
            img_url = (p.get("image_url") or "").strip()
            if img_url and (img_url.startswith("http://") or img_url.startswith("https://")):
                urls_to_test.append(("image_url", img_url, None))

            for att in (p.get("attachments") or []):
                k = att.get("key")
                if k:
                    direct = get_spaces_url(k)
                    urls_to_test.append(("attachment", direct, att.get("attachment_id")))

            for utype, url, att_id in urls_to_test:
                tested_count += 1
                req = urllib.request.Request(url, headers={"User-Agent": "AvaliaSolar-HealthCheck/1.0"})
                is_broken = False
                error_msg = ""
                status_code = None

                try:
                    req.get_method = lambda: "HEAD"
                    with urllib.request.urlopen(req, timeout=timeout_seconds) as resp:
                        status_code = resp.status
                        if status_code >= 400:
                            is_broken = True
                            error_msg = f"HTTP {status_code}"
                except urllib.error.HTTPError as he:
                    status_code = he.code
                    is_broken = True
                    error_msg = f"HTTP {he.code} {he.reason}"
                except Exception as e:
                    is_broken = True
                    error_msg = str(e)

                if is_broken:
                    broken_list.append({
                        "product_id": p.get("id"),
                        "product_name": p.get("name"),
                        "product_sku": p.get("sku"),
                        "type": utype,
                        "attachment_id": att_id,
                        "url": url,
                        "status_code": status_code,
                        "error": error_msg,
                        "recommendation": "Substituir URL quebrada via 'avalia products media import-url' ou 'replace'.",
                    })
                else:
                    healthy_count += 1

        return {
            "total_tested": tested_count,
            "healthy_count": healthy_count,
            "broken_count": len(broken_list),
            "broken_items": broken_list,
            "status": "WARN" if broken_list else "HEALTHY",
        }

    def admin_products_media_low_resolution(
        self,
        min_width: int = 800,
        min_height: int = 800,
    ) -> Dict[str, Any]:
        """Audit product images below catalog resolution threshold (<800x800 or <30KB) [R0]."""
        sql = """
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT 
            p.id as product_id, p.name as product_name, p.sku,
            a.id as attachment_id, b.id as blob_id, b.filename, b.byte_size, b.content_type, b.key,
            b.metadata
          FROM products p
          JOIN active_storage_attachments a ON a.record_type = 'Product' AND a.record_id = p.id AND a.name = 'images'
          JOIN active_storage_blobs b ON a.blob_id = b.id
          ORDER BY p.id, a.id
        ) t;
        """
        records = self.run_sql_json(sql)
        items = records if isinstance(records, list) else []

        low_res = []
        for it in items:
            meta = it.get("metadata") or {}
            if isinstance(meta, str):
                try:
                    meta = json.loads(meta)
                except Exception:
                    meta = {}
            width = meta.get("width")
            height = meta.get("height")
            byte_size = it.get("byte_size") or 0

            is_low = False
            reasons = []
            if width and width < min_width:
                is_low = True
                reasons.append(f"Largura {width}px < {min_width}px")
            if height and height < min_height:
                is_low = True
                reasons.append(f"Altura {height}px < {min_height}px")
            if byte_size < 30 * 1024:
                is_low = True
                reasons.append(f"Tamanho reduzido ({byte_size / 1024:.1f} KB)")

            if is_low:
                low_res.append({
                    "product_id": it["product_id"],
                    "product_name": it["product_name"],
                    "sku": it["sku"],
                    "attachment_id": it["attachment_id"],
                    "filename": it["filename"],
                    "byte_size": byte_size,
                    "width": width,
                    "height": height,
                    "reasons": reasons,
                    "direct_url": get_spaces_url(it["key"]),
                })

        return {
            "total_images_checked": len(items),
            "low_resolution_count": len(low_res),
            "min_width": min_width,
            "min_height": min_height,
            "items": low_res,
            "status": "WARN" if low_res else "HEALTHY",
        }

    def admin_products_media_alt_text(
        self,
        product_id: int,
        attachment_id: Optional[int] = None,
        alt_text: Optional[str] = None,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Inspect, audit, or update SEO/accessibility alt-text for product media [R1/R2]."""
        att_filter = f"AND a.id = {int(attachment_id)}" if attachment_id else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT 
            p.id as product_id, p.name as product_name, p.sku,
            a.id as attachment_id, b.id as blob_id, b.filename, b.key, b.metadata
          FROM products p
          JOIN active_storage_attachments a ON a.record_type = 'Product' AND a.record_id = p.id AND a.name = 'images'
          JOIN active_storage_blobs b ON a.blob_id = b.id
          WHERE p.id = {int(product_id)} {att_filter}
          ORDER BY a.id
        ) t;
        """
        records = self.run_sql_json(sql)
        items = records if isinstance(records, list) else []
        if not items:
            raise AvaliaBackendError(f"Nenhum anexo encontrado para o Produto ID {product_id}.")

        parsed = []
        for it in items:
            meta = it.get("metadata") or {}
            if isinstance(meta, str):
                try:
                    meta = json.loads(meta)
                except Exception:
                    meta = {}
            current_alt = meta.get("alt_text") or meta.get("caption") or ""
            parsed.append({
                "attachment_id": it["attachment_id"],
                "blob_id": it["blob_id"],
                "filename": it["filename"],
                "current_alt_text": current_alt,
                "has_alt_text": bool(current_alt),
            })

        if alt_text is None:
            return {
                "product_id": int(product_id),
                "attachments": parsed,
                "missing_alt_count": len([p for p in parsed if not p["has_alt_text"]]),
            }

        if not dry_run:
            validate_reason(reason)

        preview = {
            "product_id": int(product_id),
            "target_attachments": parsed,
            "new_alt_text": alt_text,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        updates = []
        safe_alt = alt_text.replace("'", "''")
        for it in parsed:
            bid = it["blob_id"]
            updates.append(f"""
            UPDATE active_storage_blobs
            SET metadata = COALESCE(metadata::jsonb, '{{}}'::jsonb) || '{{"alt_text": "{safe_alt}"}}'::jsonb
            WHERE id = {bid};
            """)

        sql_run = f"""
        BEGIN;
        {''.join(updates)}
        COMMIT;
        SELECT json_build_object('success', TRUE)::text;
        """
        self.run_sql_json(sql_run)
        return preview

    def admin_products_media_convert(
        self,
        product_id: int,
        attachment_id: int,
        target_format: str = "webp",
        quality: int = 85,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Convert product image format (e.g. to WebP/JPEG) using Pillow [R2]."""
        if not dry_run:
            validate_reason(reason)

        target_fmt = target_format.lower().strip()
        if target_fmt not in ("webp", "jpeg", "jpg", "png"):
            raise AvaliaValidationError(f"Formato inválido '{target_format}'. Permitidos: webp, jpeg, png.")

        sql_check = f"""
        SELECT row_to_json(t) FROM (
          SELECT a.id as attachment_id, a.record_id as product_id, b.id as blob_id, b.key, b.filename, b.byte_size, b.content_type
          FROM active_storage_attachments a
          JOIN active_storage_blobs b ON a.blob_id = b.id
          WHERE a.id = {int(attachment_id)} AND a.record_type = 'Product' AND a.record_id = {int(product_id)}
        ) t;
        """
        curr = self.run_sql_json(sql_check)
        if not curr or not isinstance(curr, dict) or not curr.get("attachment_id"):
            raise AvaliaBackendError(f"Anexo ID {attachment_id} não pertence ao Produto ID {product_id}.")

        key = curr.get("key")
        content_bytes = download_spaces_object(key)
        new_bytes, new_mime, width, height = transform_image_pillow(content_bytes, target_format=target_fmt, quality=quality)

        preview = {
            "product_id": int(product_id),
            "attachment_id": int(attachment_id),
            "original_format": curr.get("content_type"),
            "original_byte_size": curr.get("byte_size"),
            "target_format": target_fmt,
            "target_mime": new_mime,
            "new_byte_size": len(new_bytes),
            "savings_pct": round((1.0 - (len(new_bytes) / (curr.get("byte_size") or 1))) * 100, 1),
            "dimensions": f"{width}x{height}",
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        new_key = "".join(secrets.choice("abcdefghijklmnopqrstuvwxyz0123456789") for _ in range(28))
        checksum = base64.b64encode(hashlib.md5(new_bytes).digest()).decode("ascii")
        upload_spaces_object(new_key, new_bytes, content_type=new_mime)

        ext = "webp" if target_fmt == "webp" else ("jpg" if target_fmt in ("jpeg", "jpg") else "png")
        base_name = os.path.splitext(curr.get("filename") or "image")[0]
        new_filename = f"{base_name}.{ext}"
        safe_fn = sql_literal(new_filename)

        sql_up = f"""
        BEGIN;
        INSERT INTO active_storage_blobs (key, filename, content_type, metadata, byte_size, checksum, service_name, created_at)
        VALUES ('{new_key}', {safe_fn}, '{new_mime}', '{{"converted_from": "{curr.get("content_type")}", "width": {width}, "height": {height}}}', {len(new_bytes)}, '{checksum}', 'spaces', NOW());

        UPDATE active_storage_attachments
        SET blob_id = (SELECT id FROM active_storage_blobs WHERE key = '{new_key}')
        WHERE id = {int(attachment_id)};
        COMMIT;
        SELECT json_build_object('success', TRUE)::text;
        """
        self.run_sql_json(sql_up)
        try:
            delete_spaces_object(key)
        except Exception:
            pass
        preview["new_key"] = new_key
        preview["new_direct_url"] = get_spaces_url(new_key)
        return preview

    def admin_products_media_compress(
        self,
        product_id: int,
        attachment_id: int,
        quality: int = 80,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Recompress product image to reduce byte size while preserving visual quality [R2]."""
        if not dry_run:
            validate_reason(reason)

        sql_check = f"""
        SELECT row_to_json(t) FROM (
          SELECT a.id as attachment_id, a.record_id as product_id, b.id as blob_id, b.key, b.filename, b.byte_size, b.content_type
          FROM active_storage_attachments a
          JOIN active_storage_blobs b ON a.blob_id = b.id
          WHERE a.id = {int(attachment_id)} AND a.record_type = 'Product' AND a.record_id = {int(product_id)}
        ) t;
        """
        curr = self.run_sql_json(sql_check)
        if not curr or not isinstance(curr, dict) or not curr.get("attachment_id"):
            raise AvaliaBackendError(f"Anexo ID {attachment_id} não pertence ao Produto ID {product_id}.")

        key = curr.get("key")
        content_bytes = download_spaces_object(key)
        new_bytes, new_mime, width, height = transform_image_pillow(content_bytes, quality=quality)

        preview = {
            "product_id": int(product_id),
            "attachment_id": int(attachment_id),
            "original_byte_size": curr.get("byte_size"),
            "compressed_byte_size": len(new_bytes),
            "quality": quality,
            "savings_pct": round((1.0 - (len(new_bytes) / (curr.get("byte_size") or 1))) * 100, 1),
            "dimensions": f"{width}x{height}",
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        new_key = "".join(secrets.choice("abcdefghijklmnopqrstuvwxyz0123456789") for _ in range(28))
        checksum = base64.b64encode(hashlib.md5(new_bytes).digest()).decode("ascii")
        upload_spaces_object(new_key, new_bytes, content_type=new_mime)

        sql_up = f"""
        BEGIN;
        UPDATE active_storage_blobs
        SET key = '{new_key}', byte_size = {len(new_bytes)}, checksum = '{checksum}',
            metadata = COALESCE(metadata::jsonb, '{{}}'::jsonb) || '{{"compressed_quality": {quality}, "width": {width}, "height": {height}}}'::jsonb
        WHERE id = {curr.get("blob_id")};
        COMMIT;
        SELECT json_build_object('success', TRUE)::text;
        """
        self.run_sql_json(sql_up)
        try:
            delete_spaces_object(key)
        except Exception:
            pass
        preview["new_key"] = new_key
        return preview

    def admin_products_media_resize(
        self,
        product_id: int,
        attachment_id: int,
        width: int,
        height: int,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Resize product image to specific width and height [R2]."""
        if not dry_run:
            validate_reason(reason)

        if width <= 0 or height <= 0:
            raise AvaliaValidationError("Dimensões de largura e altura devem ser maiores que zero.")

        sql_check = f"""
        SELECT row_to_json(t) FROM (
          SELECT a.id as attachment_id, a.record_id as product_id, b.id as blob_id, b.key, b.filename, b.byte_size, b.content_type
          FROM active_storage_attachments a
          JOIN active_storage_blobs b ON a.blob_id = b.id
          WHERE a.id = {int(attachment_id)} AND a.record_type = 'Product' AND a.record_id = {int(product_id)}
        ) t;
        """
        curr = self.run_sql_json(sql_check)
        if not curr or not isinstance(curr, dict) or not curr.get("attachment_id"):
            raise AvaliaBackendError(f"Anexo ID {attachment_id} não pertence ao Produto ID {product_id}.")

        key = curr.get("key")
        content_bytes = download_spaces_object(key)
        new_bytes, new_mime, final_w, final_h = transform_image_pillow(content_bytes, width=width, height=height)

        preview = {
            "product_id": int(product_id),
            "attachment_id": int(attachment_id),
            "target_dimensions": f"{width}x{height}",
            "original_byte_size": curr.get("byte_size"),
            "new_byte_size": len(new_bytes),
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        new_key = "".join(secrets.choice("abcdefghijklmnopqrstuvwxyz0123456789") for _ in range(28))
        checksum = base64.b64encode(hashlib.md5(new_bytes).digest()).decode("ascii")
        upload_spaces_object(new_key, new_bytes, content_type=new_mime)

        sql_up = f"""
        BEGIN;
        UPDATE active_storage_blobs
        SET key = '{new_key}', byte_size = {len(new_bytes)}, checksum = '{checksum}',
            metadata = COALESCE(metadata::jsonb, '{{}}'::jsonb) || '{{"width": {final_w}, "height": {final_h}}}'::jsonb
        WHERE id = {curr.get("blob_id")};
        COMMIT;
        SELECT json_build_object('success', TRUE)::text;
        """
        self.run_sql_json(sql_up)
        try:
            delete_spaces_object(key)
        except Exception:
            pass
        preview["new_key"] = new_key
        preview["direct_url"] = get_spaces_url(new_key)
        return preview

    def admin_products_media_crop(
        self,
        product_id: int,
        attachment_id: int,
        aspect_ratio: str = "1:1",
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Crop product image to aspect ratio (default 1:1 e-commerce square) [R2]."""
        if not dry_run:
            validate_reason(reason)

        sql_check = f"""
        SELECT row_to_json(t) FROM (
          SELECT a.id as attachment_id, a.record_id as product_id, b.id as blob_id, b.key, b.filename, b.byte_size, b.content_type
          FROM active_storage_attachments a
          JOIN active_storage_blobs b ON a.blob_id = b.id
          WHERE a.id = {int(attachment_id)} AND a.record_type = 'Product' AND a.record_id = {int(product_id)}
        ) t;
        """
        curr = self.run_sql_json(sql_check)
        if not curr or not isinstance(curr, dict) or not curr.get("attachment_id"):
            raise AvaliaBackendError(f"Anexo ID {attachment_id} não pertence ao Produto ID {product_id}.")

        key = curr.get("key")
        content_bytes = download_spaces_object(key)
        new_bytes, new_mime, final_w, final_h = transform_image_pillow(content_bytes, aspect_ratio=aspect_ratio)

        preview = {
            "product_id": int(product_id),
            "attachment_id": int(attachment_id),
            "aspect_ratio": aspect_ratio,
            "resulting_dimensions": f"{final_w}x{final_h}",
            "original_byte_size": curr.get("byte_size"),
            "new_byte_size": len(new_bytes),
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        new_key = "".join(secrets.choice("abcdefghijklmnopqrstuvwxyz0123456789") for _ in range(28))
        checksum = base64.b64encode(hashlib.md5(new_bytes).digest()).decode("ascii")
        upload_spaces_object(new_key, new_bytes, content_type=new_mime)

        sql_up = f"""
        BEGIN;
        UPDATE active_storage_blobs
        SET key = '{new_key}', byte_size = {len(new_bytes)}, checksum = '{checksum}',
            metadata = COALESCE(metadata::jsonb, '{{}}'::jsonb) || '{{"aspect_ratio": "{aspect_ratio}", "width": {final_w}, "height": {final_h}}}'::jsonb
        WHERE id = {curr.get("blob_id")};
        COMMIT;
        SELECT json_build_object('success', TRUE)::text;
        """
        self.run_sql_json(sql_up)
        try:
            delete_spaces_object(key)
        except Exception:
            pass
        preview["new_key"] = new_key
        return preview

    def admin_products_media_background(
        self,
        product_id: int,
        attachment_id: int,
        color: str = "white",
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Normalize image background (e.g. solid white studio background for transparent PNGs) [R2]."""
        if not dry_run:
            validate_reason(reason)

        sql_check = f"""
        SELECT row_to_json(t) FROM (
          SELECT a.id as attachment_id, a.record_id as product_id, b.id as blob_id, b.key, b.filename, b.byte_size, b.content_type
          FROM active_storage_attachments a
          JOIN active_storage_blobs b ON a.blob_id = b.id
          WHERE a.id = {int(attachment_id)} AND a.record_type = 'Product' AND a.record_id = {int(product_id)}
        ) t;
        """
        curr = self.run_sql_json(sql_check)
        if not curr or not isinstance(curr, dict) or not curr.get("attachment_id"):
            raise AvaliaBackendError(f"Anexo ID {attachment_id} não pertence ao Produto ID {product_id}.")

        key = curr.get("key")
        content_bytes = download_spaces_object(key)
        new_bytes, new_mime, final_w, final_h = transform_image_pillow(content_bytes, target_format="jpeg", background_color=color)

        preview = {
            "product_id": int(product_id),
            "attachment_id": int(attachment_id),
            "background_color": color,
            "dimensions": f"{final_w}x{final_h}",
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        new_key = "".join(secrets.choice("abcdefghijklmnopqrstuvwxyz0123456789") for _ in range(28))
        checksum = base64.b64encode(hashlib.md5(new_bytes).digest()).decode("ascii")
        upload_spaces_object(new_key, new_bytes, content_type=new_mime)

        sql_up = f"""
        BEGIN;
        UPDATE active_storage_blobs
        SET key = '{new_key}', content_type = '{new_mime}', byte_size = {len(new_bytes)}, checksum = '{checksum}',
            metadata = COALESCE(metadata::jsonb, '{{}}'::jsonb) || '{{"background": "{color}", "width": {final_w}, "height": {final_h}}}'::jsonb
        WHERE id = {curr.get("blob_id")};
        COMMIT;
        SELECT json_build_object('success', TRUE)::text;
        """
        self.run_sql_json(sql_up)
        try:
            delete_spaces_object(key)
        except Exception:
            pass
        preview["new_key"] = new_key
        return preview

    def admin_products_media_hash(
        self,
        product_id: Optional[int] = None,
        attachment_id: Optional[int] = None,
    ) -> Dict[str, Any]:
        """Compute 64-bit perceptual dHash and SHA-256 for media to detect visual duplicates [R0]."""
        p_filter = f"AND p.id = {int(product_id)}" if product_id else ""
        a_filter = f"AND a.id = {int(attachment_id)}" if attachment_id else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT 
            p.id as product_id, p.name as product_name, p.sku,
            a.id as attachment_id, b.id as blob_id, b.filename, b.key, b.checksum, b.byte_size
          FROM products p
          JOIN active_storage_attachments a ON a.record_type = 'Product' AND a.record_id = p.id AND a.name = 'images'
          JOIN active_storage_blobs b ON a.blob_id = b.id
          WHERE 1=1 {p_filter} {a_filter}
          ORDER BY p.id, a.id
        ) t;
        """
        records = self.run_sql_json(sql)
        items = records if isinstance(records, list) else []

        computed = []
        for it in items:
            key = it.get("key")
            dhash_val = "0000000000000000"
            try:
                b = download_spaces_object(key)
                dhash_val = compute_image_dhash(b)
            except Exception:
                pass
            computed.append({
                "product_id": it["product_id"],
                "product_name": it["product_name"],
                "attachment_id": it["attachment_id"],
                "filename": it["filename"],
                "dhash": dhash_val,
                "md5_checksum": it["checksum"],
                "byte_size": it["byte_size"],
            })

        duplicates = []
        n = len(computed)
        for i in range(n):
            for j in range(i + 1, n):
                try:
                    h1 = int(computed[i]["dhash"], 16)
                    h2 = int(computed[j]["dhash"], 16)
                    dist = bin(h1 ^ h2).count("1")
                    if dist <= 5:
                        duplicates.append({
                            "item1": computed[i],
                            "item2": computed[j],
                            "hamming_distance": dist,
                            "similarity_pct": round((1.0 - (dist / 64.0)) * 100, 1),
                        })
                except Exception:
                    pass

        return {
            "total_computed": len(computed),
            "items": computed,
            "duplicate_pairs": duplicates,
        }

    def admin_products_media_download(
        self,
        product_id: int,
        output_dir: str,
        attachment_id: Optional[int] = None,
    ) -> Dict[str, Any]:
        """Download product media files to a local directory [R0]."""
        a_filter = f"AND a.id = {int(attachment_id)}" if attachment_id else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT a.id as attachment_id, b.key, b.filename, b.content_type
          FROM active_storage_attachments a
          JOIN active_storage_blobs b ON a.blob_id = b.id
          WHERE a.record_type = 'Product' AND a.record_id = {int(product_id)} AND a.name = 'images' {a_filter}
        ) t;
        """
        records = self.run_sql_json(sql)
        items = records if isinstance(records, list) else []
        if not items:
            raise AvaliaBackendError(f"Nenhum anexo encontrado para o Produto {product_id}.")

        os.makedirs(output_dir, exist_ok=True)
        saved = []
        for it in items:
            key = it["key"]
            fn = it["filename"] or f"product_{product_id}_{it['attachment_id']}.jpg"
            dest_path = os.path.join(output_dir, fn)
            content = download_spaces_object(key)
            with open(dest_path, "wb") as f:
                f.write(content)
            saved.append({
                "attachment_id": it["attachment_id"],
                "filename": fn,
                "saved_path": dest_path,
                "bytes": len(content),
            })

        return {
            "product_id": int(product_id),
            "output_dir": output_dir,
            "downloaded_files": saved,
            "total_files": len(saved),
        }

    def admin_products_media_metadata(self, attachment_id: int) -> Dict[str, Any]:
        """Inspect deep technical metadata (EXIF/format/dimensions/color) of media attachment [R0]."""
        sql = f"""
        SELECT row_to_json(t) FROM (
          SELECT 
            a.id as attachment_id, a.record_id as product_id, a.name, a.created_at as attached_at,
            b.id as blob_id, b.key, b.filename, b.content_type, b.metadata, b.byte_size, b.checksum, b.created_at as blob_created_at,
            p.name as product_name, p.sku
          FROM active_storage_attachments a
          JOIN active_storage_blobs b ON a.blob_id = b.id
          JOIN products p ON a.record_id = p.id
          WHERE a.id = {int(attachment_id)}
        ) t;
        """
        curr = self.run_sql_json(sql)
        if not curr or not isinstance(curr, dict) or not curr.get("attachment_id"):
            raise AvaliaBackendError(f"Anexo ID {attachment_id} não encontrado.")

        meta = curr.get("metadata") or {}
        if isinstance(meta, str):
            try:
                meta = json.loads(meta)
            except Exception:
                meta = {}

        key = curr.get("key")
        curr["direct_url"] = get_spaces_url(key)
        curr["metadata_parsed"] = meta
        return curr

    def admin_products_media_sources(self, product_id: Optional[int] = None) -> Dict[str, Any]:
        """Audit origin sources and domains of product media in catalog [R0]."""
        p_filter = f"WHERE p.id = {int(product_id)}" if product_id else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT 
            p.id as product_id, p.name as product_name, p.sku, p.image_url,
            a.id as attachment_id, b.filename, b.metadata, b.key
          FROM products p
          LEFT JOIN active_storage_attachments a ON a.record_type = 'Product' AND a.record_id = p.id AND a.name = 'images'
          LEFT JOIN active_storage_blobs b ON a.blob_id = b.id
          {p_filter}
          ORDER BY p.id
        ) t;
        """
        records = self.run_sql_json(sql)
        items = records if isinstance(records, list) else []

        by_source = {}
        for it in items:
            img_url = it.get("image_url") or ""
            source_type = "manual_upload"
            domain = "local"
            if img_url:
                try:
                    domain = urllib.parse.urlparse(img_url).netloc or "unknown"
                    if "digitaloceanspaces" in domain:
                        source_type = "spaces_managed"
                    else:
                        source_type = "external_oem_url"
                except Exception:
                    pass

            entry = by_source.setdefault(source_type, {"count": 0, "domains": set(), "items": []})
            entry["count"] += 1
            entry["domains"].add(domain)
            entry["items"].append({
                "product_id": it["product_id"],
                "product_name": it["product_name"],
                "sku": it["sku"],
                "domain": domain,
            })

        for k in by_source:
            by_source[k]["domains"] = list(by_source[k]["domains"])

        return {
            "total_items": len(items),
            "sources": by_source,
        }

    def admin_products_media_licenses(
        self,
        product_id: int,
        attachment_id: Optional[int] = None,
        license_type: Optional[str] = None,
        copyright_holder: Optional[str] = None,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Audit or update image copyright license compliance for product media [R1/R2]."""
        a_filter = f"AND a.id = {int(attachment_id)}" if attachment_id else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT 
            p.id as product_id, p.name as product_name,
            a.id as attachment_id, b.id as blob_id, b.filename, b.metadata
          FROM products p
          JOIN active_storage_attachments a ON a.record_type = 'Product' AND a.record_id = p.id AND a.name = 'images'
          JOIN active_storage_blobs b ON a.blob_id = b.id
          WHERE p.id = {int(product_id)} {a_filter}
        ) t;
        """
        records = self.run_sql_json(sql)
        items = records if isinstance(records, list) else []
        if not items:
            raise AvaliaBackendError(f"Nenhum anexo encontrado para o Produto {product_id}.")

        parsed = []
        for it in items:
            meta = it.get("metadata") or {}
            if isinstance(meta, str):
                try:
                    meta = json.loads(meta)
                except Exception:
                    meta = {}
            lic = meta.get("license") or "UNKNOWN"
            holder = meta.get("copyright_holder") or ""
            parsed.append({
                "attachment_id": it["attachment_id"],
                "blob_id": it["blob_id"],
                "filename": it["filename"],
                "license": lic,
                "copyright_holder": holder,
            })

        if license_type is None:
            return {
                "product_id": int(product_id),
                "licenses": parsed,
                "compliant": all(p["license"] != "UNKNOWN" for p in parsed),
            }

        if not dry_run:
            validate_reason(reason)

        preview = {
            "product_id": int(product_id),
            "target_attachments": parsed,
            "new_license": license_type,
            "new_copyright_holder": copyright_holder or "OEM",
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        safe_lic = license_type.replace("'", "''")
        safe_holder = (copyright_holder or "OEM").replace("'", "''")
        updates = []
        for it in parsed:
            bid = it["blob_id"]
            updates.append(f"""
            UPDATE active_storage_blobs
            SET metadata = COALESCE(metadata::jsonb, '{{}}'::jsonb) || '{{"license": "{safe_lic}", "copyright_holder": "{safe_holder}"}}'::jsonb
            WHERE id = {bid};
            """)

        sql_run = f"""
        BEGIN;
        {''.join(updates)}
        COMMIT;
        SELECT json_build_object('success', TRUE)::text;
        """
        self.run_sql_json(sql_run)
        return preview

    def admin_products_media_validate(self, product_id: int) -> Dict[str, Any]:
        """Comprehensive catalog quality scorecard and validation for product media [R0]."""
        sql = f"""
        SELECT row_to_json(t) FROM (
          SELECT 
            p.id, p.name, p.sku, p.image_url,
            COALESCE((
              SELECT json_agg(row_to_json(att)) FROM (
                SELECT a.id as attachment_id, b.id as blob_id, b.filename, b.byte_size, b.content_type, b.key, b.metadata
                FROM active_storage_attachments a
                JOIN active_storage_blobs b ON a.blob_id = b.id
                WHERE a.record_type = 'Product' AND a.record_id = p.id AND a.name = 'images'
              ) att
            ), '[]'::json) as attachments
          FROM products p
          WHERE p.id = {int(product_id)}
        ) t;
        """
        res = self.run_sql_json(sql)
        if not res or not isinstance(res, dict) or not res.get("id"):
            raise AvaliaBackendError(f"Produto ID {product_id} não encontrado.")

        attachments = res.get("attachments") or []
        checks = []
        score = 0

        has_images = bool(res.get("image_url")) or len(attachments) > 0
        checks.append({
            "code": "HAS_IMAGE",
            "title": "Possui imagem no catálogo",
            "passed": has_images,
            "weight": 25,
        })
        if has_images:
            score += 25

        has_att = len(attachments) > 0
        checks.append({
            "code": "HAS_ACTIVE_STORAGE",
            "title": "Armazenado no ActiveStorage / Spaces",
            "passed": has_att,
            "weight": 20,
        })
        if has_att:
            score += 20

        has_alt = False
        for a in attachments:
            meta = a.get("metadata") or {}
            if isinstance(meta, str):
                try:
                    meta = json.loads(meta)
                except Exception:
                    meta = {}
            if meta.get("alt_text"):
                has_alt = True
                break
        checks.append({
            "code": "HAS_ALT_TEXT",
            "title": "Possui texto alternativo (SEO/Acessibilidade)",
            "passed": has_alt,
            "weight": 20,
        })
        if has_alt:
            score += 20

        format_ok = False
        for a in attachments:
            if a.get("content_type") in ("image/webp", "image/jpeg", "image/png"):
                format_ok = True
                break
        checks.append({
            "code": "OPTIMAL_FORMAT",
            "title": "Formato otimizado de e-commerce (WebP/JPEG)",
            "passed": format_ok or not attachments,
            "weight": 15,
        })
        if format_ok or not attachments:
            score += 15

        licensed = False
        for a in attachments:
            meta = a.get("metadata") or {}
            if isinstance(meta, str):
                try:
                    meta = json.loads(meta)
                except Exception:
                    meta = {}
            if meta.get("license") and meta.get("license") != "UNKNOWN":
                licensed = True
                break
        checks.append({
            "code": "COPYRIGHT_CLEARED",
            "title": "Direito autoral/licença documentada",
            "passed": licensed,
            "weight": 20,
        })
        if licensed:
            score += 20

        status = "PASS" if score >= 80 else ("WARN" if score >= 50 else "FAIL")
        return {
            "product_id": int(product_id),
            "product_name": res.get("name"),
            "product_sku": res.get("sku"),
            "score": score,
            "status": status,
            "checks": checks,
            "total_attachments": len(attachments),
        }

    def admin_products_media_match(
        self,
        query_image_path: str,
        max_results: int = 5,
    ) -> Dict[str, Any]:
        """Find catalog product matches by perceptual image similarity (dHash hamming distance) [R0]."""
        if not os.path.isfile(query_image_path):
            raise AvaliaValidationError(f"Arquivo de imagem para busca não encontrado: {query_image_path}")

        with open(query_image_path, "rb") as f:
            q_bytes = f.read()

        q_hash = compute_image_dhash(q_bytes)
        try:
            q_int = int(q_hash, 16)
        except Exception:
            q_int = 0

        hashes_res = self.admin_products_media_hash()
        items = hashes_res.get("items") or []

        ranked = []
        for it in items:
            try:
                t_int = int(it["dhash"], 16)
                dist = bin(q_int ^ t_int).count("1")
                similarity = round((1.0 - (dist / 64.0)) * 100, 1)
                ranked.append({
                    "product_id": it["product_id"],
                    "product_name": it["product_name"],
                    "attachment_id": it["attachment_id"],
                    "filename": it["filename"],
                    "hamming_distance": dist,
                    "similarity_pct": similarity,
                })
            except Exception:
                pass

        ranked.sort(key=lambda x: x["hamming_distance"])
        return {
            "query_image": query_image_path,
            "query_dhash": q_hash,
            "top_matches": ranked[:max_results],
        }

    def admin_products_documents(
        self,
        product_id: int,
        action: str = "list",
        file_path: Optional[str] = None,
        doc_type: str = "datasheet",
        title: Optional[str] = None,
        document_id: Optional[int] = None,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Digital Asset Management (DAM) for product technical datasheets, manuals and warranties (PDF) [R1/R2]."""
        if action == "list":
            sql = f"""
            SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
              SELECT 
                d.id, d.title, d.kind, d.metadata, d.created_at,
                a.id as attachment_id, b.filename, b.byte_size, b.key, b.content_type
              FROM digital_assets d
              LEFT JOIN active_storage_attachments a ON a.record_type = 'DigitalAsset' AND a.record_id = d.id AND a.name = 'file'
              LEFT JOIN active_storage_blobs b ON a.blob_id = b.id
              WHERE d.attachable_type = 'Product' AND d.attachable_id = {int(product_id)}
              ORDER BY d.id ASC
            ) t;
            """
            docs = self.run_sql_json(sql)
            items = docs if isinstance(docs, list) else []
            for item in items:
                if item.get("key"):
                    item["direct_url"] = get_spaces_url(item["key"])
            return {
                "product_id": int(product_id),
                "total_documents": len(items),
                "documents": items,
            }

        elif action == "upload":
            if not dry_run:
                validate_reason(reason)

            if not file_path or not os.path.isfile(file_path):
                raise AvaliaValidationError(f"Arquivo PDF do documento não encontrado: {file_path}")

            with open(file_path, "rb") as f:
                content_bytes = f.read()

            byte_size = len(content_bytes)
            if byte_size > 25 * 1024 * 1024:
                raise AvaliaValidationError(f"Documento excede limite máximo de 25MB ({byte_size / (1024*1024):.2f}MB).")

            doc_title = title or os.path.basename(file_path)
            doc_filename = os.path.basename(file_path)

            preview = {
                "product_id": int(product_id),
                "action": "upload",
                "title": doc_title,
                "doc_type": doc_type,
                "filename": doc_filename,
                "byte_size": byte_size,
                "applied": not dry_run,
            }
            if dry_run:
                return preview

            key = "".join(secrets.choice("abcdefghijklmnopqrstuvwxyz0123456789") for _ in range(28))
            checksum = base64.b64encode(hashlib.md5(content_bytes).digest()).decode("ascii")
            direct_url = get_spaces_url(key)

            upload_spaces_object(key, content_bytes, content_type="application/pdf")

            safe_title = sql_literal(doc_title)
            safe_fn = sql_literal(doc_filename)
            sql_insert = f"""
            BEGIN;
            WITH new_asset AS (
              INSERT INTO digital_assets (attachable_type, attachable_id, kind, title, status, processing_status, checksum, metadata, created_at, updated_at)
              VALUES ('Product', {int(product_id)}, 'document', {safe_title}, 'active', 'processed', '{checksum}', '{{"doc_type": "{doc_type}"}}', NOW(), NOW())
              RETURNING id
            ), new_blob AS (
              INSERT INTO active_storage_blobs (key, filename, content_type, metadata, byte_size, checksum, service_name, created_at)
              VALUES ('{key}', {safe_fn}, 'application/pdf', '{{"identified":true}}', {byte_size}, '{checksum}', 'spaces', NOW())
              RETURNING id
            )
            INSERT INTO active_storage_attachments (name, record_type, record_id, blob_id, created_at)
            SELECT 'file', 'DigitalAsset', new_asset.id, new_blob.id, NOW()
            FROM new_asset, new_blob;

            COMMIT;
            SELECT json_build_object('success', TRUE, 'key', '{key}')::text;
            """
            self.run_sql_json(sql_insert)
            preview["key"] = key
            preview["direct_url"] = direct_url
            return preview

        elif action == "remove":
            if not dry_run:
                validate_reason(reason)

            if not document_id:
                raise AvaliaValidationError("document_id é obrigatório para ação remove.")

            sql_check = f"""
            SELECT row_to_json(t) FROM (
              SELECT d.id, b.key
              FROM digital_assets d
              LEFT JOIN active_storage_attachments a ON a.record_type = 'DigitalAsset' AND a.record_id = d.id AND a.name = 'file'
              LEFT JOIN active_storage_blobs b ON a.blob_id = b.id
              WHERE d.id = {int(document_id)} AND d.attachable_type = 'Product' AND d.attachable_id = {int(product_id)}
            ) t;
            """
            doc = self.run_sql_json(sql_check)
            if not doc or not isinstance(doc, dict) or not doc.get("id"):
                raise AvaliaBackendError(f"Documento ID {document_id} não pertence ao Produto ID {product_id}.")

            preview = {
                "product_id": int(product_id),
                "document_id": int(document_id),
                "action": "remove",
                "applied": not dry_run,
            }
            if dry_run:
                return preview

            sql_del = f"""
            BEGIN;
            DELETE FROM active_storage_attachments WHERE record_type = 'DigitalAsset' AND record_id = {int(document_id)};
            DELETE FROM digital_assets WHERE id = {int(document_id)};
            COMMIT;
            SELECT json_build_object('success', TRUE)::text;
            """
            self.run_sql_json(sql_del)
            if doc.get("key"):
                try:
                    delete_spaces_object(doc["key"])
                except Exception:
                    pass
            return preview

        else:
            raise AvaliaValidationError(f"Ação desconhecida '{action}'. Permitidas: list, upload, remove.")


def build_envelope(
    command: str,
    env: str,
    risk_tier: str,
    data: Any,
    dry_run: bool = False,
    ok: bool = True,
    duration_ms: int = 0,
) -> Dict[str, Any]:
    """Build the canonical CLI-Anything JSON output envelope."""
    return {
        "ok": ok,
        "command": command,
        "env": env,
        "risk_tier": risk_tier,
        "dry_run": dry_run,
        "data": data,
        "meta": {
            "duration_ms": duration_ms,
            "timestamp": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "version": VERSION,
        },
    }
