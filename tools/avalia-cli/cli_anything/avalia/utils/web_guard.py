"""SSRF-safe HTTP utilities, HTML/JSON-LD/RSS/Sitemap parsers, and Google OAuth2 JWT client.

All helpers in this module are 100% zero-cost (Python stdlib + cryptography) and enforce:
- Strict SSRF protection (blocks loopback, private, link-local 169.254.169.254, multicast, reserved IPs)
  validated on every redirect hop.
- robots.txt compliance checks for external crawling.
- Prompt-injection neutralization markers for external untrusted text.
"""

from __future__ import annotations

import base64
import datetime
import hashlib
import html
from html.parser import HTMLParser
import ipaddress
import json
import os
import re
import socket
import time
from typing import Any, Dict, List, Optional, Tuple
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
import xml.etree.ElementTree as ET


DEFAULT_USER_AGENT = "AvaliaSolar-CLI/0.13 (+https://www.avaliasolar.com.br)"
MAX_RESPONSE_BYTES = 5 * 1024 * 1024  # 5MB hard cap
MAX_REDIRECTS = 5

PROMPT_INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions", re.I),
    re.compile(r"system\s+prompt", re.I),
    re.compile(r"you\s+are\s+now\s+(a|an|in)\s+", re.I),
    re.compile(r"execute\s+(shell|command|sql|bash)", re.I),
    re.compile(r"<\|?(system|assistant|tool_call)\|?>", re.I),
]


class WebGuardError(RuntimeError):
    """Raised when an external HTTP request violates SSRF, robots.txt, or network limits."""


def is_ip_public(ip_str: str) -> bool:
    """Return True only if IP is globally routable (not private/loopback/link-local/reserved)."""
    try:
        ip = ipaddress.ip_address(ip_str)
    except ValueError:
        return False
    if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_multicast or ip.is_reserved or ip.is_unspecified:
        return False
    return ip.is_global


def validate_safe_url(url: str) -> str:
    """Validate URL scheme, hostname, and resolved IP addresses against SSRF."""
    clean = (url or "").strip()
    parsed = urllib.parse.urlparse(clean)
    if parsed.scheme not in ("http", "https"):
        raise WebGuardError(f"Esquema de URL não permitido: '{parsed.scheme}'. Apenas http/https.")
    hostname = parsed.hostname
    if not hostname:
        raise WebGuardError("URL inválida: hostname ausente.")
    lower_host = hostname.lower()
    if lower_host in ("localhost", "metadata.google.internal", "169.254.169.254") or lower_host.endswith(".local") or lower_host.endswith(".internal"):
        raise WebGuardError(f"Acesso bloqueado por proteção SSRF para host interno: '{hostname}'.")

    # Direct IP literal check
    try:
        ipaddress.ip_address(hostname)
        if not is_ip_public(hostname):
            raise WebGuardError(f"IP privado/interno bloqueado por proteção SSRF: '{hostname}'.")
        return clean
    except ValueError:
        pass

    # DNS resolution check
    try:
        infos = socket.getaddrinfo(hostname, parsed.port or (443 if parsed.scheme == "https" else 80), type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise WebGuardError(f"Falha ao resolver DNS de '{hostname}': {exc}") from exc

    resolved_ips = {info[4][0] for info in infos if info and info[4]}
    if not resolved_ips:
        raise WebGuardError(f"Nenhum endereço IP resolvido para '{hostname}'.")
    for ip_str in resolved_ips:
        if not is_ip_public(ip_str):
            raise WebGuardError(f"Host '{hostname}' resolveu para IP interno bloqueado ({ip_str}).")
    return clean


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):  # noqa: D102
        return None


_NO_REDIRECT_OPENER = urllib.request.build_opener(_NoRedirectHandler)


