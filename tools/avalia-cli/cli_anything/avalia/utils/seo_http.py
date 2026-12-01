"""Bounded read-only HTTP diagnostics for API and public metadata."""
from __future__ import annotations

import socket
import ssl
import time
import urllib.error
import urllib.request
from html.parser import HTMLParser
from urllib.parse import urlsplit


def origin(url: str) -> tuple:
    p = urlsplit(url)
    return p.scheme, p.hostname, p.port or (443 if p.scheme == "https" else 80)


class SameOriginRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if origin(req.full_url) != origin(newurl) or urlsplit(newurl).username is not None:
            raise urllib.error.HTTPError(req.full_url, code, "Cross-origin redirect blocked", headers, fp)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _request(base: str, path: str, timeout: float, read_html: bool = False, opener=None):
    parsed = urlsplit(path)
    if (not path.startswith("/") or path.startswith("//") or parsed.scheme or parsed.netloc
            or "\\" in path or any(ord(c) < 32 for c in path)):
        raise ValueError("Informe um caminho relativo absoluto, sem hostname.")
    url = base.rstrip("/") + path
    result = {"ok": False, "url": url, "final_url": None, "status_code": None}
    t0 = time.monotonic()
    html = None
    try:
        opener = opener or urllib.request.build_opener(SameOriginRedirect())
        req = urllib.request.Request(url, headers={
            "User-Agent": "AvaliaSolar-SEO-Diagnostic/2",
            "Accept": "text/html" if read_html else "application/json",
        }, method="GET")
        with opener.open(req, timeout=timeout) as response:
            result.update(status_code=response.status, final_url=response.geturl(),
                          ok=200 <= response.status < 300)
            result["redirected"] = result["final_url"] != url
            if read_html:
                content_type = response.headers.get_content_type()
                if content_type not in ("text/html", "application/xhtml+xml"):
                    result.update(ok=False, error="unexpected_content_type")
                else:
                    payload = response.read(2_000_001)
                    if len(payload) > 2_000_000:
                        result.update(ok=False, error="html_limit_exceeded")
                    else:
                        html = payload.decode(response.headers.get_content_charset() or "utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        result.update(ok=False, status_code=exc.code, final_url=exc.geturl(), error="http_error")
        exc.close()
    except (urllib.error.URLError, OSError) as exc:
        cause = getattr(exc, "reason", exc)
        error = ("dns_error" if isinstance(cause, socket.gaierror)
                 else "tls_error" if isinstance(cause, ssl.SSLError)
                 else "timeout" if isinstance(cause, (TimeoutError, socket.timeout))
                 else "network_error")
        result.update(ok=False, error=error)
    result["latency_ms"] = round((time.monotonic() - t0) * 1000, 1)
    return result, html


def probe_http(base: str, path: str, timeout: float = 6.0, opener=None) -> dict:
    result, _ = _request(base, path, timeout, opener=opener)
    return result


class MetadataParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.titles = []
        self._title = None
        self.meta = {}
        self.canonicals = []
        self.json_ld_count = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "title":
            self._title = []
        elif tag == "meta":
            key = (a.get("name") or a.get("property") or "").lower()
            if key in ("description", "robots", "og:title", "og:description", "og:url", "twitter:title", "twitter:description"):
                self.meta.setdefault(key, []).append(a.get("content") or "")
        elif tag == "link" and "canonical" in (a.get("rel") or "").lower().split():
            self.canonicals.append(a.get("href") or "")
        elif tag == "script" and a.get("type") == "application/ld+json":
            self.json_ld_count += 1

    def handle_data(self, data):
        if self._title is not None:
            self._title.append(data)

    def handle_endtag(self, tag):
        if tag == "title" and self._title is not None:
            self.titles.append("".join(self._title).strip())
            self._title = None


def parse_metadata(html: str) -> dict:
    p = MetadataParser()
    p.feed(html)
    p.close()
    descriptions = p.meta.get("description", [])
    robots = p.meta.get("robots", [])
    return {
        "titles": p.titles, "meta": p.meta, "canonicals": p.canonicals,
        "json_ld_count": p.json_ld_count,
        "checks": {
            "one_nonempty_title": len(p.titles) == 1 and bool(p.titles[0]),
            "one_nonempty_description": len(descriptions) == 1 and bool(descriptions[0].strip()),
            "one_nonempty_canonical": len(p.canonicals) == 1 and bool(p.canonicals[0].strip()),
            "noindex_in_meta": any("noindex" in v.lower() or "none" in v.lower().split(",") for v in robots),
        },
    }


def inspect_metadata(base: str, path: str, opener=None) -> dict:
    if not path.startswith(("/companies/", "/categories/", "/products/")):
        raise ValueError("Use uma rota pública de empresa, categoria ou produto.")
    result, html = _request(base, path, 12.0, read_html=True, opener=opener)
    result["metadata"] = parse_metadata(html) if html is not None else None
    result["scope"] = "raw_html_only; not an indexation or JavaScript rendering certification"
    return result
