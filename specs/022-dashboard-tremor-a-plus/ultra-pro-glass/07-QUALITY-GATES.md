# Acceptance and regression matrix
## Test layers
Unit: tokens/variants, nav registry uniqueness and aliases, role/plan states, one controller, accordion exclusivity, action dedupe by semantic ID, metric state mapping, dates/previous range, unknown vs zero, tenant-aware query keys. Integration: actual shell and Overview with API fixtures, URL/back/forward, switching tenant while fetch pending, locked feature no unauthorized calls, export equals displayed range. E2E: every eligible destination and key action, deep link and back, keyboard/overlay, safe area, no clipped labels or unreachable last item, draft confirmation, dark/zoom. Existing CI must run affected Jest/Playwright suites; no skip or weakening to pass.
## Matrix
| Gate | Minimum evidence |
|---|---|
| GATE01 data parity | fixture fields/actions/events before/after, per role/plan; no lost data |
| GATE02 navigation | 29 registered IDs (or approved compatible extension); all reachable when eligible; hidden not reachable by client shortcut; server tests |
| GATE03 footer | max 4 visible items + equal widths, same row, >=44 touch; lens matches active; no IA insertion; keyboard hides appropriately |
| GATE04 menu | exactly one mobile group open, active parent, focus trap/return, close on select, bottom items reachable |
| GATE05 search | one dialog/listener, all widths, visible/locked registry, keyboard |
| GATE06 hierarchy | header/KPIs before attribution; no KPI suppressed on no reviews; response time preserved |
| GATE07 disclosure | initially closed detail, keyboard aria-expanded/controls, full workspace available |
| GATE08 dates | missing/unsorted/day boundaries, DST/timezone, exact current/previous, CSV equals data; scope labels |
| GATE09 semantics | measured zero, unknown, no denominator, stale, partial, error, locked all distinct |
| GATE10 tenant | switch A/B while requests pending; no prior tenant content; backend permissions |
| GATE11 visual | 320/360/375/390/430/640/767/768/1024/1180/1440/1920; screenshots with same data and CSS px; no horizontal page overflow |
| GATE12 accessibility | keyboard, VoiceOver/TalkBack, contrast, 200% zoom, reflow, reduced motion; WCAG 2.2 AA target; automated score not proof |
| GATE13 PWA | real iOS Safari and standalone, Android browser/PWA, safe area/keyboard/rotation/offline; desktop Chrome/Firefox/Safari |
| GATE14 performance | comparable cold/warm lab, median of >=3; LCP/INP/CLS and bundle/request budgets, no unexplained regression |
| GATE15 density | measure initial comparable content from header to first action/summary; target -35–50%, not removal of required fields |
| GATE16 commercial | QR, review response, lead status, message, proposal PDF/send, catalog publish, billing checkout, integration retry preserved |
| GATE17 i18n | enabled locales, long labels, number/date/currency, no mixed labels without explicit fallback |
| GATE18 release | required CI green, staged smoke tests, documented rollback, approval, no direct production change |
## Evidence template
Commit, branch, fixture version, role/plan/tenant pseudonym, locale, viewport CSS px, browser/device, standalone/browser, expected/actual, screenshot/trace link, pass/fail, owner, date. No personal customer data. Baseline/after compare same setup. Record 'not run' explicitly. Accessibility and real device checks remain manual where automated coverage insufficient.
## Release rule
P0 failures block merge/release. P1 exceptions require written product and engineering approval, scope and follow-up; never waive privacy, authorization or data integrity. No claims of performance gains or complete homologation until evidence exists.
