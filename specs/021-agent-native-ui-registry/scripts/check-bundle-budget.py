#!/usr/bin/env python3
"""Read-only audit of built HTML using the same policy as the canonical Node build."""
import gzip
import hashlib
import json
import pathlib
import sys

repo = pathlib.Path(__file__).resolve().parents[3]
policy = json.loads((repo / 'packages/mcp-ui/scripts/bundle-budgets.json').read_text())
root = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else repo / 'packages/mcp-ui/dist'
target = policy['warningKiB'] * 1024
failed = False
# Verify every registered surface and any additional built entry (default tier).
names = sorted(set(policy['surfaces']) | {p.name.removesuffix('.v1.html') for p in root.glob('*.v1.html')})
for name in names:
    p = root / (name + '.v1.html')
    if not p.is_file():
        print(f'MISSING {p}')
        failed = True
        continue
    limit = policy['surfaces'].get(name, policy['defaultKiB']) * 1024
    raw = p.read_bytes()
    size = len(gzip.compress(raw, compresslevel=9, mtime=0))
    ok = size <= limit
    failed |= not ok
    status = 'FAIL' if not ok else 'WARN' if size > target else 'PASS'
    print(f'{name} raw={len(raw)} gzip={size} limit={limit} margin={limit-size} sha256={hashlib.sha256(raw).hexdigest()} {status}')
# Node build remains canonical: zlib versions may differ slightly.
sys.exit(int(failed))
