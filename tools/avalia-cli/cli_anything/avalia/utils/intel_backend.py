"""Zero-Cost SEO, GSC, Research, News, Knowledge, Content, Ops & MCP backend mixin.

100% zero new paid subscriptions:
- Google Search Console API v1 + URL Inspection API (reusing existing GCP Service Account)
- Google PageSpeed Insights API (free tier: 25,000 req/day)
- SSRF-safe HTML/Sitemap/Robots/JSON-LD/RSS parsers (Python stdlib)
- Optional Firecrawl API bridge when FIRECRAWL_API_KEY is present in env
- Native PostgreSQL 14 (pg_search/tsvector PT-BR + pg_trgm + unaccent)
- Direct VPS & Redis Sidekiq health checks (zero Rails boot / 0 MB VPS overhead)
"""

from __future__ import annotations

import datetime
import hashlib
import json
import os
import re
import subprocess
from typing import Any, Dict, List, Optional
import urllib.error
import urllib.parse
import urllib.request

from cli_anything.avalia.utils.web_guard import (
    DEFAULT_USER_AGENT,
    WebGuardError,
    check_robots_allowed,
    get_google_access_token,
    get_google_service_account_path,
    parse_html_document,
    parse_rss_or_atom,
    parse_sitemap_xml,
    safe_http_fetch,
    validate_safe_url,
)


GSC_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly"
DEFAULT_SITE_URL = os.getenv("AVALIA_SITE_URL", "https://www.avaliasolar.com.br")
DEFAULT_GSC_PROPERTY = os.getenv("GSC_SITE_URL", "sc-domain:avaliasolar.com.br")

SOLAR_RSS_SOURCES: List[Dict[str, str]] = [
    {
        "id": "canal-solar",
        "name": "Canal Solar",
        "url": "https://canalsolar.com.br/feed/",
        "category": "tecnologia",
        "type": "rss",
    },
    {
        "id": "pv-magazine-br",
        "name": "pv magazine Brasil",
        "url": "https://www.pv-magazine-brasil.com/feed/",
        "category": "mercado",
        "type": "rss",
    },
    {
        "id": "pv-magazine-global",
        "name": "pv magazine Global",
        "url": "https://www.pv-magazine.com/feed/",
        "category": "internacional",
        "type": "rss",
    },
    {
        "id": "gnews-solar-br",
        "name": "Google News — Energia Solar Brasil",
        "url": "https://news.google.com/rss/search?q=energia+solar+Brasil+OR+ABSOLAR&hl=pt-BR&gl=BR&ceid=BR:pt-419",
        "category": "mercado",
        "type": "rss",
    },
    {
        "id": "gnews-aneel-gd",
        "name": "Google News — ANEEL & Lei 14.300",
        "url": "https://news.google.com/rss/search?q=ANEEL+geracao+distribuida+OR+%22Lei+14.300%22+energia+solar&hl=pt-BR&gl=BR&ceid=BR:pt-419",
        "category": "regulatorio",
        "type": "rss",
    },
    {
        "id": "gnews-baterias",
        "name": "Google News — Baterias & Armazenamento",
        "url": "https://news.google.com/rss/search?q=armazenamento+energia+baterias+solar+Brasil&hl=pt-BR&gl=BR&ceid=BR:pt-419",
        "category": "tecnologia",
        "type": "rss",
    },
    {
        "id": "gnews-wallbox",
        "name": "Google News — Wallbox & Mobilidade Elétrica",
        "url": "https://news.google.com/rss/search?q=wallbox+OR+%22carregador+veiculo+eletrico%22+Brasil&hl=pt-BR&gl=BR&ceid=BR:pt-419",
        "category": "mobilidade",
        "type": "rss",
    },
]

FORBIDDEN_SITEMAP_PATTERNS = [
    re.compile(r"/admin(?:/|$)"),
    re.compile(r"/api(?:/|$)"),
    re.compile(r"/dashboard(?:/|$)"),
    re.compile(r"/company-dashboard(?:/|$)"),
    re.compile(r"/review-dashboard(?:/|$)"),
    re.compile(r"/(login|logout|register|signup|favorites|profile|search|compare|quote-wizard|chat)(?:/|$)"),
    re.compile(r"[?&](category_ids|project_types)="),
]


def _slugify_simple(text: str) -> str:
    clean = (text or "").lower().strip()
    replacements = {
        "á": "a", "à": "a", "ã": "a", "â": "a",
        "é": "e", "ê": "e", "í": "i",
        "ó": "o", "ô": "o", "õ": "o", "ú": "u", "ç": "c",
    }
    for k, v in replacements.items():
        clean = clean.replace(k, v)
    clean = re.sub(r"[^a-z0-9]+", "-", clean).strip("-")
    return clean[:120] or "artigo-solar"