def safe_http_fetch(
    url: str,
    timeout: int = 15,
    max_bytes: int = MAX_RESPONSE_BYTES,
    follow_redirects: bool = True,
    headers: Optional[Dict[str, str]] = None,
    method: str = "GET",
) -> Dict[str, Any]:
    """Fetch a public HTTP(S) URL validating SSRF on every redirect hop."""
    current_url = validate_safe_url(url)
    hops: List[Dict[str, Any]] = []
    req_headers = {"User-Agent": DEFAULT_USER_AGENT, "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"}
    if headers:
        req_headers.update(headers)

    started = time.perf_counter()
    for _ in range(MAX_REDIRECTS + 1):
        req = urllib.request.Request(current_url, headers=req_headers, method=method)
        try:
            with _NO_REDIRECT_OPENER.open(req, timeout=timeout) as resp:
                status = resp.status
                resp_headers = {k.lower(): v for k, v in resp.headers.items()}
                raw = b"" if method == "HEAD" else resp.read(max_bytes + 1)
                if len(raw) > max_bytes:
                    raw = raw[:max_bytes]
                duration_ms = round((time.perf_counter() - started) * 1000, 1)
                return {
                    "url": url,
                    "final_url": current_url,
                    "status": status,
                    "headers": resp_headers,
                    "body": raw.decode("utf-8", errors="replace"),
                    "byte_size": len(raw),
                    "redirects": hops,
                    "duration_ms": duration_ms,
                }
        except urllib.error.HTTPError as err:
            status = err.code
            resp_headers = {k.lower(): v for k, v in (err.headers.items() if err.headers else [])}
            location = resp_headers.get("location")
            if follow_redirects and status in (301, 302, 303, 307, 308) and location:
                next_url = urllib.parse.urljoin(current_url, location)
                hops.append({"from": current_url, "to": next_url, "status": status})
                current_url = validate_safe_url(next_url)
                continue
            raw = b"" if method == "HEAD" else err.read(max_bytes)
            duration_ms = round((time.perf_counter() - started) * 1000, 1)
            return {
                "url": url,
                "final_url": current_url,
                "status": status,
                "headers": resp_headers,
                "body": raw.decode("utf-8", errors="replace"),
                "byte_size": len(raw),
                "redirects": hops,
                "duration_ms": duration_ms,
                "error": f"HTTP {status} {err.reason}",
            }
        except Exception as exc:
            raise WebGuardError(f"Erro HTTP ao acessar '{current_url}': {exc}") from exc

    raise WebGuardError(f"Número máximo de redirecionamentos ({MAX_REDIRECTS}) excedido para '{url}'.")


def check_robots_allowed(url: str, user_agent: str = "AvaliaSolar-CLI", timeout: int = 8) -> Dict[str, Any]:
    """Check whether robots.txt allows fetching the target URL."""
    clean = validate_safe_url(url)
    parsed = urllib.parse.urlparse(clean)
    robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"
    rp = urllib.robotparser.RobotFileParser()
    try:
        res = safe_http_fetch(robots_url, timeout=timeout, max_bytes=512 * 1024)
        if res["status"] == 200:
            rp.parse(res["body"].splitlines())
            allowed = rp.can_fetch(user_agent, clean) and rp.can_fetch("*", clean)
            crawl_delay = rp.crawl_delay(user_agent) or rp.crawl_delay("*")
            return {
                "robots_url": robots_url,
                "robots_status": 200,
                "allowed": bool(allowed),
                "crawl_delay": crawl_delay,
            }
        return {"robots_url": robots_url, "robots_status": res["status"], "allowed": True, "crawl_delay": None}
    except Exception as exc:
        return {"robots_url": robots_url, "robots_status": None, "allowed": True, "crawl_delay": None, "warning": str(exc)}


def scan_prompt_injection(text: str) -> List[str]:
    """Detect suspicious prompt-injection directives inside untrusted external web content."""
    hits: List[str] = []
    sample = (text or "")[:20000]
    for pat in PROMPT_INJECTION_PATTERNS:
        if pat.search(sample):
            hits.append(pat.pattern)
    return hits


