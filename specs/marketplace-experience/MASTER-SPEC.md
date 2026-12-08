# Marketplace Experience A+++ — Master specification and release ledger
Baseline main 1516095f0907732bbf2bdf4fd6034edf32be9723. This consolidates the two user-approved marketplace audits and the existing Product Intelligence specifications. A+++ denotes UX quality, not equipment certification. No real production measurement or import authorization is implied.

## Product purpose
Enable visitor or professional to discover, recognize, shortlist, understand, validate and contact a real supplier. Do not treat click, selection, favorite, PDF open or quote as purchase. One shared responsive experience; preserve company/product domains, Ads disclosure, commercial entitlements, approved media and evidence.

## Design contract
Use existing institutional sans and theme tokens. Scoped MARKETPLACE_UI provides CSS-pixel type/geometry for marketplace surfaces; global root type varies by viewport and must not be changed in this release. Target scale (font/line height in px): page 22/28 mobile, 28/36 desktop; PDP 20/26 and 24/32; modal 18/24 and 20/28; section 16/22 and 18/24; card 14/18; body 14/20; compact 13/18; metadata 12/16; caption 11/16; price 17/24 and 18/24. Weights 400/500/600; numeric tabular. No 800/900 common headings. Spacing 2,4,8,12,16,20,24,32,40,48,64 CSS px; page margin 12–16 mobile, 24–32 desktop; gaps 8–12 mobile, 12–16 desktop. Control touch 44×44; visual checkbox 18; thumb 36–48; logo 24–28; radius 12–16; subtle borders; glass reserved for nav and dock, solid fallback, contrast and reduced motion. Inputs 16px mobile. Cards target 260–300px, not fixed height; 2 columns at 360–767, 1–2 at 320, 3 at tablet, 4–5 desktop based on container. Modal 100dvh mobile / 90dvh max 1280 desktop. Ads 80–104 mobile / 100–140 desktop target, no empty shell, above title. Gallery mobile 180–220px. Sticky footer 56–60px + safe area. All dimensions are proposed targets; real browser evidence required.

## Journey and keypoints
| Step | User job / recovery | Aha hypothesis | Signal |
|---|---|---|---|
| Search/category | Filter, result count, clear, restore URL; empty suggests refinement | A1 find relevant item | L1 search/filter |
| Card | Recognize image, canonical brand, price mode, compare or favorite | A1 | L0 impression / L2 detail or selection |
| PDP | Compact media, SKU, specs, related products and supplier links; return to context | A1/A2 | L2 detail, related click |
| First selection | Immediate compact dock; minimize without losing item | A2 shortlist | L2 selection |
| Second through fourth | Compare or manage; preserve ordered IDs across navigation/reload | A3 understand differences | L2 selection / L3 comparison |
| Discovery | Same-category or text search, visible reason; add or explicit replacement | A2 alternatives | L2/L3 discovery/refinement |
| Technical comparison | Applicable groups, missing vs not-applicable, evidence-only differences, neutral prioritization | A3 | L3 priority and attribute |
| Evidence | Source, warranty milestones, on-demand PDF; failed viewer does not block | A4 confidence | L3 source/document open |
| Save/share | Account-scoped save, public IDs only for sharing; login only on save/favorite | A3/A4 | L3 save/share |
| Supplier | Authorized relations with identity and no invented stock/price | A5 know whom to contact | L4 discovery |
| Quote | Existing consent/entitlement flow; success only server accepted | A5 | L5 confirmed RFQ, not sale |
| Return | Minimize/close distinct from clear; restore selection; later account shortlist | A2/A3 | contextual return |

Aha moments are behavioral proxies, not proven subjective outcomes. North star: eligible unique product-discovery sessions with at least one meaningful comparison, evidence consultation, confirmed save, or supplier discovery; denominator eligible discovery sessions. Baseline by surface/device/market. Track errors, abandonment, unintended removals, performance and accessibility as guardrails. No fabricated improvement or double counting.

## Data and domain contract
Existing Product/Brand/CompanyProduct/SpecTemplate/ProductSpecification remain canonical. Product selection sessionStorage stores bounded public metadata only, not authentication or quote data. Never substitute manufacturer with seller. Comparison API keeps legacy comparisons/non_comparable and adds presentation_rows, comparison_mode, product_families. Family derived solely from assigned templates; unresolved remains unresolved, not inferred from titles/category. Descriptive rows include missing, not_applicable, source_reported, verified; evidence rules unchanged. Do not compare numeric values with incompatible conditions. Brand media from Brand; authorized supplier media from company relation. Related candidates same company and category; no equivalence/compatibility claims. Advanced similarity, confirmed family without assigned specs and explicit variant identity are separate next tasks.

## Event registry and governance
Use existing analytics track and pilot NEXT_PUBLIC_PRODUCT_COMPARISON_INTENT_V1, default off. Added candidates: product_comparison_added/removed/replaced, comparison_dock_expanded/minimized. Existing product_compared, product_specs_expanded, comparison_priority_selected, specification_source_opened, datasheet_opened, supplier_discovery_opened, comparison_shared remain. No new personal data, free query text or vendor-level attribution. UUID when available; end-to-end dedup, retention and BI registry acceptance still required. Minimize is contextual, never negative intent. Actual RFQ server authority unchanged; ads and organic separate. Dashboards and experiments require sufficient traffic and approved event contract.

