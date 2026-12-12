#!/usr/bin/env python3
"""Auditoria pública pós-deploy dos contratos SEO do Avalia Solar."""

from __future__ import annotations

import argparse
import base64
import datetime
import json
import os
import re
import ssl
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any


class NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, msg, headers, newurl):  # noqa: N802
        return None


OPENER = urllib.request.build_opener(NoRedirectHandler)
USER_AGENT = "AvaliaSolar-SEO-W0-Audit/1.0"
LOCAL_SITEMAP_PATH = "/sitemaps/local-solar/sitemap.xml"
MISSING_COMPANY_PATH = "/companies/this-company-does-not-exist-acceptance-gate"


def request(url: str, timeout: int = 30) -> dict[str, Any]:
    started = time.perf_counter()
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with OPENER.open(req, timeout=timeout) as response:
            body = response.read()
            return {
                "url": url,
                "status": response.status,
                "headers": dict(response.headers.items()),
                "body": body.decode("utf-8", errors="replace"),
                "duration_ms": round((time.perf_counter() - started) * 1000, 2),
            }
    except urllib.error.HTTPError as error:
        body = error.read().decode("utf-8", errors="replace")
        return {
            "url": url,
            "status": error.code,
            "headers": dict(error.headers.items()),
            "body": body,
            "duration_ms": round((time.perf_counter() - started) * 1000, 2),
        }
    except (urllib.error.URLError, TimeoutError, ssl.SSLError, OSError) as error:
        return {
            "url": url,
            "status": None,
            "headers": {},
            "body": "",
            "duration_ms": round((time.perf_counter() - started) * 1000, 2),
            "error": f"{type(error).__name__}: {error}",
        }


RETRY_DELAYS_SECONDS = (10, 30)


def request_with_retry(url: str, timeout: int = 30) -> dict[str, Any]:
    """Repete falhas transitórias (sem resposta ou 5xx) logo após deploy.

    Erros persistentes continuam reprovando a auditoria: a última tentativa é o resultado.
    """
    result = request(url, timeout=timeout)
    attempts = 1
    for delay in RETRY_DELAYS_SECONDS:
        status = result.get("status")
        if status is not None and status < 500:
            break
        time.sleep(delay)
        result = request(url, timeout=timeout)
        attempts += 1
    result["attempts"] = attempts
    return result


def xml_locs(body: str) -> list[str]:
    # Only canonical sitemap entries belong to the page-host/duplicate gate.
    # image:loc and video:content_loc are separate resources, not page URLs.
    root = ET.fromstring(body)
    namespace = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
    prefix = namespace if root.tag.startswith(namespace) else ""
    entry = {prefix + "urlset": "url", prefix + "sitemapindex": "sitemap"}.get(root.tag)
    if entry is None:
        raise ET.ParseError("Unexpected sitemap root")
    return [loc.text.strip() for item in root.findall(prefix + entry)
            for loc in item.findall(prefix + "loc") if loc.text and loc.text.strip()]


def xml_lastmods(body: str) -> list[str]:
    root = ET.fromstring(body)
    return [element.text.strip() for element in root.iter() if element.tag.endswith("lastmod") and element.text]


def canonical_href(body: str) -> str | None:
    for tag in re.findall(r"<link\b[^>]*>", body, flags=re.IGNORECASE):
        if re.search(r'\brel=["\']canonical["\']', tag, flags=re.IGNORECASE):
            match = re.search(r'\bhref=["\']([^"\']+)', tag, flags=re.IGNORECASE)
            if match:
                return match.group(1)
    return None