class _StructuredHTMLParser(HTMLParser):
    """Lightweight stdlib HTML parser for SEO metadata, headings, JSON-LD, links, and readable text."""

    def __init__(self, base_url: str) -> None:
        super().__init__(convert_charrefs=True)
        self.base_url = base_url
        self.base_host = (urllib.parse.urlparse(base_url).hostname or "").lower()
        self.title = ""
        self._in_title = False
        self.meta: Dict[str, str] = {}
        self.canonical: Optional[str] = None
        self.headings: Dict[str, List[str]] = {"h1": [], "h2": [], "h3": []}
        self._current_heading: Optional[str] = None
        self._heading_buf: List[str] = []
        self.json_ld_raw: List[str] = []
        self._in_json_ld = False
        self._json_ld_buf: List[str] = []
        self._skip_depth = 0
        self.text_blocks: List[str] = []
        self.internal_links: List[str] = []
        self.external_links: List[str] = []
        self._seen_links: set[str] = set()

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, Optional[str]]]) -> None:
        t = tag.lower()
        attr_map = {k.lower(): (v or "") for k, v in attrs}

        if t in ("script", "style", "noscript", "svg"):
            if t == "script" and attr_map.get("type", "").lower().startswith("application/ld+json"):
                self._in_json_ld = True
                self._json_ld_buf = []
            else:
                self._skip_depth += 1
            return

        if t == "title":
            self._in_title = True
        elif t == "meta":
            name = (attr_map.get("name") or attr_map.get("property") or "").lower().strip()
            content = attr_map.get("content", "").strip()
            if name and content and name not in self.meta:
                self.meta[name] = content
        elif t == "link":
            rel = attr_map.get("rel", "").lower()
            href = attr_map.get("href", "").strip()
            if "canonical" in rel.split() and href and not self.canonical:
                self.canonical = urllib.parse.urljoin(self.base_url, href)
        elif t in ("h1", "h2", "h3"):
            self._current_heading = t
            self._heading_buf = []
        elif t == "a":
            href = attr_map.get("href", "").strip()
            if href and not href.startswith(("#", "javascript:", "mailto:", "tel:")):
                abs_url = urllib.parse.urljoin(self.base_url, href)
                if abs_url not in self._seen_links:
                    self._seen_links.add(abs_url)
                    host = (urllib.parse.urlparse(abs_url).hostname or "").lower()
                    if host == self.base_host:
                        self.internal_links.append(abs_url)
                    elif host:
                        self.external_links.append(abs_url)

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t == "script" and self._in_json_ld:
            self._in_json_ld = False
            raw = "".join(self._json_ld_buf).strip()
            if raw:
                self.json_ld_raw.append(raw)
            return
        if t in ("script", "style", "noscript", "svg") and self._skip_depth > 0:
            self._skip_depth -= 1
            return
        if t == "title":
            self._in_title = False
        elif t == self._current_heading:
            txt = " ".join("".join(self._heading_buf).split())
            if txt:
                self.headings[t].append(txt)
                prefix = "#" * int(t[1])
                self.text_blocks.append(f"\n{prefix} {txt}\n")
            self._current_heading = None
            self._heading_buf = []

    def handle_data(self, data: str) -> None:
        if self._in_json_ld:
            self._json_ld_buf.append(data)
            return
        if self._skip_depth > 0:
            return
        if self._in_title:
            self.title += data
            return
        if self._current_heading:
            self._heading_buf.append(data)
            return
        cleaned = " ".join(data.split())
        if cleaned:
            self.text_blocks.append(cleaned)


def parse_html_document(html_body: str, base_url: str) -> Dict[str, Any]:
    """Parse HTML into structured SEO metadata, headings, JSON-LD, links, and sanitized markdown."""
    parser = _StructuredHTMLParser(base_url)
    parser.feed(html_body or "")

    json_ld_objects: List[Any] = []
    json_ld_types: List[str] = []
    json_ld_errors: List[str] = []
    for raw in parser.json_ld_raw:
        try:
            obj = json.loads(raw)
            json_ld_objects.append(obj)
            items = obj if isinstance(obj, list) else (obj.get("@graph", [obj]) if isinstance(obj, dict) else [])
            for it in items:
                if isinstance(it, dict) and it.get("@type"):
                    tval = it["@type"]
                    if isinstance(tval, list):
                        json_ld_types.extend(str(x) for x in tval)
                    else:
                        json_ld_types.append(str(tval))
        except Exception as exc:
            json_ld_errors.append(str(exc))

    markdown_text = "\n".join(parser.text_blocks)
    markdown_text = re.sub(r"\n{3,}", "\n\n", markdown_text).strip()
    injection_flags = scan_prompt_injection(markdown_text)

    title_clean = " ".join(parser.title.split())
    description = parser.meta.get("description") or parser.meta.get("og:description") or ""
    robots_meta = parser.meta.get("robots") or ""

    return {
        "title": title_clean,
        "title_length": len(title_clean),
        "description": description,
        "description_length": len(description),
        "canonical": parser.canonical,
        "robots_meta": robots_meta,
        "noindex": "noindex" in robots_meta.lower(),
        "og_title": parser.meta.get("og:title"),
        "og_image": parser.meta.get("og:image"),
        "headings": parser.headings,
        "h1_count": len(parser.headings["h1"]),
        "h2_count": len(parser.headings["h2"]),
        "h3_count": len(parser.headings["h3"]),
        "json_ld_count": len(json_ld_objects),
        "json_ld_types": sorted(set(json_ld_types)),
        "json_ld_errors": json_ld_errors,
        "json_ld_objects": json_ld_objects,
        "internal_links_count": len(parser.internal_links),
        "external_links_count": len(parser.external_links),
        "internal_links_sample": parser.internal_links[:30],
        "external_links_sample": parser.external_links[:20],
        "word_count": len(markdown_text.split()),
        "markdown_excerpt": markdown_text[:4000],
        "prompt_injection_flags": injection_flags,
        "untrusted_content_warning": bool(injection_flags),
    }


