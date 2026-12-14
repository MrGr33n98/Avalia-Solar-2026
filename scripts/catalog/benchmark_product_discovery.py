#!/usr/bin/env python3
"""Read-only staging/local catalog benchmark. Run against seeded isolated fixtures, not production."""
import argparse
import concurrent.futures
import json
import math
import time
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen


def request(url):
    start = time.perf_counter()
    try:
        with urlopen(Request(url, headers={"Accept": "application/json"}), timeout=10) as result:
            body = result.read()
            payload = json.loads(body)
            if not isinstance(payload, dict) or not isinstance(payload.get("data"), list):
                raise ValueError("unexpected catalog response")
            return (time.perf_counter() - start) * 1000, len(body), None
    except Exception as exc:
        return (time.perf_counter() - start) * 1000, 0, type(exc).__name__


def percentile(values, p):
    ordered = sorted(values)
    return ordered[max(0, math.ceil(len(ordered) * p) - 1)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", required=True, help="Local or staging API root, including /api/v1")
    parser.add_argument("--samples", type=int, default=100)
    parser.add_argument("--concurrency", type=int, default=5)
    parser.add_argument("--dataset", required=True, help="Fixture identifier and actual cardinality")
    parser.add_argument("--sha", required=True, help="Exact deployed commit")
    parser.add_argument("--category-id", type=int)
    args = parser.parse_args()
    host = urlparse(args.base_url)
    if host.scheme not in {"http", "https"} or not host.hostname or host.username or host.password or host.query or host.fragment:
        parser.error("invalid API root")
    if host.hostname not in {"localhost", "127.0.0.1", "::1"} and "staging" not in host.hostname.lower().split(".")[0].split("-"):
        parser.error("only localhost or an explicitly named staging hostname is supported")
    if not 10 <= args.samples <= 1000 or not 1 <= args.concurrency <= 20:
        parser.error("samples must be 10..1000; concurrency 1..20")
    context = {"category_id": args.category_id} if args.category_id else {}
    endpoints = {
        "products": ("products", {**context, "page": 1, "per_page": 12, "include_specs": "true"}, 500),
        "brand_facets": ("products/filters/brands", {**context, "page": 1, "per_page": 30}, 300),
    }
    report = {"dataset": args.dataset, "sha": args.sha, "samples_per_endpoint": args.samples,
              "concurrency": args.concurrency, "results": {}, "note": "HTTP wall time; does not measure SQL, RUM or cold-cache guarantees"}
    failed = False
    for name, (path, params, target) in endpoints.items():
        url = args.base_url.rstrip("/") + "/" + path + "?" + urlencode(params)
        with concurrent.futures.ThreadPoolExecutor(max_workers=args.concurrency) as pool:
            rows = list(pool.map(request, [url] * args.samples))
        good = [row for row in rows if row[2] is None]
        p95 = percentile([row[0] for row in good], .95) if good else None
        passed = len(good) == len(rows) and p95 is not None and p95 <= target
        report["results"][name] = {"p95_ms": round(p95, 2) if p95 is not None else None,
                                    "errors": len(rows) - len(good),
                                    "median_bytes": percentile([row[1] for row in good], .5) if good else None,
                                    "target_ms": target, "passed": passed}
        failed = failed or not passed
    print(json.dumps(report, indent=2))
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