def percentile(values: list[float], percent: float) -> float | None:
    if not values:
        return None
    ordered = sorted(values)
    index = min(len(ordered) - 1, max(0, int((len(ordered) * percent + 99) // 100) - 1))
    return round(ordered[index], 2)


def check(name: str, passed: bool, **details: Any) -> dict[str, Any]:
    return {"name": name, "status": "pass" if passed else "fail", **details}


GSC_DEFAULT_SITE_URL = "sc-domain:avaliasolar.com.br"
GSC_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly"
GSC_REQUIRED_ACCESS = [
    "Usuário Owner ou Full User na propriedade sc-domain:avaliasolar.com.br",
    "Acesso de leitura a Performance, Indexação/Páginas e Sitemaps",
    "Permissão para consultar os períodos de 7 e 28 dias e exportar métricas",
]


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def load_gsc_credentials() -> dict[str, Any] | None:
    raw_json = os.environ.get("GSC_SERVICE_ACCOUNT_JSON", "").strip()
    if raw_json:
        return json.loads(raw_json)

    creds_path = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
    if creds_path and Path(creds_path).is_file():
        return json.loads(Path(creds_path).read_text(encoding="utf-8"))

    return None


def mint_gsc_access_token(creds: dict[str, Any], timeout: int = 20) -> str:
    now = int(time.time())
    token_uri = creds.get("token_uri") or "https://oauth2.googleapis.com/token"
    header = _b64url(json.dumps({"alg": "RS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8"))
    claim = _b64url(
        json.dumps(
            {
                "iss": creds["client_email"],
                "scope": GSC_SCOPE,
                "aud": token_uri,
                "iat": now,
                "exp": now + 3600,
            },
            separators=(",", ":"),
        ).encode("utf-8")
    )
    signing_input = f"{header}.{claim}".encode("ascii")

    with tempfile.NamedTemporaryFile("w", encoding="utf-8", delete=True) as key_file:
        key_file.write(creds["private_key"])
        key_file.flush()
        proc = subprocess.run(
            ["openssl", "dgst", "-sha256", "-sign", key_file.name],
            input=signing_input,
            capture_output=True,
            check=True,
        )
    signature = _b64url(proc.stdout)
    assertion = f"{header}.{claim}.{signature}"

    body = urllib.parse.urlencode(
        {
            "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
            "assertion": assertion,
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        token_uri,
        data=body,
        headers={"Content-Type": "application/x-www-form-urlencoded", "User-Agent": USER_AGENT},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    return payload["access_token"]


def gsc_api_request(url: str, token: str, payload: dict[str, Any] | None = None, timeout: int = 20) -> dict[str, Any]:
    headers = {"Authorization": f"Bearer {token}", "User-Agent": USER_AGENT}
    data = None
    method = "GET"
    if payload is not None:
        headers["Content-Type"] = "application/json; charset=utf-8"
        data = json.dumps(payload).encode("utf-8")
        method = "POST"

    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def collect_gsc_metrics(site_url: str | None = None) -> dict[str, Any]:
    target_site = (site_url or os.environ.get("GSC_SITE_URL") or GSC_DEFAULT_SITE_URL).strip()
    try:
        creds = load_gsc_credentials()
    except (json.JSONDecodeError, OSError) as error:
        return {
            "status": "error",
            "site_url": target_site,
            "reason": f"Credencial GSC inválida: {error}",
            "required_access": GSC_REQUIRED_ACCESS,
        }

    if not creds:
        return {
            "status": "not_collected",
            "site_url": target_site,
            "reason": "Nenhuma sessão autenticada ou service account do Google Search Console está disponível no runner.",
            "required_access": GSC_REQUIRED_ACCESS,
        }

    try:
        token = mint_gsc_access_token(creds)
        encoded_site = urllib.parse.quote(target_site, safe="")
        sitemaps_resp = gsc_api_request(
            f"https://www.googleapis.com/webmasters/v3/sites/{encoded_site}/sitemaps",
            token,
        )

        today = datetime.date.today()
        end_date = (today - datetime.timedelta(days=1)).isoformat()
        start_7d = (today - datetime.timedelta(days=7)).isoformat()
        start_28d = (today - datetime.timedelta(days=28)).isoformat()

        analytics_url = f"https://www.googleapis.com/webmasters/v3/sites/{encoded_site}/searchAnalytics/query"
        queries_7d = gsc_api_request(
            analytics_url,
            token,
            {"startDate": start_7d, "endDate": end_date, "dimensions": ["query"], "rowLimit": 20},
        )
        queries_28d = gsc_api_request(
            analytics_url,
            token,
            {"startDate": start_28d, "endDate": end_date, "dimensions": ["query"], "rowLimit": 20},
        )

        sitemaps = []
        for item in sitemaps_resp.get("sitemap", []):
            sitemaps.append(
                {
                    "path": item.get("path"),
                    "errors": int(item.get("errors", 0) or 0),
                    "warnings": int(item.get("warnings", 0) or 0),
                    "last_submitted": item.get("lastSubmitted"),
                    "contents": item.get("contents", []),
                }
            )

        return {
            "status": "collected",
            "site_url": target_site,
            "reason": f"Métricas coletadas da propriedade {target_site} via Google Search Console API.",
            "sitemaps": sitemaps,
            "search_analytics_7d": {
                "start_date": start_7d,
                "end_date": end_date,
                "rows": queries_7d.get("rows", []),
            },
            "search_analytics_28d": {
                "start_date": start_28d,
                "end_date": end_date,
                "rows": queries_28d.get("rows", []),
            },
            "required_access": GSC_REQUIRED_ACCESS,
        }
    except (urllib.error.HTTPError, urllib.error.URLError, subprocess.SubprocessError, KeyError, json.JSONDecodeError) as error:
        return {
            "status": "error",
            "site_url": target_site,
            "reason": f"Falha ao consultar Google Search Console API: {error}",
            "required_access": GSC_REQUIRED_ACCESS,
        }


def public_product_count(base_url: str) -> int | None:
    """Total de produtos indexáveis segundo o feed público do sitemap; None se não for possível confirmar."""
    result = request_with_retry(f"{base_url.rstrip('/')}/api/v1/sitemaps/products?page=1&per_page=1")
    if result.get("status") != 200:
        return None
    try:
        count = json.loads(result.get("body") or "")["meta"]["count"]
    except (ValueError, KeyError, TypeError):
        return None
    return count if isinstance(count, int) and not isinstance(count, bool) and count >= 0 else None


def products_sitemap_check(sitemap_urls: list[str], public_count: int | None) -> dict[str, Any]:
    # Seção ausente só é aceitável quando a API confirma catálogo público vazio (ex.: produtos ainda em draft).
    # Contagem desconhecida falha fechado.
    listed = any("/sitemaps/products" in u for u in sitemap_urls)
    return check(
        "sitemap_products_present",
        listed or public_count == 0,
        sitemap_urls=sitemap_urls,
        public_product_count=public_count,
    )


def run(base_url: str, output_dir: Path) -> dict[str, Any]:
    base_url = base_url.rstrip("/")
    apex_url = base_url.replace("https://www.", "https://", 1)
    report: dict[str, Any] = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "base_url": base_url,
        "checks": [],
        "sitemaps": [],
        "performance": {},
        "gsc": collect_gsc_metrics(),
    }

    apex_probe = "/seo-w0-redirect-probe?source=github-actions"
    apex = request(f"{apex_url}{apex_probe}")
    apex_location = apex.get("headers", {}).get("Location") or apex.get("headers", {}).get("location")
    expected_location = f"{base_url}{apex_probe}"
    report["checks"].append(
        check(
            "apex_tls_redirect",
            apex.get("status") == 308 and apex_location == expected_location,
            status_code=apex.get("status"),
            location=apex_location,
            expected_location=expected_location,
            duration_ms=apex.get("duration_ms"),
            error=apex.get("error"),
        )
    )

    homepage = request(f"{base_url}/")
    homepage_canonical = canonical_href(homepage.get("body", ""))
    report["checks"].append(
        check(
            "www_homepage",
            homepage.get("status") == 200,
            status_code=homepage.get("status"),
            duration_ms=homepage.get("duration_ms"),
            canonical=homepage_canonical,
        )
    )
    report["checks"].append(
        check(
            "homepage_canonical",
            homepage_canonical is not None and homepage_canonical.startswith(base_url),
            canonical=homepage_canonical,
        )
    )

    robots = request(f"{base_url}/robots.txt")
    report["checks"].append(
        check(
            "robots",
            robots.get("status") == 200 and f"Sitemap: {base_url}/sitemap-index.xml" in robots.get("body", ""),
            status_code=robots.get("status"),
            sitemap_reference=f"Sitemap: {base_url}/sitemap-index.xml" in robots.get("body", ""),
        )
    )

    index = request(f"{base_url}/sitemap-index.xml")
    sitemap_urls: list[str] = []
    index_lastmods: list[str] = []
    try:
        sitemap_urls = xml_locs(index.get("body", "")) if index.get("status") == 200 else []
        index_lastmods = xml_lastmods(index.get("body", "")) if index.get("status") == 200 else []
        index_valid = bool(sitemap_urls)
    except ET.ParseError as error:
        index_valid = False
        report["checks"].append(check("sitemap_index_xml", False, error=str(error)))
    else:
        report["checks"].append(
            check(
                "sitemap_index_xml",
                index.get("status") == 200 and index_valid,
                status_code=index.get("status"),
                sitemap_count=len(sitemap_urls),
                duration_ms=index.get("duration_ms"),
            )
        )
        report["checks"].append(products_sitemap_check(sitemap_urls, public_product_count(base_url)))
        report["checks"].append(
            check(
                "sitemap_index_distinct_lastmods",
                len(index_lastmods) > 1 and len(set(index_lastmods)) > 1,
                distinct_count=len(set(index_lastmods)),
                total_lastmods=len(index_lastmods),
            )
        )

    all_urls: list[str] = []
    for sitemap_url in sitemap_urls:
        result = request_with_retry(sitemap_url)
        try:
            locs = xml_locs(result.get("body", "")) if result.get("status") == 200 else []
            xml_valid = result.get("status") == 200
        except ET.ParseError as error:
            locs = []
            xml_valid = False
            error_text = str(error)
        else:
            error_text = None
        all_urls.extend(locs)
        report["sitemaps"].append(
            {
                "url": sitemap_url,
                "status_code": result.get("status"),
                "xml_valid": xml_valid,
                "url_count": len(locs),
                "duration_ms": result.get("duration_ms"),
                "attempts": result.get("attempts", 1),
                "error": error_text or result.get("error"),
            }
        )

    report["checks"].append(
        check(
            "sitemap_sections",
            bool(sitemap_urls)
            and all(item["status_code"] == 200 and item["xml_valid"] for item in report["sitemaps"]),
            section_count=len(report["sitemaps"]),
            failed_sections=[item["url"] for item in report["sitemaps"] if item["status_code"] != 200 or not item["xml_valid"]],
        )
    )
    report["checks"].append(
        check(
            "sitemap_no_empty_sections",
            bool(report["sitemaps"]) and all(item["url_count"] > 0 for item in report["sitemaps"]),
            empty_sections=[item["url"] for item in report["sitemaps"] if item["url_count"] <= 0],
        )
    )

    duplicate_urls = sorted({url for url in all_urls if all_urls.count(url) > 1})
    invalid_hosts = sorted({url for url in all_urls if not url.startswith(f"{base_url}/")})
    report["checks"].append(
        check(
            "sitemap_url_integrity",
            not duplicate_urls and not invalid_hosts,
            total_urls=len(all_urls),
            duplicate_count=len(duplicate_urls),
            invalid_host_count=len(invalid_hosts),
            duplicate_examples=duplicate_urls[:10],
            invalid_examples=invalid_hosts[:10],
        )
    )

    local_url = f"{base_url}{LOCAL_SITEMAP_PATH}"
    samples = [request(local_url, timeout=60) for _ in range(10)]
    durations = [sample["duration_ms"] for sample in samples if sample.get("status") == 200]
    cold = durations[:1]
    warm = durations[1:]
    performance = {
        "url": local_url,
        "sample_count": len(durations),
        "samples_ms": durations,
        "cold_observed_ms": cold[0] if cold else None,
        "warm_p95_ms": percentile(warm, 95),
        "cold_target_ms": 5000,
        "warm_target_ms": 2000,
        "methodology": "10 requisições sequenciais públicas; a primeira é cold observado e as nove seguintes são warm observado.",
    }
    report["performance"] = performance
    report["checks"].append(
        check(
            "sitemap_local_solar_performance",
            bool(cold)
            and cold[0] < performance["cold_target_ms"]
            and bool(warm)
            and performance["warm_p95_ms"] < performance["warm_target_ms"],
            **performance,
        )
    )

    missing = request_with_retry(f"{base_url}{MISSING_COMPANY_PATH}")
    noindex = bool(re.search(r"noindex", missing.get("body", ""), flags=re.IGNORECASE))
    report["checks"].append(
        check(
            "missing_company_404",
            missing.get("status") == 404 and noindex,
            status_code=missing.get("status"),
            noindex=noindex,
            canonical=canonical_href(missing.get("body", "")),
        )
    )

    report["status"] = "pass" if all(item["status"] == "pass" for item in report["checks"]) else "fail"
    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "seo-post-deploy-audit.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    write_markdown(report, output_dir / "seo-post-deploy-audit.md")
    return report


def write_markdown(report: dict[str, Any], path: Path) -> None:
    lines = [
        "# Auditoria SEO pós-deploy",
        "",
        f"- Base: {report['base_url']}",
        f"- Gerado em: {report['generated_at']}",
        f"- Resultado: **{report['status'].upper()}**",
        "",
        "## Checks",
        "",
        "| Check | Status | Evidência |",
        "|---|---|---|",
    ]
    for item in report["checks"]:
        evidence = ", ".join(
            f"{key}={value}" for key, value in item.items() if key not in {"name", "status"}
        )
        lines.append(f"| {item['name']} | {item['status']} | {evidence} |")

    lines.extend(
        [
            "",
            "## Sitemaps",
            "",
            "| URL | HTTP | XML | URLs | Duração (ms) |",
            "|---|---:|---|---:|---:|",
        ]
    )
    for sitemap in report["sitemaps"]:
        lines.append(
            f"| {sitemap['url']} | {sitemap['status_code']} | {sitemap['xml_valid']} | "
            f"{sitemap['url_count']} | {sitemap['duration_ms']} |"
        )

    lines.extend(
        [
            "",
            "## GSC",
            "",
            report["gsc"]["reason"],
            "",
            "Permissões necessárias: " + "; ".join(report["gsc"]["required_access"]),
            "",
            "Os dados JSON completos permanecem no artifact seo-post-deploy-audit.",
        ]
    )
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="https://www.avaliasolar.com.br")
    parser.add_argument("--output-dir", default="artifacts/seo-post-deploy-audit")
    args = parser.parse_args()
    report = run(args.base_url, Path(args.output_dir))
    print(json.dumps({"status": report["status"], "output_dir": args.output_dir}, ensure_ascii=False))
    return 0 if report["status"] == "pass" else 1


if __name__ == "__main__":
    sys.exit(main())
