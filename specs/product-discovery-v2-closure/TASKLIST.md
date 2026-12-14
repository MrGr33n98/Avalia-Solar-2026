# Closure tasklist
Status: all unchecked until evidence. Existing code in #427 is baseline, not a completed acceptance gate.

## W0 — CI / baseline (SPEC-01, P0)
- [ ] PDV2-W0-01 — Fetch required checks for exact #427 HEAD; obtain logs and diagnose failures
- [ ] PDV2-W0-02 — Resolve lint/typecheck/build/Rails/Jest/Playwright failures; rerun and record
- [ ] PDV2-W0-03 — Capture baseline screenshots and API fixtures with existing shell, categories and brand data
- [ ] PDV2-W0-04 — Inventory existing flags, routing, components and canonical analytics registry

## W1 — Contextual brand facets (SPEC-02, P0)
- [ ] PDV2-W1-01 — Define shared public scope and validated filter parser
- [ ] PDV2-W1-02 — Implement self-excluding brand facet query with distinct counts and selected zero-count options
- [ ] PDV2-W1-03 — Preserve legacy global facets and single-ID contract; document errors and max IDs
- [ ] PDV2-W1-04 — Write Rails request specs for OR/AND, visibility, joins, selected zero and backward compatibility
- [ ] PDV2-W1-05 — Inspect query plans and avoid N+1

## W2 — Search and pagination (SPEC-03, P0)
- [ ] PDV2-W2-01 — Implement versioned facet endpoint with query normalization, bounds and stable sort
- [ ] PDV2-W2-02 — Support accent-insensitive name/slug/alias search with pagination
- [ ] PDV2-W2-03 — Connect client hook with debounce, cancellation, cache and error/retry
- [ ] PDV2-W2-04 — Persist selected IDs independently of loaded pages and hydrate deep links
- [ ] PDV2-W2-05 — Add loading, empty, fallback logo, apply/clear/cancel and remove chip tests

## W3 — Geometry and layout (SPEC-04, P0)
- [ ] PDV2-W3-01 — Reconcile existing SPEC 023 grid 320px requirement with approved breakpoint
- [ ] PDV2-W3-02 — Consolidate brand/sort/view controls and results toolbar; no duplicate sorting
- [ ] PDV2-W3-03 — Align compact card/logo/title/spec/media/actions and skeleton heights
- [ ] PDV2-W3-04 — Validate technical attributes, illustration disclaimer, commercial truth, favorites and comparison
- [ ] PDV2-W3-05 — Measure identical-fixture before/after height and density

## W4 — Shell and overlays (SPEC-05, P0)
- [ ] PDV2-W4-01 — Inventory bottom navigation and FAB consumers; measure safe area
- [ ] PDV2-W4-02 — Reserve dock space and place FAB without blocking cards
- [ ] PDV2-W4-03 — Integrate overlay ownership and keyboard/IME suspension; restore on close
- [ ] PDV2-W4-04 — Test popover collision, sheet scroll, focus and last-item access; regress company/search/detail

## W5 — Accessibility and i18n (SPEC-06, P0)
- [ ] PDV2-W5-01 — Audit WCAG contrast, names, roles, focus, keyboard and reflow
- [ ] PDV2-W5-02 — Run automated axe or existing equivalent plus manual screen reader checks
- [ ] PDV2-W5-03 — Translate new labels via canonical registry, locale number/plural formatting
- [ ] PDV2-W5-04 — Validate supported locales and 200% zoom; record issues and rerun

## W6 — Buyer Intent (SPEC-07, P1)
- [ ] PDV2-W6-01 — Map existing events and decide reusable event names/schema
- [ ] PDV2-W6-02 — Implement brand selector and datasheet instrumentation with consent and no PII
- [ ] PDV2-W6-03 — Test deduplication, cancel semantics and dashboard/event visibility
- [ ] PDV2-W6-04 — Document retention, analytics owner and no ranking/reputation impact

## W7 — Performance (SPEC-08, P0)
- [ ] PDV2-W7-01 — Seed isolated 7,732 and 50k-product/5k-brand fixture profiles
- [ ] PDV2-W7-02 — Measure API p95, SQL query count, payload and cache hit/miss; EXPLAIN
- [ ] PDV2-W7-03 — Measure cached opening latency and lab web vitals; compare baseline
- [ ] PDV2-W7-04 — Validate RUM p75 when sample adequate; document gaps and regression gates

## W8 — QA and visual homologation (SPEC-09, P0)
- [ ] PDV2-W8-01 — Run full desktop and mobile viewport/browser matrix
- [ ] PDV2-W8-02 — Test real iOS Safari/PWA and Android Chromium including keyboard/orientation
- [ ] PDV2-W8-03 — Capture before/after screenshots and evidence per state/locale
- [ ] PDV2-W8-04 — Fix regressions, rerun tests, record exact candidate SHA

## W9 — Release and rollback (SPEC-10, P0)
- [ ] PDV2-W9-01 — Verify staging, deploy workflow, compatible frontend/backend and flags
- [ ] PDV2-W9-02 — Rehearse rollback in staging; capture CI and acceptance evidence
- [ ] PDV2-W9-03 — Deploy backend first and smoke legacy/new contract
- [ ] PDV2-W9-04 — Deploy frontend with controlled activation, then enable and verify production
- [ ] PDV2-W9-05 — Record deployed SHA, flag values, smoke metrics and GO/NO-GO

Total: 44 tasks. Dependencies: W0 → W1 → W2; W3/W4/W5 after W0, integrate after W2; W6 after contract stabilization; W7/W8 after integrated candidate; W9 only after all P0 gates. Evidence: task ID, SHA, command/report link, actual outcome, reviewer, date. Full closure requires P1 completion; any deferred P1 requires explicit owner and decision.