## Wave ledger (implementation candidates, not done until gates)
| Wave / prior scope | Added in branch | Remaining before full acceptance |
|---|---|---|
| W0 / DS-01 | inspected baseline files, existing tokens, legacy contracts | production payloads, SKU/family coverage and geometry baseline |
| W1 dock / DS-05,09,10 | minimized/compact/expanded, visual session data, bottom nav recover, surface manager integration | measured viewport/safe area, auto feedback timeout/undo, complete company/product/chat/quote ownership and focus restoration |
| W2 cards / DS-02–08 | shared tokens, shorter compact media/title, brand identity, price-mode handling, removed unsupported installments | all card/search/category variants, responsive density and token reconciliation across app |
| W3 PDP / UX-04,05 | compact hero, brand, associated company distinct, suppliers anchor, related grid, project count correction | sticky internal navigation, filter/scroll restore, family-specific key specs, gallery swipe/zoom, cross-device session |
| W4 discovery | category and company alternatives, search, visible thumbnail, replace at capacity, authorized supplier logos and empty state | family/market similarity ranking, favorites tab, brand-specific rail, complementarity evidence and separate related-company graph |
| W5 modal | image, brand avatar, favorites, proportional columns, descriptive presentation rows, family modes, overview, distinct empty states, sticky commercial actions | shared horizontal matrix/header alignment, contextual priority per family, canonical group metadata/explanations, Ads aspect/placement, full evidence statuses, page-route replacement parity |
| W6 intent / DATA-01–05, UX-01–03 | event candidates and governance spec, five Aha hypotheses and metric dictionary | server registry/dedup, approved consent and retention, actual dashboards, baseline and controlled experiments |
| W7 quality | unit/request tests and comparison CI gate; opt-in browser release journey | full CI, browser screenshots, physical iOS/Android, a11y, 50k load, field Web Vitals, staging and production release SHA |

The earlier 50 tasks + 20 cross-cutting specifications are overlapping planning items, not 70 independently delivered features. This ledger intentionally does not mark all 70 complete. No new migrations or dataset writes. No changes to production flags. No actual analytics data collected here.

## Quality gate
Require CI TypeScript/Jest/RSpec, plus real product pairs on 320/390/1440 viewport and physical installed PWA; confirm category icons, cards, selection minimize/recover, image fallback, favorites ownership, same and mixed families, unknown specs, replacement, no global overflow, ads fail-open, no fake commercial claims. Opt-in test: tests/e2e/marketplace-product-decision-release.spec.ts with MARKETPLACE_SMOKE_URL, MARKETPLACE_SMOKE_PRODUCT_A, MARKETPLACE_SMOKE_PRODUCT_B, no writes or real quote. It checks representative widths, not physical devices or full accessibility. Measure API p95 ≤400ms; interaction ≤100ms; initial modal ≤200ms; LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 at p75 field; TTFB ≤600ms target. No claimed passes without logs. Release must verify deployed SHA, actual flags, browser screenshots and rollback via existing build/feature gate. Preserve current Ads, Reviews, ranking and RFQ entitlements.


## Second implementation pass — 2026-12-08
The first candidate head 7e3d470 passed all six observed pull-request workflows. That evidence applies only to that SHA, not the subsequent commits.

Added in the second pass:
- Shared scroll container and fixed-width first column; aligned sticky product identities and technical rows; two-product minimum width 288 CSS px, four-product 624 CSS px.
- Priorities available from actual criterion groups, including electrical, capacity, connectivity and thermal; reorders groups only. No automatic winner.
- Canonical specification family and actual declared value unit exposed additively. Key specs for panels, inverters, batteries, AC/DC charging and OCPP software. Range and multienum rendering.
- Bounded descriptive similarity on at least two numeric attributes in the same canonical family and matching declared units. Not validated performance or compatibility. Same-brand discovery and bounded category/brand queries. PDP discovery requests execute concurrently.
- Product detail swipe gallery, accessible image selection, key specs, related-product empty state, compact horizontal internal tabs.
- Shareable comparison page can add/replace and remove when at least two products remain; URL remains the source of truth.
- First-product dock feedback expires after five seconds when idle; clear offers undo without overwriting a new selection; attempted focus restoration on close.
- New decision-domain tests and expanded CI gate; cross-surface undo regression.

Remaining acceptance gates: exact physical-device geometry, full overlay arbitration between product/company/quote/chat surfaces, modal focus validation, complete token application, attribute deep links and preserved catalog scroll, favorite-based discovery, market-aware similarity, explicit variants and compatibility evidence, product ads art geometry, analytics registry/dashboard and consent/dedup verification, production data coverage and field performance. No import, deploy, migrations or feature flag changes in this pass. New head must pass CI before merging.