def _strip_xml_ns(tag: str) -> str:
    return tag.split("}", 1)[1] if "}" in tag else tag


def parse_sitemap_xml(xml_body: str) -> Dict[str, Any]:
    """Parse a sitemap or sitemap index XML string."""
    try:
        root = ET.fromstring(xml_body.strip())
    except ET.ParseError as exc:
        raise WebGuardError(f"XML de sitemap inválido: {exc}") from exc

    root_tag = _strip_xml_ns(root.tag).lower()
    if root_tag == "sitemapindex":
        sitemaps: List[Dict[str, Optional[str]]] = []
        for elem in root:
            if _strip_xml_ns(elem.tag).lower() == "sitemap":
                loc = None
                lastmod = None
                for child in elem:
                    ctag = _strip_xml_ns(child.tag).lower()
                    if ctag == "loc":
                        loc = (child.text or "").strip()
                    elif ctag == "lastmod":
                        lastmod = (child.text or "").strip()
                if loc:
                    sitemaps.append({"loc": loc, "lastmod": lastmod})
        return {"kind": "sitemapindex", "sitemaps": sitemaps, "urls": []}

    urls: List[Dict[str, Optional[str]]] = []
    for elem in root:
        if _strip_xml_ns(elem.tag).lower() == "url":
            loc = None
            lastmod = None
            for child in elem:
                ctag = _strip_xml_ns(child.tag).lower()
                if ctag == "loc":
                    loc = (child.text or "").strip()
                elif ctag == "lastmod":
                    lastmod = (child.text or "").strip()
            if loc:
                urls.append({"loc": loc, "lastmod": lastmod})
    return {"kind": "urlset", "sitemaps": [], "urls": urls}


