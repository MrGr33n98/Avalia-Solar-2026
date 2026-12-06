# Spec 033 — MCP UI SDK Production Certification

## Scope
Certify 16 registered surfaces, 42 canonical SDK blueprints and 159 catalog occurrences. A React export or fixture render is not evidence of live data integration. Enforce the per-surface gzip policy in `packages/mcp-ui/scripts/bundle-budgets.json` (120 KiB optimization warning, 150–256 KiB hard limits, default 180 KiB), public/private separation and no paid generation or private release by default.

## Gates and current evidence
| Gate | Status at baseline | Required evidence |
|---|---|---|
| G01 build / typecheck / Vitest / RSpec | FAIL on PR 314 baseline | latest commit CI + 16 bundle manifest, no budget bypass |
| G02 public resources / tools parity | PATCH PROVIDED, NOT RUN | both protocols, disabled flags, private resource deny |
| G03 staging smoke | PATCH PROVIDED, NOT RUN | five resources/read, exact CSP, gzip, denied private URIs |
| G04 mobile UI | PATCH in PR 314, NOT RUN | 320/375/390, light/dark, two companies, logos and fallback |
| G05 public canary | NOT RUN | six additional surfaces with real data and explicit flags |
| G06 private canary | BLOCKED | private protocol currently exposes only get_my_company_overview; implement tenant-scoped dispatch, resources, membership and entitlements |
| G07 catalog coverage | PARTIAL | 42 fixture components; map 159 occurrences to contracts and evidence, no synthetic production metrics |
| G08 localization | NOT RUN | pt-BR/en/es/pt-PT/zh-CN labels, data translation, RTL only if supported |
| G09 operational | NOT RUN | isolated staging, p95/error rate, rollback and external serving SHA |
| G10 real clients | BLOCKED | ChatGPT iOS/Android/Web/Desktop + supported external hosts; authorized test sessions |

## Release order
1. PR 314 green and deploy only after review; verify real WEG/GoodWe image HTTP status and effective CSP.
2. Merge public resource boundary and run baseline smoke in isolated staging with token and two approved company IDs.
3. For each additional public surface, validate real contract/data, flag combinations, security, all UI states, and client discovery. Separate PR/slice.
4. For private surfaces implement dedicated OAuth resource / membership-derived company context / entitlement gates, deny cross-tenant reads and writes, telemetry without PII, and resource metadata isolation. Keep production flags OFF until sign-off.
5. Produce evidence by SHA for each canonical component and each alias; certify actual hosts and progressive rollback.

## Definition of done
PASS only with captured evidence, FAIL/BLOCKED/NOT_RUN otherwise. No automatic activation or deployment, no changes to pricing. The production smoke requires operator-approved access and does not expose tokens or response contents.
