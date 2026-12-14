# Contracts, QA and release evidence
## Proposed API (not existing)
GET /api/v1/products/filters/brands?q=solar&category_id=78&brand_id=12,35&page=1&per_page=30
Reuse same validated filter parser and public product scope as index. Route name illustrative; inspect Rails routing before implementation. Legacy /products/filters keeps global facets and existing technical response. Existing PR #427 uses comma-separated brand_id; keep single ID compatibility; normalize dedupe, positive decimal IDs, max 50, reject malformed with explicit documented error or fail-closed empty per legacy contract; never broaden results. For the new endpoint validate query length <=160, page/per_page, all supported filters, unsupported combinations. SQL parameter binding. For technical context preserve all other selected expressions. Context total: distinct active eligible products with all filters; facet product_count: distinct matching products with own brand group excluded. Search affects options only, not product result total. Never substitute supplier logo.
Example (illustrative):
```json
{"data":[{"id":12,"name":"Restar Solar","slug":"restar-solar","logo_url":null,"initials":"RS","product_count":176}],"selected":[{"id":35,"name":"Selected brand","logo_url":null,"initials":"SB","product_count":0}],"meta":{"page":1,"per_page":30,"has_next_page":true,"total_brands":100,"context_total":176}}
```
Unknown IDs: do not invent names; allow removal of URL selection; no unauthorized brand metadata. Stable pagination; keep selection independent of loaded options, abort old requests. Counts need not equal sum if catalog includes unknown brand.
## TDD matrix
API: single/multi/duplicate IDs; malformed or over limit; cross-category AND; supplier and price AND; technical specs AND; selected brand zero; zero matches; unknown IDs; draft/archive exclusion; distinct counts with multi supplier/category joins; search accent/alias; stable pagination; bounds; no N+1; legacy endpoint unchanged.
Frontend: open, search, select across pages, cancel via Escape/backdrop, clear/apply, remove individual chip, reload and back/forward, late response ignored, network error + retry, empty, loading, image failure; screen reader checkbox and status; long names; sorting/pagination preserved; comparator/favorites retained; no fabricated values; ads disclosure preserved.
Responsive: 320/360/375/390/430/640/768/1024/1440/1920 CSS px; orientation/zoom/keyboard; safe area; FAB/dock/sheet collision; last product accessible; screenshot grid/list and all selector states. Desktop Chromium/Firefox/WebKit; real iOS Safari installed PWA and Android Chrome. Include locale PT-BR/EN/ES/PT-PT/ZH. Verify no unexpected global shell regressions on company/search/detail.
Analytics: one event/action, no sensitive query, no event for canceled apply, existing comparison/favorites events unchanged. Consent respected.
Performance: document hardware/browser/network, dataset seed/cardinality, concurrent users/RPS, warm/cold caches, repeated runs, percentiles, query counts, payload, baseline/candidate SHA, threshold results. RUM p75 is not a lab score.
## Release evidence
1. CI check links, exact head SHA and status, required reviews; no missing checks.
2. API schema and request evidence; UI screenshots and accessibility report; performance report.
3. Staging deployed SHA, flag values, migration status (if applicable), smoke test results.
4. Confirm public production baseline and rollback target; backend compatible rollout, smoke single/multi and legacy; frontend rollout with flag initially off; activate only after gates, confirm cache/CDN and PWA version.
5. Production smoke: category, brand select/clear, sort, product detail, favorite, compare, locale, images, no console errors, health/errors/latency; no customer-data mutation beyond authorized testing.
6. Rollback triggers: wrong visibility/counts, navigation broken, p95 regression >20% baseline or breached SLO sustained, elevated errors/5xx, accessibility blocker. Disable new UI, restore previous frontend, revert backend only after old UI confirmed. Record incident and restore checks.
7. GO requires all P0 evidence; release owner records decision, exact SHA and timestamp. A green CI is not production confirmation.