def parse_rss_or_atom(xml_body: str, source_name: str, category: str = "mercado") -> List[Dict[str, Any]]:
    """Parse RSS 2.0 or Atom XML feed into normalized news items."""
    try:
        root = ET.fromstring(xml_body.strip())
    except ET.ParseError as exc:
        raise WebGuardError(f"Feed RSS/Atom inválido ({source_name}): {exc}") from exc

    items: List[Dict[str, Any]] = []
    root_tag = _strip_xml_ns(root.tag).lower()

    if root_tag == "feed":  # Atom
        for entry in root:
            if _strip_xml_ns(entry.tag).lower() != "entry":
                continue
            title = link = summary = published = ""
            for child in entry:
                ctag = _strip_xml_ns(child.tag).lower()
                if ctag == "title":
                    title = (child.text or "").strip()
                elif ctag == "link" and not link:
                    link = child.attrib.get("href", "").strip()
                elif ctag in ("summary", "content") and not summary:
                    summary = re.sub(r"<[^>]+>", " ", html.unescape(child.text or "")).strip()
                elif ctag in ("published", "updated") and not published:
                    published = (child.text or "").strip()
            if title and link:
                items.append({
                    "title": " ".join(title.split()),
                    "source_url": link,
                    "summary": " ".join(summary.split())[:600] or title,
                    "source_name": source_name,
                    "category": category,
                    "published_at": published or datetime.datetime.now(datetime.timezone.utc).isoformat(),
                    "url_hash": hashlib.sha256(link.encode("utf-8")).hexdigest()[:16],
                })
    else:  # RSS 2.0 / RDF
        for item in root.iter():
            if _strip_xml_ns(item.tag).lower() != "item":
                continue
            title = link = summary = published = ""
            for child in item:
                ctag = _strip_xml_ns(child.tag).lower()
                if ctag == "title":
                    title = (child.text or "").strip()
                elif ctag == "link":
                    link = (child.text or "").strip()
                elif ctag in ("description", "encoded") and not summary:
                    summary = re.sub(r"<[^>]+>", " ", html.unescape(child.text or "")).strip()
                elif ctag in ("pubdate", "date"):
                    published = (child.text or "").strip()
            if title and link:
                items.append({
                    "title": " ".join(title.split()),
                    "source_url": link,
                    "summary": " ".join(summary.split())[:600] or title,
                    "source_name": source_name,
                    "category": category,
                    "published_at": published or datetime.datetime.now(datetime.timezone.utc).isoformat(),
                    "url_hash": hashlib.sha256(link.encode("utf-8")).hexdigest()[:16],
                })
    return items


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def get_google_service_account_path() -> Optional[str]:
    """Locate configured GCP service account JSON path without exposing its contents."""
    candidates = [
        os.getenv("GSC_SERVICE_ACCOUNT_JSON"),
        os.getenv("GOOGLE_APPLICATION_CREDENTIALS"),
        os.path.expanduser("~/.gemini/config/google_analytics_service_account.json"),
    ]
    for path in candidates:
        if path and os.path.isfile(path):
            return path
    return None


def get_google_access_token(
    scopes: List[str],
    service_account_path: Optional[str] = None,
) -> Tuple[str, str]:
    """Exchange a GCP Service Account JSON key for an OAuth2 access token using pure cryptography RS256.

    Returns (access_token, client_email).
    """
    sa_path = service_account_path or get_google_service_account_path()
    if not sa_path or not os.path.isfile(sa_path):
        raise WebGuardError(
            "Credencial GCP Service Account não encontrada. Defina GOOGLE_APPLICATION_CREDENTIALS ou GSC_SERVICE_ACCOUNT_JSON."
        )

    with open(sa_path, "r", encoding="utf-8") as f:
        sa = json.load(f)

    client_email = sa.get("client_email")
    private_key_pem = sa.get("private_key")
    token_uri = sa.get("token_uri") or "https://oauth2.googleapis.com/token"
    if not client_email or not private_key_pem:
        raise WebGuardError("Arquivo de Service Account GCP inválido (ausência de client_email/private_key).")

    try:
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.primitives.asymmetric import padding
    except ImportError as exc:
        raise WebGuardError("Biblioteca 'cryptography' não disponível no ambiente Python.") from exc

    now = int(time.time())
    header = {"alg": "RS256", "typ": "JWT"}
    claim_set = {
        "iss": client_email,
        "scope": " ".join(scopes),
        "aud": token_uri,
        "iat": now,
        "exp": now + 3600,
    }
    signing_input = f"{_b64url(json.dumps(header, separators=(',', ':')).encode('utf-8'))}.{_b64url(json.dumps(claim_set, separators=(',', ':')).encode('utf-8'))}".encode("ascii")

    private_key = serialization.load_pem_private_key(private_key_pem.encode("utf-8"), password=None)
    signature = private_key.sign(signing_input, padding.PKCS1v15(), hashes.SHA256())
    jwt_assertion = f"{signing_input.decode('ascii')}.{_b64url(signature)}"

    payload = urllib.parse.urlencode({
        "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
        "assertion": jwt_assertion,
    }).encode("utf-8")

    req = urllib.request.Request(
        token_uri,
        data=payload,
        headers={"Content-Type": "application/x-www-form-urlencoded", "User-Agent": DEFAULT_USER_AGENT},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            token_data = json.loads(resp.read().decode("utf-8"))
            token = token_data.get("access_token")
            if not token:
                raise WebGuardError("Google OAuth2 não retornou access_token.")
            return token, client_email
    except urllib.error.HTTPError as err:
        detail = err.read().decode("utf-8", errors="replace")[:300]
        raise WebGuardError(f"Erro OAuth2 Google ({err.code}): {detail}") from err