class IntelligenceBackendMixin:
    """Mixin adding zero-cost SEO, AEO, GSC, Research, News, Knowledge, Content, Ops & MCP methods."""

    # ------------------------------------------------------------------
    # Internal helpers (expects AvaliaBackend methods/errors at runtime)
    # ------------------------------------------------------------------
    def _sql_lit(self, val: Any) -> str:
        from cli_anything.avalia.utils.avalia_backend import sql_literal
        return sql_literal(val)

    def _validate_reason_req(self, reason: str) -> None:
        from cli_anything.avalia.utils.avalia_backend import validate_reason
        validate_reason(reason)

    def _err(self, msg: str) -> Exception:
        from cli_anything.avalia.utils.avalia_backend import AvaliaBackendError
        return AvaliaBackendError(msg)

    def _val_err(self, msg: str) -> Exception:
        from cli_anything.avalia.utils.avalia_backend import AvaliaValidationError
        return AvaliaValidationError(msg)

    def _gsc_request(
        self,
        method: str,
        url: str,
        payload: Optional[Dict[str, Any]] = None,
        service_account_path: Optional[str] = None,
    ) -> Dict[str, Any]:
        token, _email = get_google_access_token([GSC_SCOPE], service_account_path=service_account_path)
        headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "User-Agent": DEFAULT_USER_AGENT,
        }
        data = json.dumps(payload).encode("utf-8") if payload is not None else None
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as err:
            body = err.read().decode("utf-8", errors="replace")[:400]
            raise self._err(f"Google Search Console API HTTP {err.code}: {body}") from err
        except Exception as exc:
            raise self._err(f"Falha na chamada à API Google Search Console: {exc}") from exc

    def _gsc_search_analytics(
        self,
        site_url: str,
        start_date: str,
        end_date: str,
        dimensions: List[str],
        row_limit: int = 50,
    ) -> List[Dict[str, Any]]:
        encoded = urllib.parse.quote(site_url, safe="")
        endpoint = f"https://www.googleapis.com/webmasters/v3/sites/{encoded}/searchAnalytics/query"
        body = {
            "startDate": start_date,
            "endDate": end_date,
            "dimensions": dimensions,
            "rowLimit": int(row_limit),
        }
        resp = self._gsc_request("POST", endpoint, payload=body)
        return resp.get("rows", []) or []

    def _gsc_date_window(self, days: int = 28) -> tuple[str, str, str, str]:
        # GSC data typically lags 2 days
        end_dt = datetime.date.today() - datetime.timedelta(days=2)
        start_dt = end_dt - datetime.timedelta(days=max(1, int(days)) - 1)
        prev_end = start_dt - datetime.timedelta(days=1)
        prev_start = prev_end - datetime.timedelta(days=max(1, int(days)) - 1)
        return start_dt.isoformat(), end_dt.isoformat(), prev_start.isoformat(), prev_end.isoformat()

    # ==================================================================
    # 1. GOOGLE SEARCH CONSOLE (avalia gsc) — $0
    # ==================================================================
    def gsc_doctor(self, site_url: str = DEFAULT_GSC_PROPERTY) -> Dict[str, Any]:
        """Diagnose GCP Service Account, OAuth2 token, and GSC property access [R0]."""
        sa_path = get_google_service_account_path()
        result: Dict[str, Any] = {
            "service_account_path": sa_path,
            "service_account_found": bool(sa_path),
            "target_property": site_url,
            "oauth_ok": False,
            "client_email": None,
            "accessible_sites": [],
            "target_property_accessible": False,
            "status": "NEEDS_SETUP",
            "instructions": [],
        }
        if not sa_path:
            result["instructions"].append(
                "Defina GOOGLE_APPLICATION_CREDENTIALS ou GSC_SERVICE_ACCOUNT_JSON apontando para a chave Service Account GCP."
            )
            return result

        try:
            token, email = get_google_access_token([GSC_SCOPE], service_account_path=sa_path)
            result["oauth_ok"] = bool(token)
            result["client_email"] = email
        except Exception as exc:
            result["error"] = str(exc)
            result["instructions"].append("Habilite a API 'Google Search Console API' no projeto GCP.")
            return result

        try:
            sites_resp = self._gsc_request("GET", "https://www.googleapis.com/webmasters/v3/sites", service_account_path=sa_path)
            entries = sites_resp.get("siteEntry", []) or []
            result["accessible_sites"] = [
                {"site_url": e.get("siteUrl"), "permission_level": e.get("permissionLevel")}
                for e in entries
            ]
            site_urls = {e.get("siteUrl") for e in entries}
            result["target_property_accessible"] = site_url in site_urls or any(
                "avaliasolar" in (u or "") for u in site_urls
            )
            if result["target_property_accessible"]:
                result["status"] = "HEALTHY"
            else:
                result["status"] = "MISSING_PROPERTY_PERMISSION"
                result["instructions"].append(
                    f"No Google Search Console > Configurações > Usuários e permissões, adicione '{email}' como usuário Restrito/Completo."
                )
        except Exception as exc:
            result["error"] = str(exc)
            result["status"] = "API_ERROR"
            result["instructions"].append(
                f"Verifique se a Search Console API está habilitada no GCP e adicione '{email}' na propriedade do Search Console."
            )
        return result

    def gsc_overview(self, site_url: str = DEFAULT_GSC_PROPERTY, days: int = 28) -> Dict[str, Any]:
        """Fetch clicks, impressions, CTR and average position for current vs previous window [R0]."""
        start_d, end_d, prev_start, prev_end = self._gsc_date_window(days)
        curr_rows = self._gsc_search_analytics(site_url, start_d, end_d, dimensions=["date"], row_limit=500)
        prev_rows = self._gsc_search_analytics(site_url, prev_start, prev_end, dimensions=["date"], row_limit=500)

        def summarize(rows: List[Dict[str, Any]]) -> Dict[str, Any]:
            clicks = sum(r.get("clicks", 0) for r in rows)
            impr = sum(r.get("impressions", 0) for r in rows)
            ctr = round((clicks / impr * 100), 2) if impr > 0 else 0.0
            pos = round(sum(r.get("position", 0) * r.get("impressions", 0) for r in rows) / impr, 2) if impr > 0 else 0.0
            return {"clicks": int(clicks), "impressions": int(impr), "ctr_pct": ctr, "avg_position": pos, "days_with_data": len(rows)}

        curr = summarize(curr_rows)
        prev = summarize(prev_rows)
        clicks_delta_pct = round(((curr["clicks"] - prev["clicks"]) / prev["clicks"] * 100), 1) if prev["clicks"] > 0 else 0.0
        impr_delta_pct = round(((curr["impressions"] - prev["impressions"]) / prev["impressions"] * 100), 1) if prev["impressions"] > 0 else 0.0

        return {
            "site_url": site_url,
            "period": {"start": start_d, "end": end_d, "days": days},
            "previous_period": {"start": prev_start, "end": prev_end},
            "current": curr,
            "previous": prev,
            "clicks_delta_pct": clicks_delta_pct,
            "impressions_delta_pct": impr_delta_pct,
        }

    def gsc_queries(self, site_url: str = DEFAULT_GSC_PROPERTY, days: int = 28, limit: int = 50) -> Dict[str, Any]:
        """Fetch top organic search queries from GSC [R0]."""
        start_d, end_d, _, _ = self._gsc_date_window(days)
        rows = self._gsc_search_analytics(site_url, start_d, end_d, dimensions=["query"], row_limit=limit)
        items = [
            {
                "query": (r.get("keys") or [""])[0],
                "clicks": int(r.get("clicks", 0)),
                "impressions": int(r.get("impressions", 0)),
                "ctr_pct": round(r.get("ctr", 0) * 100, 2),
                "position": round(r.get("position", 0), 2),
            }
            for r in rows
        ]
        return {"site_url": site_url, "period": {"start": start_d, "end": end_d}, "count": len(items), "queries": items}

    def gsc_pages(self, site_url: str = DEFAULT_GSC_PROPERTY, days: int = 28, limit: int = 50) -> Dict[str, Any]:
        """Fetch top organic pages from GSC [R0]."""
        start_d, end_d, _, _ = self._gsc_date_window(days)
        rows = self._gsc_search_analytics(site_url, start_d, end_d, dimensions=["page"], row_limit=limit)
        items = [
            {
                "page": (r.get("keys") or [""])[0],
                "clicks": int(r.get("clicks", 0)),
                "impressions": int(r.get("impressions", 0)),
                "ctr_pct": round(r.get("ctr", 0) * 100, 2),
                "position": round(r.get("position", 0), 2),
            }
            for r in rows
        ]
        return {"site_url": site_url, "period": {"start": start_d, "end": end_d}, "count": len(items), "pages": items}

    def gsc_opportunities(
        self,
        site_url: str = DEFAULT_GSC_PROPERTY,
        days: int = 28,
        min_impressions: int = 50,
    ) -> Dict[str, Any]:
        """Identify high-impression/low-CTR queries and striking-distance (pos 5-15) opportunities [R0]."""
        start_d, end_d, _, _ = self._gsc_date_window(days)
        rows = self._gsc_search_analytics(site_url, start_d, end_d, dimensions=["query", "page"], row_limit=250)
        low_ctr: List[Dict[str, Any]] = []
        striking_distance: List[Dict[str, Any]] = []
        for r in rows:
            keys = r.get("keys") or ["", ""]
            impr = int(r.get("impressions", 0))
            if impr < min_impressions:
                continue
            ctr_pct = round(r.get("ctr", 0) * 100, 2)
            pos = round(r.get("position", 0), 2)
            entry = {"query": keys[0], "page": keys[1], "clicks": int(r.get("clicks", 0)), "impressions": impr, "ctr_pct": ctr_pct, "position": pos}
            if pos <= 10.0 and ctr_pct < 2.5:
                entry["action"] = "Otimizar title/meta_description e FAQ/rich snippet para elevar CTR."
                low_ctr.append(entry)
            elif 5.0 <= pos <= 15.0:
                entry["action"] = "Fortalecer conteúdo, links internos e entidades para empurrar ao Top 3."
                striking_distance.append(entry)
        low_ctr.sort(key=lambda x: x["impressions"], reverse=True)
        striking_distance.sort(key=lambda x: x["impressions"], reverse=True)
        return {
            "site_url": site_url,
            "period": {"start": start_d, "end": end_d},
            "low_ctr_count": len(low_ctr),
            "striking_distance_count": len(striking_distance),
            "low_ctr": low_ctr[:25],
            "striking_distance": striking_distance[:25],
        }

    def gsc_declining(self, site_url: str = DEFAULT_GSC_PROPERTY, days: int = 28) -> Dict[str, Any]:
        """Detect pages losing organic clicks between current and previous period [R0]."""
        start_d, end_d, prev_start, prev_end = self._gsc_date_window(days)
        curr_rows = self._gsc_search_analytics(site_url, start_d, end_d, dimensions=["page"], row_limit=250)
        prev_rows = self._gsc_search_analytics(site_url, prev_start, prev_end, dimensions=["page"], row_limit=250)
        curr_map = {(r.get("keys") or [""])[0]: r for r in curr_rows}
        declining: List[Dict[str, Any]] = []
        for r in prev_rows:
            page = (r.get("keys") or [""])[0]
            prev_clicks = int(r.get("clicks", 0))
            if prev_clicks < 5:
                continue
            c = curr_map.get(page, {})
            curr_clicks = int(c.get("clicks", 0))
            delta = curr_clicks - prev_clicks
            if delta < 0:
                pct = round((delta / prev_clicks) * 100, 1)
                declining.append({
                    "page": page,
                    "previous_clicks": prev_clicks,
                    "current_clicks": curr_clicks,
                    "delta_clicks": delta,
                    "delta_pct": pct,
                })
        declining.sort(key=lambda x: x["delta_clicks"])
        return {
            "site_url": site_url,
            "period": {"start": start_d, "end": end_d},
            "declining_count": len(declining),
            "declining_pages": declining[:30],
        }

    def gsc_cannibalization(self, site_url: str = DEFAULT_GSC_PROPERTY, days: int = 28) -> Dict[str, Any]:
        """Detect queries where 2+ URLs compete for organic impressions [R0]."""
        start_d, end_d, _, _ = self._gsc_date_window(days)
        rows = self._gsc_search_analytics(site_url, start_d, end_d, dimensions=["query", "page"], row_limit=500)
        by_query: Dict[str, List[Dict[str, Any]]] = {}
        for r in rows:
            keys = r.get("keys") or ["", ""]
            by_query.setdefault(keys[0], []).append({
                "page": keys[1],
                "clicks": int(r.get("clicks", 0)),
                "impressions": int(r.get("impressions", 0)),
                "position": round(r.get("position", 0), 2),
            })
        conflicts: List[Dict[str, Any]] = []
        for q, pages in by_query.items():
            if len(pages) >= 2:
                total_impr = sum(p["impressions"] for p in pages)
                if total_impr >= 30:
                    pages.sort(key=lambda x: x["impressions"], reverse=True)
                    conflicts.append({"query": q, "competing_urls": len(pages), "total_impressions": total_impr, "pages": pages[:5]})
        conflicts.sort(key=lambda x: x["total_impressions"], reverse=True)
        return {"site_url": site_url, "conflicts_count": len(conflicts), "conflicts": conflicts[:25]}

    def gsc_inspect_url(self, inspection_url: str, site_url: str = DEFAULT_GSC_PROPERTY) -> Dict[str, Any]:
        """Inspect URL indexing status via official Google URL Inspection API [R0]."""
        validate_safe_url(inspection_url)
        endpoint = "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect"
        resp = self._gsc_request(
            "POST",
            endpoint,
            payload={"inspectionUrl": inspection_url, "siteUrl": site_url, "languageCode": "pt-BR"},
        )
        res = resp.get("inspectionResult", {})
        idx = res.get("indexStatusResult", {})
        return {
            "inspection_url": inspection_url,
            "site_url": site_url,
            "verdict": idx.get("verdict"),
            "coverage_state": idx.get("coverageState"),
            "robots_txt_state": idx.get("robotsTxtState"),
            "indexing_state": idx.get("indexingState"),
            "last_crawl_time": idx.get("lastCrawlTime"),
            "google_canonical": idx.get("googleCanonical"),
            "user_canonical": idx.get("userCanonical"),
            "crawled_as": idx.get("crawledAs"),
            "raw_link": res.get("inspectionResultLink"),
        }

    # ==================================================================
    # 2. RESEARCH UNIFICADO: SEARCH + CRAWL + COMPETITORS (avalia research) — $0
    # ==================================================================
    def research_zero_results(self, limit: int = 30, days: int = 90) -> Dict[str, Any]:
        """Mine real internal search_zero_results table for unmet keyword/category demand [R0]."""
        sql = f"""
        SELECT json_build_object(
          'total_rows', (SELECT COUNT(*) FROM search_zero_results),
          'distinct_queries', (SELECT COUNT(DISTINCT LOWER(TRIM(query))) FROM search_zero_results),
          'top_queries', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT
                LOWER(TRIM(query)) as normalized_query,
                COUNT(*) as occurrences,
                MAX(search_type) as search_type,
                COALESCE(string_agg(DISTINCT NULLIF(TRIM(state), ''), ', '), '') as states,
                COALESCE(string_agg(DISTINCT NULLIF(TRIM(city), ''), ', '), '') as cities,
                MAX(created_at) as last_seen_at
              FROM search_zero_results
              WHERE created_at >= NOW() - INTERVAL '{int(days)} days'
              GROUP BY LOWER(TRIM(query))
              ORDER BY occurrences DESC, last_seen_at DESC
              LIMIT {int(limit)}
            ) t
          ), '[]'::json),
          'by_search_type', COALESCE((
            SELECT json_agg(row_to_json(s)) FROM (
              SELECT COALESCE(search_type, 'unknown') as search_type, COUNT(*) as count
              FROM search_zero_results
              GROUP BY search_type
              ORDER BY count DESC
            ) s
          ), '[]'::json)
        );
        """
        raw = self.run_sql_json(sql)
        data = raw if isinstance(raw, dict) else {}
        data["window_days"] = int(days)
        return data

    def research_url(
        self,
        url: str,
        respect_robots: bool = True,
        engine: str = "stdlib",
    ) -> Dict[str, Any]:
        """SSRF-safe extraction of metadata, headings, JSON-LD, links and markdown from any public URL [R1]."""
        clean_url = validate_safe_url(url)
        robots_info = check_robots_allowed(clean_url) if respect_robots else {"allowed": True, "skipped": True}
        if respect_robots and not robots_info.get("allowed", True):
            raise self._val_err(f"Bloqueado por robots.txt ({robots_info.get('robots_url')}): {clean_url}")

        if engine == "firecrawl":
            api_key = os.getenv("FIRECRAWL_API_KEY", "").strip()
            if not api_key:
                raise self._val_err("FIRECRAWL_API_KEY não configurada no ambiente. Use --engine stdlib ou defina a variável.")
            req = urllib.request.Request(
                "https://api.firecrawl.dev/v1/scrape",
                data=json.dumps({"url": clean_url, "formats": ["markdown"]}).encode("utf-8"),
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json", "User-Agent": DEFAULT_USER_AGENT},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=30) as resp:
                fc = json.loads(resp.read().decode("utf-8"))
            fc_data = fc.get("data") or {}
            md = (fc_data.get("markdown") or "")[:6000]
            meta = fc_data.get("metadata") or {}
            return {
                "engine": "firecrawl",
                "url": clean_url,
                "status": meta.get("statusCode", 200),
                "title": meta.get("title", ""),
                "description": meta.get("description", ""),
                "markdown_excerpt": md,
                "word_count": len(md.split()),
                "robots": robots_info,
            }

        fetched = safe_http_fetch(clean_url, timeout=15)
        parsed = parse_html_document(fetched["body"], fetched["final_url"])
        return {
            "engine": "stdlib",
            "url": clean_url,
            "final_url": fetched["final_url"],
            "status": fetched["status"],
            "duration_ms": fetched["duration_ms"],
            "redirects": fetched["redirects"],
            "robots": robots_info,
            **parsed,
        }

    def research_sitemap(self, sitemap_url: str, max_sub_sitemaps: int = 10) -> Dict[str, Any]:
        """Inspect remote sitemap or sitemap index XML safely [R0]."""
        clean_url = validate_safe_url(sitemap_url)
        fetched = safe_http_fetch(clean_url, timeout=15)
        if fetched["status"] != 200:
            raise self._err(f"Sitemap retornou HTTP {fetched['status']}: {clean_url}")

        parsed = parse_sitemap_xml(fetched["body"])
        all_urls = list(parsed["urls"])
        sub_reports: List[Dict[str, Any]] = []

        if parsed["kind"] == "sitemapindex":
            for sm in parsed["sitemaps"][:max_sub_sitemaps]:
                loc = sm["loc"]
                try:
                    sub_res = safe_http_fetch(loc, timeout=15)
                    sub_parsed = parse_sitemap_xml(sub_res["body"]) if sub_res["status"] == 200 else {"urls": []}
                    all_urls.extend(sub_parsed["urls"])
                    sub_reports.append({"loc": loc, "status": sub_res["status"], "url_count": len(sub_parsed["urls"])})
                except Exception as exc:
                    sub_reports.append({"loc": loc, "status": "ERR", "error": str(exc), "url_count": 0})

        prefix_counts: Dict[str, int] = {}
        for u in all_urls:
            path = urllib.parse.urlparse(u["loc"]).path or "/"
            seg = "/" + (path.strip("/").split("/")[0] if path.strip("/") else "")
            prefix_counts[seg] = prefix_counts.get(seg, 0) + 1

        recent = sorted(
            [u for u in all_urls if u.get("lastmod")],
            key=lambda x: x["lastmod"] or "",
            reverse=True,
        )[:15]

        return {
            "sitemap_url": clean_url,
            "kind": parsed["kind"],
            "sub_sitemaps_count": len(parsed["sitemaps"]),
            "sub_sitemaps": sub_reports,
            "total_urls": len(all_urls),
            "prefix_breakdown": dict(sorted(prefix_counts.items(), key=lambda kv: kv[1], reverse=True)[:15]),
            "recent_urls": recent,
        }

    def research_web(self, query: str, limit: int = 8, engine: str = "auto") -> Dict[str, Any]:
        """Authorized zero-cost web research via Firecrawl /search (when key set) or Google News RSS [R1]."""
        clean_q = (query or "").strip()
        if not clean_q:
            raise self._val_err("Query de pesquisa não pode ser vazia.")

        fc_key = os.getenv("FIRECRAWL_API_KEY", "").strip()
        use_fc = (engine == "firecrawl") or (engine == "auto" and bool(fc_key))

        if use_fc:
            if not fc_key:
                raise self._val_err("FIRECRAWL_API_KEY não definida no ambiente.")
            req = urllib.request.Request(
                "https://api.firecrawl.dev/v1/search",
                data=json.dumps({"query": clean_q, "limit": int(limit), "lang": "pt", "country": "br"}).encode("utf-8"),
                headers={"Authorization": f"Bearer {fc_key}", "Content-Type": "application/json", "User-Agent": DEFAULT_USER_AGENT},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=25) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
            results = [
                {
                    "title": r.get("title") or "",
                    "url": r.get("url") or "",
                    "snippet": (r.get("description") or r.get("markdown") or "")[:300],
                }
                for r in (payload.get("data") or [])
            ]
            return {"engine": "firecrawl", "query": clean_q, "count": len(results), "results": results}

        # Zero-cost authorized fallback: Google News RSS search feed (no Google HTML scraping!)
        encoded_q = urllib.parse.quote(clean_q)
        rss_url = f"https://news.google.com/rss/search?q={encoded_q}&hl=pt-BR&gl=BR&ceid=BR:pt-419"
        fetched = safe_http_fetch(rss_url, timeout=15)
        items = parse_rss_or_atom(fetched["body"], source_name="Google News RSS", category="pesquisa")[: int(limit)]
        return {
            "engine": "google-news-rss",
            "query": clean_q,
            "count": len(items),
            "results": [
                {"title": it["title"], "url": it["source_url"], "snippet": it["summary"][:280], "published_at": it["published_at"]}
                for it in items
            ],
        }

    def research_competitors(
        self,
        action: str = "list",
        name: Optional[str] = None,
        website: Optional[str] = None,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Manage tracked competitors in sales_competitors and audit their sitemaps [R0/R2]."""
        act = action.lower().strip()
        if act == "list":
            sql = """
            SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
              SELECT id, name, normalized_name, website, active, created_at
              FROM sales_competitors
              ORDER BY active DESC, name ASC
            ) t;
            """
            rows = self.run_sql_json(sql)
            items = rows if isinstance(rows, list) else []
            return {"action": "list", "count": len(items), "competitors": items}

        if act == "add":
            if not name or not name.strip():
                raise self._val_err("Informe --name para cadastrar um concorrente.")
            if website:
                validate_safe_url(website)
            if not dry_run:
                self._validate_reason_req(reason)
            norm = name.strip().lower()
            preview = {
                "action": "add",
                "name": name.strip(),
                "normalized_name": norm,
                "website": website,
                "applied": not dry_run,
            }
            if dry_run:
                return preview
            sql_ins = f"""
            INSERT INTO sales_competitors (name, normalized_name, website, active, created_at, updated_at)
            VALUES ({self._sql_lit(name.strip())}, {self._sql_lit(norm)}, {self._sql_lit(website)}, TRUE, NOW(), NOW())
            ON CONFLICT (normalized_name) DO UPDATE SET website = COALESCE(EXCLUDED.website, sales_competitors.website), updated_at = NOW()
            RETURNING row_to_json(sales_competitors)::text;
            """
            saved = self.run_sql_json(sql_ins)
            preview["record"] = saved
            return preview

        if act == "sitemap":
            if not website:
                raise self._val_err("Informe --website (ex: https://www.portalsolar.com.br) para auditar o sitemap do concorrente.")
            base = validate_safe_url(website).rstrip("/")
            for candidate in (f"{base}/sitemap_index.xml", f"{base}/sitemap.xml"):
                try:
                    return self.research_sitemap(candidate, max_sub_sitemaps=5)
                except Exception:
                    continue
            raise self._err(f"Nenhum sitemap encontrado em {base}/sitemap.xml ou sitemap_index.xml")

        raise self._val_err(f"Ação inválida '{action}'. Use: list, add, sitemap.")

    def research_records(
        self,
        company_id: Optional[int] = None,
        limit: int = 30,
    ) -> Dict[str, Any]:
        """List structured research evidence stored in sales_research_records [R0]."""
        filt = f"WHERE r.company_id = {int(company_id)}" if company_id else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT
            r.id, r.company_id, c.name as company_name, r.kind, r.certainty, r.source,
            r.source_url, r.confidence, r.collected_at, r.verified_at
          FROM sales_research_records r
          LEFT JOIN companies c ON c.id = r.company_id
          {filt}
          ORDER BY r.collected_at DESC NULLS LAST, r.id DESC
          LIMIT {int(limit)}
        ) t;
        """
        rows = self.run_sql_json(sql)
        items = rows if isinstance(rows, list) else []
        return {"count": len(items), "records": items}

    # ==================================================================
    # 3. TECHNICAL SEO EXPANSION (avalia seo ...) — $0
    # ==================================================================
    def seo_robots(self, base_url: str = DEFAULT_SITE_URL) -> Dict[str, Any]:
        """Validate live robots.txt directives and sitemap declarations [R0]."""
        target = validate_safe_url(f"{base_url.rstrip('/')}/robots.txt")
        fetched = safe_http_fetch(target, timeout=15)
        lines = [ln.strip() for ln in fetched["body"].splitlines() if ln.strip() and not ln.strip().startswith("#")]
        sitemaps = [ln.split(":", 1)[1].strip() for ln in lines if ln.lower().startswith("sitemap:")]
        disallows = [ln.split(":", 1)[1].strip() for ln in lines if ln.lower().startswith("disallow:")]
        allows = [ln.split(":", 1)[1].strip() for ln in lines if ln.lower().startswith("allow:")]
        issues: List[str] = []
        if fetched["status"] != 200:
            issues.append(f"robots.txt retornou HTTP {fetched['status']}")
        if not sitemaps:
            issues.append("Nenhuma diretiva Sitemap encontrada em robots.txt")
        if "/" in disallows:
            issues.append("ALERTA CRÍTICO: 'Disallow: /' detectado bloqueando todo o site!")
        return {
            "url": target,
            "status": fetched["status"],
            "duration_ms": fetched["duration_ms"],
            "sitemaps": sitemaps,
            "allow_count": len(allows),
            "disallow_count": len(disallows),
            "issues": issues,
            "health": "FAIL" if issues else "PASS",
        }

    def seo_sitemap(self, base_url: str = DEFAULT_SITE_URL, max_sub_sitemaps: int = 12) -> Dict[str, Any]:
        """Audit Avalia Solar sitemap-index.xml for forbidden routes, duplicates and coverage [R0]."""
        target = f"{base_url.rstrip('/')}/sitemap-index.xml"
        try:
            sm = self.research_sitemap(target, max_sub_sitemaps=max_sub_sitemaps)
        except Exception:
            target = f"{base_url.rstrip('/')}/sitemap.xml"
            sm = self.research_sitemap(target, max_sub_sitemaps=max_sub_sitemaps)

        # Re-check forbidden patterns in recent URLs & sub-sitemaps
        forbidden_hits: List[str] = []
        for u in sm.get("recent_urls", []):
            loc = u.get("loc") or ""
            if any(p.search(loc) for p in FORBIDDEN_SITEMAP_PATTERNS):
                forbidden_hits.append(loc)
        broken_subs = [s for s in sm.get("sub_sitemaps", []) if s.get("status") != 200]
        issues: List[str] = []
        if broken_subs:
            issues.append(f"{len(broken_subs)} sub-sitemap(s) com erro HTTP.")
        if forbidden_hits:
            issues.append(f"{len(forbidden_hits)} URL(s) proibidas detectadas no sitemap.")
        if sm.get("total_urls", 0) == 0:
            issues.append("Sitemap sem nenhuma URL listada.")
        sm["forbidden_hits"] = forbidden_hits
        sm["broken_sub_sitemaps"] = broken_subs
        sm["issues"] = issues
        sm["health"] = "FAIL" if issues else "PASS"
        return sm

    def seo_page_audit(self, url: str) -> Dict[str, Any]:
        """Full technical SEO audit of a single public URL (status, canonical, headings, JSON-LD) [R0]."""
        data = self.research_url(url, respect_robots=False, engine="stdlib")
        checks: List[Dict[str, Any]] = []
        score = 0

        def add_check(code: str, title: str, passed: bool, weight: int, detail: str = "") -> None:
            nonlocal score
            checks.append({"code": code, "title": title, "passed": passed, "weight": weight, "detail": detail})
            if passed:
                score += weight

        add_check("HTTP_200", "Retorna HTTP 200 OK", data["status"] == 200, 20, f"HTTP {data['status']}")
        add_check("INDEXABLE", "Não possui meta noindex", not data["noindex"], 15, data["robots_meta"] or "index, follow")
        add_check("CANONICAL", "Possui tag canonical válida", bool(data["canonical"]), 15, data["canonical"] or "ausente")
        add_check("TITLE_LEN", "Title entre 20 e 65 caracteres", 20 <= data["title_length"] <= 65, 15, f"{data['title_length']} chars")
        add_check("DESC_LEN", "Meta description entre 70 e 165 chars", 70 <= data["description_length"] <= 165, 10, f"{data['description_length']} chars")
        add_check("SINGLE_H1", "Possui exatamente 1 tag H1", data["h1_count"] == 1, 10, f"{data['h1_count']} H1(s)")
        add_check("JSON_LD", "Possui dados estruturados JSON-LD válidos", data["json_ld_count"] > 0 and not data["json_ld_errors"], 15, ", ".join(data["json_ld_types"]) or "nenhum")

        return {
            "url": url,
            "final_url": data["final_url"],
            "status": data["status"],
            "duration_ms": data["duration_ms"],
            "score": score,
            "grade": "PASS" if score >= 80 else ("WARN" if score >= 60 else "FAIL"),
            "title": data["title"],
            "canonical": data["canonical"],
            "h1": data["headings"]["h1"][:3],
            "h2_count": data["h2_count"],
            "json_ld_types": data["json_ld_types"],
            "word_count": data["word_count"],
            "checks": checks,
        }

    def seo_structured_data(self, url: str) -> Dict[str, Any]:
        """Extract and validate JSON-LD structured data blocks from a public page [R0]."""
        data = self.research_url(url, respect_robots=False, engine="stdlib")
        return {
            "url": url,
            "status": data["status"],
            "json_ld_count": data["json_ld_count"],
            "types": data["json_ld_types"],
            "errors": data["json_ld_errors"],
            "objects": data["json_ld_objects"],
            "valid": data["json_ld_count"] > 0 and not data["json_ld_errors"],
        }

    def seo_core_web_vitals(self, url: str = DEFAULT_SITE_URL, strategy: str = "mobile") -> Dict[str, Any]:
        """Query free Google PageSpeed Insights API (0 MB RAM on VPS) for Core Web Vitals [R0]."""
        clean_url = validate_safe_url(url)
        strat = strategy.lower() if strategy.lower() in ("mobile", "desktop") else "mobile"
        params = [
            ("url", clean_url),
            ("strategy", strat),
            ("category", "performance"),
            ("category", "seo"),
            ("category", "accessibility"),
            ("category", "best-practices"),
        ]
        psi_key = os.getenv("PAGESPEED_API_KEY", "").strip()
        if psi_key:
            params.append(("key", psi_key))
        endpoint = f"https://www.googleapis.com/pagespeedonline/v5/runPagespeed?{urllib.parse.urlencode(params)}"
        req = urllib.request.Request(endpoint, headers={"User-Agent": DEFAULT_USER_AGENT})
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                raw = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as err:
            detail = err.read().decode("utf-8", errors="replace")[:300]
            raise self._err(f"PageSpeed Insights API HTTP {err.code}: {detail}") from err

        lhr = raw.get("lighthouseResult", {})
        cats = lhr.get("categories", {})
        audits = lhr.get("audits", {})

        def score_pct(key: str) -> Optional[int]:
            v = (cats.get(key) or {}).get("score")
            return int(round(v * 100)) if v is not None else None

        return {
            "url": clean_url,
            "strategy": strat,
            "scores": {
                "performance": score_pct("performance"),
                "seo": score_pct("seo"),
                "accessibility": score_pct("accessibility"),
                "best_practices": score_pct("best-practices"),
            },
            "metrics": {
                "lcp": (audits.get("largest-contentful-paint") or {}).get("displayValue"),
                "cls": (audits.get("cumulative-layout-shift") or {}).get("displayValue"),
                "fcp": (audits.get("first-contentful-paint") or {}).get("displayValue"),
                "tbt": (audits.get("total-blocking-time") or {}).get("displayValue"),
                "speed_index": (audits.get("speed-index") or {}).get("displayValue"),
            },
            "field_overall_category": (raw.get("loadingExperience") or {}).get("overall_category"),
        }

    def seo_report(self, base_url: str = DEFAULT_SITE_URL) -> Dict[str, Any]:
        """Consolidated SEO health report combining robots, sitemap, home audit, and DB counters [R0]."""
        robots = self.seo_robots(base_url)
        sitemap = self.seo_sitemap(base_url, max_sub_sitemaps=5)
        home = self.seo_page_audit(base_url)
        db_sql = """
        SELECT json_build_object(
          'articles_published', (SELECT COUNT(*) FROM articles WHERE status = 'published'),
          'articles_draft', (SELECT COUNT(*) FROM articles WHERE status = 'draft'),
          'seo_landing_pages', (SELECT COUNT(*) FROM seo_landing_pages),
          'active_categories', (SELECT COUNT(*) FROM categories WHERE status = 'active'),
          'active_companies', (SELECT COUNT(*) FROM companies WHERE status = 'active'),
          'search_zero_results', (SELECT COUNT(*) FROM search_zero_results)
        );
        """
        db_stats = self.run_sql_json(db_sql)
        return {
            "base_url": base_url,
            "robots_health": robots["health"],
            "sitemap_health": sitemap["health"],
            "sitemap_total_urls": sitemap.get("total_urls", 0),
            "home_seo_score": home["score"],
            "home_json_ld_types": home["json_ld_types"],
            "database": db_stats if isinstance(db_stats, dict) else {},
        }

    # ==================================================================
    # 4. AEO / GEO INTELLIGENCE EXPANSION (avalia aeo ...) — $0
    # ==================================================================
    def aeo_llms_txt(self, base_url: str = DEFAULT_SITE_URL) -> Dict[str, Any]:
        """Audit live /llms.txt for AI search engines (ChatGPT, Perplexity, Claude, Gemini) [R0]."""
        target = validate_safe_url(f"{base_url.rstrip('/')}/llms.txt")
        fetched = safe_http_fetch(target, timeout=15)
        body = fetched["body"]
        urls = re.findall(r"https?://[^\s\)\]>]+", body)
        sections = [ln.lstrip("# ").strip() for ln in body.splitlines() if ln.startswith("## ")]
        issues: List[str] = []
        if fetched["status"] != 200:
            issues.append(f"llms.txt retornou HTTP {fetched['status']}")
        if len(body) < 300:
            issues.append("Conteúdo de llms.txt muito curto (<300 chars).")
        if not urls:
            issues.append("Nenhuma URL canônica listada em llms.txt.")
        return {
            "url": target,
            "status": fetched["status"],
            "byte_size": fetched["byte_size"],
            "line_count": len(body.splitlines()),
            "sections": sections,
            "canonical_urls_referenced": len(urls),
            "issues": issues,
            "health": "PASS" if not issues else "WARN",
        }

    def aeo_answer_readiness(self) -> Dict[str, Any]:
        """Audit FAQ, entity, and direct-answer coverage across the Avalia Solar database [R0]."""
        sql = """
        SELECT json_build_object(
          'global_faqs_total', (SELECT COUNT(*) FROM faqs),
          'category_faqs_total', (SELECT COUNT(*) FROM category_faqs),
          'categories_with_faqs', (SELECT COUNT(DISTINCT category_id) FROM category_faqs),
          'categories_active', (SELECT COUNT(*) FROM categories WHERE status = 'active'),
          'company_faqs_total', (SELECT COUNT(*) FROM company_faqs),
          'companies_with_faqs', (SELECT COUNT(DISTINCT company_id) FROM company_faqs),
          'companies_active', (SELECT COUNT(*) FROM companies WHERE status = 'active'),
          'published_articles', (SELECT COUNT(*) FROM articles WHERE status = 'published'),
          'knowledge_articles', (SELECT COUNT(*) FROM knowledge_articles)
        );
        """
        raw = self.run_sql_json(sql)
        d = raw if isinstance(raw, dict) else {}
        cat_active = d.get("categories_active") or 1
        comp_active = d.get("companies_active") or 1
        d["category_faq_coverage_pct"] = round((d.get("categories_with_faqs", 0) / cat_active) * 100, 1)
        d["company_faq_coverage_pct"] = round((d.get("companies_with_faqs", 0) / comp_active) * 100, 1)
        return d

    def aeo_mcp_readiness(self) -> Dict[str, Any]:
        """Check Avalia Solar MCP Server database readiness (credentials & approval requests) [R0]."""
        sql = """
        SELECT json_build_object(
          'total_credentials', (SELECT COUNT(*) FROM mcp_agent_credentials),
          'active_credentials', (SELECT COUNT(*) FROM mcp_agent_credentials WHERE status = 'active' AND revoked_at IS NULL),
          'pending_approvals', (SELECT COUNT(*) FROM mcp_approval_requests WHERE status = 'pending'),
          'executed_approvals', (SELECT COUNT(*) FROM mcp_approval_requests WHERE executed_at IS NOT NULL),
          'rejected_approvals', (SELECT COUNT(*) FROM mcp_approval_requests WHERE status = 'rejected')
        );
        """
        raw = self.run_sql_json(sql)
        return raw if isinstance(raw, dict) else {}

    def aeo_audit(self, base_url: str = DEFAULT_SITE_URL) -> Dict[str, Any]:
        """Consolidated AEO/GEO readiness scorecard (0-100) [R0]."""
        llms = self.aeo_llms_txt(base_url)
        home = self.seo_page_audit(base_url)
        ans = self.aeo_answer_readiness()
        mcp = self.aeo_mcp_readiness()

        score = 0
        checks: List[Dict[str, Any]] = []
        for code, title, passed, weight in [
            ("LLMS_TXT", "/llms.txt acessível e populado", llms["health"] == "PASS", 25),
            ("HOME_JSONLD", "Schema JSON-LD válido na home", bool(home.get("json_ld_types")), 20),
            ("GLOBAL_FAQS", "FAQs globais canônicas populadas", ans.get("global_faqs_total", 0) > 0, 15),
            ("CAT_FAQS", "Cobertura de FAQs em categorias >= 25%", ans.get("category_faq_coverage_pct", 0) >= 25.0, 20),
            ("EDITORIAL_DEPTH", "Base editorial >= 10 artigos publicados", ans.get("published_articles", 0) >= 10, 20),
        ]:
            checks.append({"code": code, "title": title, "passed": passed, "weight": weight})
            if passed:
                score += weight

        return {
            "base_url": base_url,
            "aeo_score": score,
            "grade": "PASS" if score >= 80 else ("WARN" if score >= 50 else "FAIL"),
            "checks": checks,
            "llms_txt": llms,
            "answer_readiness": ans,
            "mcp_readiness": mcp,
        }

    # ==================================================================
    # 5. NEWS RADAR SOLAR RSS/ATOM (avalia news ...) — $0
    # ==================================================================
    def news_sources(self) -> Dict[str, Any]:
        """List curated zero-cost RSS/Atom solar industry sources [R0]."""
        return {"count": len(SOLAR_RSS_SOURCES), "sources": SOLAR_RSS_SOURCES}

    def news_discover(self, category: str = "all", limit_per_source: int = 5) -> Dict[str, Any]:
        """Fetch and deduplicate latest solar news from public RSS/Atom feeds ($0) [R1]."""
        cat_filter = (category or "all").lower().strip()
        selected = [s for s in SOLAR_RSS_SOURCES if cat_filter == "all" or s["category"] == cat_filter]
        seen_hashes: set[str] = set()
        seen_titles: set[str] = set()
        discovered: List[Dict[str, Any]] = []
        errors: List[Dict[str, str]] = []

        for src in selected:
            try:
                fetched = safe_http_fetch(src["url"], timeout=12, max_bytes=2 * 1024 * 1024)
                if fetched["status"] != 200:
                    errors.append({"source": src["name"], "error": f"HTTP {fetched['status']}"})
                    continue
                items = parse_rss_or_atom(fetched["body"], source_name=src["name"], category=src["category"])
                added = 0
                for it in items:
                    norm_title = re.sub(r"\W+", "", it["title"].lower())[:80]
                    if it["url_hash"] in seen_hashes or norm_title in seen_titles:
                        continue
                    seen_hashes.add(it["url_hash"])
                    seen_titles.add(norm_title)
                    discovered.append(it)
                    added += 1
                    if added >= int(limit_per_source):
                        break
            except Exception as exc:
                errors.append({"source": src["name"], "error": str(exc)})

        return {
            "category": cat_filter,
            "sources_queried": len(selected),
            "discovered_count": len(discovered),
            "errors_count": len(errors),
            "items": discovered,
            "errors": errors,
        }

    def news_list(self, status: Optional[str] = None, limit: int = 30) -> Dict[str, Any]:
        """List stored news items from news_items table [R0]."""
        filt = f"WHERE status = {self._sql_lit(status)}" if status else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT id, title, source_name, source_url, category, status, published, published_at, created_at
          FROM news_items
          {filt}
          ORDER BY published_at DESC NULLS LAST, id DESC
          LIMIT {int(limit)}
        ) t;
        """
        rows = self.run_sql_json(sql)
        items = rows if isinstance(rows, list) else []
        return {"count": len(items), "items": items}

    def news_ingest(
        self,
        category: str = "all",
        limit_per_source: int = 3,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Discover latest RSS solar news and persist new drafts into news_items (deduplicated) [R2]."""
        if not dry_run:
            self._validate_reason_req(reason)

        disc = self.news_discover(category=category, limit_per_source=limit_per_source)
        existing_sql = "SELECT COALESCE(json_agg(source_url), '[]'::json) FROM news_items WHERE source_url IS NOT NULL;"
        existing_urls = set(self.run_sql_json(existing_sql) or [])
        to_insert = [it for it in disc["items"] if it["source_url"] not in existing_urls]

        preview = {
            "category": category,
            "discovered_count": disc["discovered_count"],
            "already_existing": disc["discovered_count"] - len(to_insert),
            "new_items_count": len(to_insert),
            "new_items": to_insert,
            "applied": not dry_run,
        }
        if dry_run or not to_insert:
            return preview

        stmts: List[str] = []
        for it in to_insert:
            words = len((it.get("summary") or "").split())
            read_min = max(1, min(15, words // 180 + 1))
            stmts.append(
                f"""INSERT INTO news_items (title, summary, source_name, source_url, category, reading_time_minutes, published_at, published, status, created_at, updated_at)
                VALUES ({self._sql_lit(it['title'][:250])}, {self._sql_lit(it['summary'])}, {self._sql_lit(it['source_name'])}, {self._sql_lit(it['source_url'])}, {self._sql_lit(it['category'])}, {read_min}, NOW(), FALSE, 'draft', NOW(), NOW());"""
            )
        sql_exec = f"BEGIN;\n{''.join(stmts)}\nCOMMIT;\nSELECT json_build_object('inserted', {len(stmts)})::text;"
        self.run_sql_json(sql_exec)
        preview["inserted_count"] = len(stmts)
        return preview

    def news_briefing(self, limit: int = 10) -> Dict[str, Any]:
        """Generate an editorial opportunity briefing combining live solar news with internal catalog themes [R0]."""
        disc = self.news_discover(category="all", limit_per_source=3)
        top_news = disc["items"][: int(limit)]
        cat_sql = """
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT id, name, seo_url, companies_count FROM categories WHERE status = 'active' ORDER BY companies_count DESC NULLS LAST LIMIT 10
        ) t;
        """
        top_cats = self.run_sql_json(cat_sql) or []
        return {
            "generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "headlines_count": len(top_news),
            "headlines": top_news,
            "top_categories_for_cross_link": top_cats,
            "editorial_recommendations": [
                f"Pauta sugerida ({n['category']}): '{n['title']}' — Fonte: {n['source_name']}"
                for n in top_news[:5]
            ],
        }

    # ==================================================================
    # 6. KNOWLEDGE BASE PT-BR (avalia knowledge ...) — $0
    # ==================================================================
    def knowledge_list(self, status: Optional[str] = None, limit: int = 30) -> Dict[str, Any]:
        """List curated knowledge documents in knowledge_articles [R0]."""
        filt = f"WHERE k.status = {self._sql_lit(status)}" if status else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT
            k.id, k.title, k.slug, k.status, k.category_id, c.name as category_name,
            LENGTH(COALESCE(k.content, '')) as content_length,
            k.published_at, k.updated_at,
            EXTRACT(DAY FROM NOW() - k.updated_at)::int as age_days
          FROM knowledge_articles k
          LEFT JOIN categories c ON c.id = k.category_id
          {filt}
          ORDER BY k.updated_at DESC
          LIMIT {int(limit)}
        ) t;
        """
        rows = self.run_sql_json(sql)
        items = rows if isinstance(rows, list) else []
        return {"count": len(items), "articles": items}

    def knowledge_search(self, query: str, limit: int = 15) -> Dict[str, Any]:
        """Hybrid Portuguese lexical + trigram search over knowledge_articles (zero pgvector needed) [R0]."""
        q = (query or "").strip()
        if not q:
            raise self._val_err("Informe o termo de busca.")
        q_lit = self._sql_lit(q)
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT
            k.id, k.title, k.slug, k.status, c.name as category_name,
            LEFT(k.content, 300) as excerpt,
            ROUND((
              ts_rank(
                to_tsvector('portuguese', unaccent(COALESCE(k.title, '') || ' ' || COALESCE(k.content, ''))),
                plainto_tsquery('portuguese', unaccent({q_lit}))
              ) + similarity(unaccent(LOWER(k.title)), unaccent(LOWER({q_lit})))
            )::numeric, 4) as relevance_score,
            k.updated_at
          FROM knowledge_articles k
          LEFT JOIN categories c ON c.id = k.category_id
          WHERE
            to_tsvector('portuguese', unaccent(COALESCE(k.title, '') || ' ' || COALESCE(k.content, ''))) @@ plainto_tsquery('portuguese', unaccent({q_lit}))
            OR similarity(unaccent(LOWER(k.title)), unaccent(LOWER({q_lit}))) > 0.15
            OR k.content ILIKE '%' || {q_lit} || '%'
          ORDER BY relevance_score DESC, k.updated_at DESC
          LIMIT {int(limit)}
        ) t;
        """
        rows = self.run_sql_json(sql)
        items = rows if isinstance(rows, list) else []
        return {"query": q, "engine": "postgres-tsvector-pt-pg_trgm", "count": len(items), "results": items}

    def knowledge_ingest(
        self,
        title: str,
        category_id: int,
        content: Optional[str] = None,
        source_url: Optional[str] = None,
        certainty: str = "known",
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Ingest curated knowledge with provenance header into knowledge_articles [R2]."""
        if not dry_run:
            self._validate_reason_req(reason)
        if not title or not title.strip():
            raise self._val_err("Título é obrigatório.")

        body_text = (content or "").strip()
        if source_url and not body_text:
            crawled = self.research_url(source_url, respect_robots=True, engine="stdlib")
            body_text = crawled.get("markdown_excerpt") or crawled.get("description") or title
        if not body_text:
            raise self._val_err("Informe --content ou --source-url para ingerir conhecimento.")

        now_iso = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        provenance = (
            f"<!-- PROVENANCE | source_url={source_url or 'internal'} | certainty={certainty} | collected_at={now_iso} -->\n\n"
            f"{body_text}"
        )
        slug = _slugify_simple(title)
        preview = {
            "title": title.strip(),
            "slug": slug,
            "category_id": int(category_id),
            "source_url": source_url,
            "certainty": certainty,
            "content_length": len(provenance),
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        sql = f"""
        INSERT INTO knowledge_articles (title, slug, content, category_id, status, created_at, updated_at)
        VALUES ({self._sql_lit(title.strip())}, {self._sql_lit(slug)}, {self._sql_lit(provenance)}, {int(category_id)}, 'draft', NOW(), NOW())
        ON CONFLICT (slug) DO UPDATE SET content = EXCLUDED.content, updated_at = NOW()
        RETURNING json_build_object('id', id, 'slug', slug, 'status', status)::text;
        """
        saved = self.run_sql_json(sql)
        preview["record"] = saved
        return preview

    def knowledge_freshness(self, max_age_days: int = 90) -> Dict[str, Any]:
        """Audit stale knowledge documents older than max_age_days [R0]."""
        sql = f"""
        SELECT json_build_object(
          'total_articles', (SELECT COUNT(*) FROM knowledge_articles),
          'stale_count', (SELECT COUNT(*) FROM knowledge_articles WHERE updated_at < NOW() - INTERVAL '{int(max_age_days)} days'),
          'stale_articles', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT id, title, slug, status, updated_at, EXTRACT(DAY FROM NOW() - updated_at)::int as age_days
              FROM knowledge_articles
              WHERE updated_at < NOW() - INTERVAL '{int(max_age_days)} days'
              ORDER BY updated_at ASC
              LIMIT 30
            ) t
          ), '[]'::json)
        );
        """
        raw = self.run_sql_json(sql)
        data = raw if isinstance(raw, dict) else {}
        data["max_age_days"] = int(max_age_days)
        return data

    def knowledge_export(self, limit: int = 100) -> Dict[str, Any]:
        """Export structured knowledge base entries for agent consumption [R0]."""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT k.id, k.title, k.slug, k.status, c.name as category_name, k.content, k.updated_at
          FROM knowledge_articles k
          LEFT JOIN categories c ON c.id = k.category_id
          ORDER BY k.updated_at DESC
          LIMIT {int(limit)}
        ) t;
        """
        rows = self.run_sql_json(sql)
        items = rows if isinstance(rows, list) else []
        return {"count": len(items), "exported_at": datetime.datetime.now(datetime.timezone.utc).isoformat(), "items": items}

    # ==================================================================
    # 7. CONTENT STUDIO INTELLIGENCE (avalia content brief/draft/validate) — $0
    # ==================================================================
    def content_brief(self, topic: str, category_id: Optional[int] = None) -> Dict[str, Any]:
        """Build a data-driven editorial briefing crossing internal companies, products, FAQs, zero-results & KB [R0]."""
        t_lit = self._sql_lit(topic.strip())
        cat_cond = f"id = {int(category_id)}" if category_id else f"(name ILIKE '%' || {t_lit} || '%' OR seo_url ILIKE '%' || {t_lit} || '%')"
        sql = f"""
        SELECT json_build_object(
          'matching_categories', COALESCE((
            SELECT json_agg(row_to_json(c)) FROM (
              SELECT id, name, seo_url, companies_count FROM categories WHERE {cat_cond} LIMIT 5
            ) c
          ), '[]'::json),
          'related_zero_results', COALESCE((
            SELECT json_agg(row_to_json(z)) FROM (
              SELECT LOWER(TRIM(query)) as query, COUNT(*) as searches
              FROM search_zero_results
              WHERE query ILIKE '%' || {t_lit} || '%'
              GROUP BY LOWER(TRIM(query))
              ORDER BY searches DESC
              LIMIT 10
            ) z
          ), '[]'::json),
          'related_faqs', COALESCE((
            SELECT json_agg(row_to_json(f)) FROM (
              SELECT question, LEFT(answer, 200) as answer_preview
              FROM category_faqs
              WHERE question ILIKE '%' || {t_lit} || '%' OR answer ILIKE '%' || {t_lit} || '%'
              LIMIT 8
            ) f
          ), '[]'::json),
          'top_verified_companies', COALESCE((
            SELECT json_agg(row_to_json(co)) FROM (
              SELECT id, name, slug, state, city, rating_avg, reviews_count
              FROM companies
              WHERE status = 'active' AND verified = TRUE
              ORDER BY reviews_count DESC NULLS LAST, rating_avg DESC NULLS LAST
              LIMIT 5
            ) co
          ), '[]'::json),
          'existing_articles', COALESCE((
            SELECT json_agg(row_to_json(a)) FROM (
              SELECT id, title, slug, status, views_count
              FROM articles
              WHERE title ILIKE '%' || {t_lit} || '%' OR content ILIKE '%' || {t_lit} || '%'
              LIMIT 5
            ) a
          ), '[]'::json)
        );
        """
        raw = self.run_sql_json(sql)
        data = raw if isinstance(raw, dict) else {}
        data["topic"] = topic.strip()
        data["recommended_structure"] = [
            "H1: Título com palavra-chave principal e ano atual (50–60 chars)",
            "Bloco .as-summary: Resposta direta (AEO/GEO) em 40–60 palavras",
            "H2: Panorama técnico e regulatório no Brasil (com fontes da Knowledge Base)",
            "H2: Comparativo prático com dados reais de empresas/produtos do Avalia Solar",
            "H2: Perguntas Frequentes (FAQPage JSON-LD)",
            "CTA contextual para /compare e /calculadora",
        ]
        return data

    def content_draft(
        self,
        title: str,
        category_id: int,
        excerpt: str,
        html_content: str,
        seo_keywords: str = "",
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Create a draft article in articles table (NEVER auto-publishes; human review required) [R2]."""
        if not dry_run:
            self._validate_reason_req(reason)
        if not title or not title.strip():
            raise self._val_err("Título do artigo é obrigatório.")

        slug = _slugify_simple(title)
        seo_title = title.strip()[:60]
        seo_desc = (excerpt or title).strip()[:155]
        preview = {
            "title": title.strip(),
            "slug": slug,
            "category_id": int(category_id),
            "status": "draft",
            "seo_title": seo_title,
            "seo_description": seo_desc,
            "content_length": len(html_content or ""),
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        author_sql = "SELECT id FROM admin_users ORDER BY id ASC LIMIT 1;"
        author_row = self.run_sql_json(author_sql)
        author_id = author_row.get("id") if isinstance(author_row, dict) else None
        if not author_id:
            raise self._err("Nenhum AdminUser encontrado para atribuir como author_id do artigo.")

        sql = f"""
        INSERT INTO articles (
          title, slug, content, excerpt, category_id, author_id, status,
          seo_title, seo_description, meta_title, meta_description, seo_keywords,
          views_count, featured, sponsored, created_at, updated_at
        )
        VALUES (
          {self._sql_lit(title.strip())}, {self._sql_lit(slug)}, {self._sql_lit(html_content)},
          {self._sql_lit(excerpt)}, {int(category_id)}, {int(author_id)}, 'draft',
          {self._sql_lit(seo_title)}, {self._sql_lit(seo_desc)},
          {self._sql_lit(seo_title)}, {self._sql_lit(seo_desc)}, {self._sql_lit(seo_keywords)},
          0, FALSE, FALSE, NOW(), NOW()
        )
        RETURNING json_build_object('id', id, 'slug', slug, 'status', status)::text;
        """
        saved = self.run_sql_json(sql)
        preview["record"] = saved
        return preview

    def content_validate(self, article_id: int) -> Dict[str, Any]:
        """Validate an article against real Rails Article model publication gates [R0]."""
        sql = f"""
        SELECT row_to_json(t) FROM (
          SELECT
            a.id, a.title, a.slug, a.status, a.category_id, a.author_id, a.excerpt,
            a.seo_title, a.meta_title, a.seo_description, a.meta_description, a.content,
            EXISTS(
              SELECT 1 FROM active_storage_attachments att
              WHERE att.record_type = 'Article' AND att.record_id = a.id AND att.name = 'banner'
            ) as has_banner
          FROM articles a
          WHERE a.id = {int(article_id)}
        ) t;
        """
        art = self.run_sql_json(sql)
        if not art or not isinstance(art, dict) or not art.get("id"):
            raise self._err(f"Artigo ID {article_id} não encontrado.")

        content = art.get("content") or ""
        eff_title = art.get("seo_title") or art.get("meta_title") or art.get("title") or ""
        eff_desc = art.get("seo_description") or art.get("meta_description") or art.get("excerpt") or ""
        has_h2 = bool(re.search(r"<h2\b", content, re.I)) or ("## " in content)
        word_count = len(re.sub(r"<[^>]+>", " ", content).split())

        checks: List[Dict[str, Any]] = []
        score = 0
        for code, title_c, passed, weight, detail in [
            ("HAS_BANNER", "Banner anexado no ActiveStorage (obrigatório p/ publicar)", bool(art.get("has_banner")), 25, "Anexado" if art.get("has_banner") else "Ausente"),
            ("HAS_H2", "Possui subtítulos estruturados (H2)", has_h2, 15, "OK" if has_h2 else "Sem H2"),
            ("SEO_TITLE", "SEO Title entre 25 e 65 caracteres", 25 <= len(eff_title) <= 65, 15, f"{len(eff_title)} chars"),
            ("SEO_DESC", "SEO Description entre 70 e 165 caracteres", 70 <= len(eff_desc) <= 165, 15, f"{len(eff_desc)} chars"),
            ("DEPTH", "Profundidade editorial (>= 400 palavras)", word_count >= 400, 15, f"{word_count} palavras"),
            ("EXCERPT", "Excerpt preenchido", bool((art.get("excerpt") or "").strip()), 15, "OK" if art.get("excerpt") else "Vazio"),
        ]:
            checks.append({"code": code, "title": title_c, "passed": passed, "weight": weight, "detail": detail})
            if passed:
                score += weight

        return {
            "article_id": art["id"],
            "title": art["title"],
            "slug": art["slug"],
            "status": art["status"],
            "word_count": word_count,
            "score": score,
            "ready_to_publish": all(c["passed"] for c in checks if c["code"] in ("HAS_BANNER", "HAS_H2", "SEO_TITLE", "SEO_DESC")),
            "checks": checks,
        }

    # ==================================================================
    # 8. MARKET TRENDS & KEYWORD GAPS (avalia market trends / keyword-gaps) — $0
    # ==================================================================
    def market_trends(self, days: int = 30) -> Dict[str, Any]:
        """Analyze internal demand velocity from buyer_intent_activities, intent_scores & company_daily_stats [R0]."""
        sql = f"""
        SELECT json_build_object(
          'window_days', {int(days)},
          'top_states_by_intent', COALESCE((
            SELECT json_agg(row_to_json(s)) FROM (
              SELECT COALESCE(NULLIF(TRIM(c.state), ''), 'N/D') as state, COUNT(*) as signals, COUNT(DISTINCT b.company_id) as companies
              FROM buyer_intent_activities b
              JOIN companies c ON c.id = b.company_id
              WHERE b.created_at >= NOW() - INTERVAL '{int(days)} days'
              GROUP BY COALESCE(NULLIF(TRIM(c.state), ''), 'N/D')
              ORDER BY signals DESC
              LIMIT 10
            ) s
          ), '[]'::json),
          'top_signal_types', COALESCE((
            SELECT json_agg(row_to_json(st)) FROM (
              SELECT signal_type, COUNT(*) as count
              FROM buyer_intent_activities
              WHERE created_at >= NOW() - INTERVAL '{int(days)} days'
              GROUP BY signal_type
              ORDER BY count DESC
              LIMIT 10
            ) st
          ), '[]'::json),
          'daily_stats_summary', (
            SELECT row_to_json(ds) FROM (
              SELECT
                COALESCE(SUM(profile_views), 0) as total_views,
                COALESCE(SUM(cta_clicks), 0) as total_cta_clicks,
                COALESCE(SUM(whatsapp_clicks), 0) as total_whatsapp_clicks,
                COALESCE(SUM(leads), 0) as total_leads
              FROM company_daily_stats
              WHERE day >= CURRENT_DATE - INTERVAL '{int(days)} days'
            ) ds
          )
        );
        """
        raw = self.run_sql_json(sql)
        return raw if isinstance(raw, dict) else {}

    def market_keyword_gaps(self, limit: int = 25) -> Dict[str, Any]:
        """Cross search_zero_results against existing categories and published articles to find exact content gaps [R0]."""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT
            LOWER(TRIM(z.query)) as keyword,
            COUNT(*) as zero_result_searches,
            EXISTS(SELECT 1 FROM categories c WHERE LOWER(c.name) LIKE '%' || LOWER(TRIM(z.query)) || '%') as has_category_match,
            EXISTS(SELECT 1 FROM articles a WHERE a.status = 'published' AND LOWER(a.title) LIKE '%' || LOWER(TRIM(z.query)) || '%') as has_article_match
          FROM search_zero_results z
          WHERE LENGTH(TRIM(z.query)) >= 3
          GROUP BY LOWER(TRIM(z.query))
          ORDER BY zero_result_searches DESC
          LIMIT {int(limit)}
        ) t;
        """
        rows = self.run_sql_json(sql)
        items = rows if isinstance(rows, list) else []
        uncovered = [it for it in items if not it.get("has_category_match") and not it.get("has_article_match")]
        return {
            "total_keywords_analyzed": len(items),
            "uncovered_gaps_count": len(uncovered),
            "gaps": items,
        }

    # ==================================================================
    # 9. OPS EXPANSION (avalia ops vps-health / sidekiq-status / db-health / voice-reviews) — $0
    # ==================================================================
    def ops_vps_health(self) -> Dict[str, Any]:
        """Inspect host RAM, Swap, CPU, disk and Docker containers (local or remote prod SSH) [R0]."""
        cmd_str = (
            "free -m | awk 'NR==2{printf \"RAM_TOTAL=%s RAM_USED=%s RAM_AVAIL=%s\\n\",$2,$3,$7} "
            "NR==3{printf \"SWAP_TOTAL=%s SWAP_USED=%s\\n\",$2,$3}'; "
            "echo CPU_CORES=$(nproc); "
            "df -h / | awk 'NR==2{printf \"DISK_USED_PCT=%s DISK_AVAIL=%s\\n\",$5,$4}'; "
            "echo '---CONTAINERS---'; "
            "docker ps --format '{{.Names}}|{{.Status}}'"
        )
        if self.env == "prod":
            from cli_anything.avalia.utils.avalia_backend import DEFAULT_PROD_SSH_TARGET
            proc = subprocess.run(
                ["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=8", DEFAULT_PROD_SSH_TARGET, cmd_str],
                capture_output=True, text=True, timeout=20, check=False,
            )
        else:
            proc = subprocess.run(["bash", "-lc", cmd_str], capture_output=True, text=True, timeout=15, check=False)

        if proc.returncode != 0:
            raise self._err(f"Falha ao coletar telemetria do host ({self.env}): {proc.stderr.strip()}")

        metrics: Dict[str, Any] = {}
        containers: List[Dict[str, str]] = []
        in_containers = False
        for line in proc.stdout.splitlines():
            ln = line.strip()
            if ln == "---CONTAINERS---":
                in_containers = True
                continue
            if in_containers and "|" in ln:
                cname, cstatus = ln.split("|", 1)
                containers.append({"name": cname, "status": cstatus})
            else:
                for tok in ln.split():
                    if "=" in tok:
                        k, v = tok.split("=", 1)
                        metrics[k] = int(v) if v.isdigit() else v

        ram_total = metrics.get("RAM_TOTAL", 0) or 1
        ram_avail = metrics.get("RAM_AVAIL", 0)
        swap_total = metrics.get("SWAP_TOTAL", 0) or 1
        swap_used = metrics.get("SWAP_USED", 0)
        swap_pct = round((swap_used / swap_total) * 100, 1)

        alerts: List[str] = []
        if swap_pct >= 80.0:
            alerts.append(f"Swap crítico em {swap_pct}% ({swap_used}/{swap_total} MB). Proibido rodar headless browser neste host.")
        if ram_avail < 800:
            alerts.append(f"RAM disponível baixa ({ram_avail} MB / {ram_total} MB). Recomendado upgrade para 8GB.")

        return {
            "env": self.env,
            "ram_total_mb": metrics.get("RAM_TOTAL", 0),
            "ram_used_mb": metrics.get("RAM_USED", 0),
            "ram_available_mb": ram_avail,
            "swap_total_mb": metrics.get("SWAP_TOTAL", 0),
            "swap_used_mb": swap_used,
            "swap_used_pct": swap_pct,
            "cpu_cores": metrics.get("CPU_CORES", 0),
            "disk_used_pct": metrics.get("DISK_USED_PCT", "—"),
            "disk_available": metrics.get("DISK_AVAIL", "—"),
            "containers_count": len(containers),
            "containers": containers,
            "alerts": alerts,
            "status": "CRITICAL" if swap_pct >= 90.0 or ram_avail < 500 else ("WARN" if alerts else "HEALTHY"),
        }

    def ops_sidekiq_status(self) -> Dict[str, Any]:
        """Inspect Sidekiq queues, retries, scheduled and dead jobs directly via Redis CLI (zero Rails boot) [R0]."""
        queues = ["critical", "voice_reviews", "mailers", "sales_email_sync", "default", "notifications", "analytics", "maintenance", "low"]
        redis_script = (
            "PASS=$(docker exec ab0-backend printenv REDIS_PASSWORD 2>/dev/null || true); "
            "AUTH_ARGS=''; [ -n \"$PASS\" ] && AUTH_ARGS=\"-a $PASS --no-auth-warning\"; "
            f"for q in {' '.join(queues)}; do echo \"Q:$q:$(docker exec ab0-redis redis-cli $AUTH_ARGS LLEN queue:$q)\"; done; "
            "echo \"RETRY:$(docker exec ab0-redis redis-cli $AUTH_ARGS ZCARD retry)\"; "
            "echo \"SCHEDULE:$(docker exec ab0-redis redis-cli $AUTH_ARGS ZCARD schedule)\"; "
            "echo \"DEAD:$(docker exec ab0-redis redis-cli $AUTH_ARGS ZCARD dead)\"; "
            "echo \"PROCESSED:$(docker exec ab0-redis redis-cli $AUTH_ARGS GET stat:processed)\"; "
            "echo \"FAILED:$(docker exec ab0-redis redis-cli $AUTH_ARGS GET stat:failed)\""
        )
        if self.env == "prod":
            from cli_anything.avalia.utils.avalia_backend import DEFAULT_PROD_SSH_TARGET
            proc = subprocess.run(
                ["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=8", DEFAULT_PROD_SSH_TARGET, redis_script],
                capture_output=True, text=True, timeout=20, check=False,
            )
        else:
            proc = subprocess.run(["bash", "-lc", redis_script], capture_output=True, text=True, timeout=15, check=False)

        if proc.returncode != 0:
            raise self._err(f"Falha ao consultar Redis/Sidekiq ({self.env}): {proc.stderr.strip()}")

        q_counts: Dict[str, int] = {}
        stats: Dict[str, int] = {"retry": 0, "schedule": 0, "dead": 0, "processed": 0, "failed": 0}
        for line in proc.stdout.splitlines():
            ln = line.strip()
            if ln.startswith("Q:"):
                parts = ln.split(":")
                if len(parts) == 3:
                    q_counts[parts[1]] = int(parts[2]) if parts[2].isdigit() else 0
            elif ":" in ln:
                k, v = ln.split(":", 1)
                kl = k.lower()
                if kl in stats:
                    stats[kl] = int(v) if v.isdigit() else 0

        total_enqueued = sum(q_counts.values())
        return {
            "env": self.env,
            "queues": q_counts,
            "total_enqueued": total_enqueued,
            **stats,
            "status": "WARN" if stats["dead"] > 50 or total_enqueued > 500 else "HEALTHY",
        }

    def ops_db_health(self) -> Dict[str, Any]:
        """Audit PostgreSQL database size, cache hit ratio, active connections, extensions and top tables [R0]."""
        sql = """
        SELECT json_build_object(
          'db_size_pretty', pg_size_pretty(pg_database_size(current_database())),
          'db_size_bytes', pg_database_size(current_database()),
          'active_connections', (SELECT COUNT(*) FROM pg_stat_activity WHERE datname = current_database()),
          'cache_hit_ratio_pct', (
            SELECT COALESCE(ROUND((SUM(blks_hit) * 100.0 / NULLIF(SUM(blks_hit + blks_read), 0))::numeric, 2), 100.0)
            FROM pg_stat_database WHERE datname = current_database()
          ),
          'extensions', (SELECT COALESCE(json_agg(extname ORDER BY extname), '[]'::json) FROM pg_extension),
          'top_tables', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT
                relname as table_name,
                n_live_tup as live_rows,
                n_dead_tup as dead_tuples,
                pg_size_pretty(pg_total_relation_size(relid)) as total_size
              FROM pg_stat_user_tables
              ORDER BY pg_total_relation_size(relid) DESC
              LIMIT 12
            ) t
          ), '[]'::json)
        );
        """
        raw = self.run_sql_json(sql)
        return raw if isinstance(raw, dict) else {}

    def ops_voice_reviews(self) -> Dict[str, Any]:
        """Audit Voice Reviews pipeline (sessions, transcripts, assets, publications) [R0]."""
        sql = """
        SELECT json_build_object(
          'sessions_total', (SELECT COUNT(*) FROM voice_review_sessions),
          'sessions_by_status', COALESCE((
            SELECT json_agg(row_to_json(s)) FROM (
              SELECT COALESCE(state, 'unknown') as status, COUNT(*) as count FROM voice_review_sessions GROUP BY state ORDER BY count DESC
            ) s
          ), '[]'::json),
          'transcripts_total', (SELECT COUNT(*) FROM voice_review_transcripts),
          'assets_total', (SELECT COUNT(*) FROM voice_review_assets),
          'publications_total', (SELECT COUNT(*) FROM voice_review_publications),
          'invites_total', (SELECT COUNT(*) FROM voice_review_invites)
        );
        """
        raw = self.run_sql_json(sql)
        return raw if isinstance(raw, dict) else {}

    # ==================================================================
    # 10. MCP SERVER GOVERNANCE (avalia mcp ...) — $0
    # ==================================================================
    def mcp_doctor(self) -> Dict[str, Any]:
        """Audit Avalia Solar MCP Server health: credentials, approval queues and recent executions [R0]."""
        data = self.aeo_mcp_readiness()
        data["status"] = "WARN" if data.get("pending_approvals", 0) > 0 else "HEALTHY"
        return data

    def mcp_credentials(self, limit: int = 30) -> Dict[str, Any]:
        """List MCP agent credentials (excluding secret_digest) [R0]."""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT id, agent_identity_id, key_id, status, last_used_at, expires_at, revoked_at, created_at
          FROM mcp_agent_credentials
          ORDER BY created_at DESC
          LIMIT {int(limit)}
        ) t;
        """
        rows = self.run_sql_json(sql)
        items = rows if isinstance(rows, list) else []
        return {"count": len(items), "credentials": items}

    def mcp_approvals(self, status: Optional[str] = None, limit: int = 30) -> Dict[str, Any]:
        """List MCP approval requests queue by status and risk tier [R0]."""
        filt = f"WHERE status = {self._sql_lit(status)}" if status else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
          SELECT
            id, request_uuid, agent_id, tenant_id, tool_name, risk_tier, status,
            rejection_reason, requested_at, expires_at, executed_at
          FROM mcp_approval_requests
          {filt}
          ORDER BY requested_at DESC NULLS LAST, id DESC
          LIMIT {int(limit)}
        ) t;
        """
        rows = self.run_sql_json(sql)
        items = rows if isinstance(rows, list) else []
        return {"count": len(items), "approvals": items}

    def mcp_resolve_approval(
        self,
        approval_id: int,
        decision: str,
        reason: str = "",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        """Approve or reject a pending MCP approval request with Plan/Apply [R2]."""
        dec = (decision or "").lower().strip()
        if dec not in ("approve", "reject"):
            raise self._val_err("Decisão deve ser 'approve' ou 'reject'.")
        if not dry_run:
            self._validate_reason_req(reason)

        sql_check = f"""
        SELECT row_to_json(t) FROM (
          SELECT id, request_uuid, agent_id, tool_name, risk_tier, status
          FROM mcp_approval_requests WHERE id = {int(approval_id)}
        ) t;
        """
        curr = self.run_sql_json(sql_check)
        if not curr or not isinstance(curr, dict) or not curr.get("id"):
            raise self._err(f"Solicitação MCP ID {approval_id} não encontrada.")

        new_status = "approved" if dec == "approve" else "rejected"
        preview = {
            "approval_id": int(approval_id),
            "request_uuid": curr.get("request_uuid"),
            "tool_name": curr.get("tool_name"),
            "current_status": curr.get("status"),
            "new_status": new_status,
            "reason": reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        rej_sql = f", rejection_reason = {self._sql_lit(reason)}" if dec == "reject" else ""
        sql_up = f"""
        UPDATE mcp_approval_requests
        SET status = {self._sql_lit(new_status)}{rej_sql}, updated_at = NOW()
        WHERE id = {int(approval_id)}
        RETURNING json_build_object('id', id, 'status', status)::text;
        """
        preview["updated"] = self.run_sql_json(sql_up)
        return preview
