---
name: cli-anything-avalia
description: Agent-Native CLI for Avalia Solar 2026 Founder & Backoffice Operations (66 commands across 19 groups: founder, system, billing, company, reputation, revenue, leads, curation, category, storefront, seo, market, catalog, ads, badge, financing, ai, content, crm, ops).
---

# cli-anything-avalia (v0.5.0)

Agent-Native Command Line Interface for the **Avalia Solar 2026** platform, built with the [HKUDS/CLI-Anything](https://github.com/HKUDS/CLI-Anything) 7-Phase methodology. It provides zero-boot, deterministic access to all 11 backoffice domains (`R0..R3` risk tiers, 66 commands across 19 command groups) with structured `--json` output and Plan/Apply (`--dry-run`) governance.

## Installation

```bash
pip install -e tools/avalia-cli
```

Both `avalia` and `cli-anything-avalia` are installed into `PATH`.

## Global Flags

- `--env [local|prod]`: Select target environment (`local` Docker `ab0-postgres` or `prod` via SSH). Default: `local`.
- `--json`: Emit deterministic JSON envelope (`{ "ok", "command", "env", "risk_tier", "dry_run", "data", "meta" }`).
