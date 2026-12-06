# Execution tasklist — one program, incremental PRs
Implementation delivered incrementally in #346/#347/#348. Checkboxes represent verified acceptance, not merely code delivery; see [11-FINAL-HARDENING.md](11-FINAL-HARDENING.md) for the per-task implementation/verification matrix. Do not mark unchecked gates complete without evidence. W0 gates precede changes; branch/PR per coherent wave or stack if dependency requires. Each item has output and verification. Keep compatibility, never merge on failing required gate.
## W0 — Baseline / inventory
- [ ] T001 export actual 29 destination IDs, aliases, route/role/plan access matrix; diff in CI.
- [ ] T002 capture before screens 320/375/390/430/768/1024/1180/1440/1920, dark/light, free/pro/locked, long labels; sanitize.
- [ ] T003 inventory each workspace and subflow: fields, CTA, events, permission, source, loading/error; document gaps not inferred.
- [ ] T004 collect DOM/A11y, computed geometry, request/HAR sanitized, bundle, traces and timings; freeze fixture.
- [ ] T005 reconcile Spec 022 existing acceptance and tokens; approve navigation and design review.
## W1 — Shell (depends W0)
- [ ] T101 mobile footer 4 eligible slots + dynamic lens; preserve badges/gating/keyboard; tests per role.
- [ ] T102 sidebar accordion one group mobile; compact account area, scroll and focus; desktop rail intact.
- [ ] T103 header single row and responsive company context; contextual QR; fallback menu access.
- [ ] T104 single CommandMenu controller/listeners, same registry and feature access; 640–767 gap closed.
- [ ] T105 safe-area manager and overlay arbitration; no public AI/widget changes.
- [ ] T106 URL/history/deep link, scroll restore and dirty guard tests; preserve legacy aliases.
## W2 — Foundations (W0; coordinate W1)
- [ ] T201 semantic CSS tokens, compact/comfortable variants, dark/light.
- [ ] T202 typography, spacing, control, focus, glass and reduced-motion primitives.
- [ ] T203 shared card/KPI, skeleton, empty/error/disclosure patterns and documentation.
- [ ] T204 verify 320 CSS px, 200% zoom, long copy and contrast.
## W3 — Executive Overview (W1–2)
- [ ] T301 header and range/export ahead of all analytics detail.
- [ ] T302 common KPI registry across mobile/desktop; four essential values + response time; no review-based suppression.
- [ ] T303 action center dedupe stable IDs; keep QR, profile checklist and all existing CTA destinations.
- [ ] T304 opportunities preview + full list; compact rows with source/date/status.
- [ ] T305 chart compact layout, attribution summary collapsed, full workspace link; preserve detail.
- [ ] T306 skeletons match final layout, test no hidden required data.
## W4 — Data (W0; before final W3)
- [ ] T401 verify APIs and permission/period semantics with Rails/wrappers; contract fixtures.
- [ ] T402 civil date interval, previous period, series sort/filter, export parity.
- [ ] T403 distinguish zero/unknown/locked/error/stale; conversion no denominator.
- [ ] T404 attribution and intent query gating, tenant-safe cache and switch race.
- [ ] T405 distinguish UTM campaigns/traffic scope and denominators; accessible chart table.
## W5 — Commercial (W1–4)
- [ ] T501 leads filters/table/list/kanban/detail and actions; preserve state.
- [ ] T502 inbox split/stack, unread badge, realtime/session.
- [ ] T503 proposals wizard, draft, PDF, eligible lead and send gating.
- [ ] T504 quote form and assistant workspace: parity, no duplicate entry or new claims.
## W6 — Reputation and Brand (W1–3)
- [ ] T601 reviews list/detail/reply and filters; accessibility.
- [ ] T602 collection QR/form/email/share/embed; preserve analytics.
- [ ] T603 widgets/trust/seals and evidence; no invented verification.
- [ ] T604 company info/categories/catalog, products/services CRUD and limits.
- [ ] T605 projects/materials/media/FAQ uploads, moderation and archive.
## W7 — Intelligence / account (W1–4)
- [ ] T701 Buyer Intent, filters, evidence, account drawer, scoring unchanged.
- [ ] T702 ranking benchmark and methodology, time scopes.
- [ ] T703 tracking journey/UTM/settings/integrations and prospect aliases.
- [ ] T704 ads, sponsored description, team, plan, account, support and integration permissions.
## W8 — Performance (W1–7)
- [ ] T801 profile cold/warm and mobile CPU/network; remove measured redundant work.
- [ ] T802 lazy loading and stable skeletons, cache scopes, request/bundle diffs.
- [ ] T803 repeated tenant/tab switching memory and event listener cleanup.
## W9 — Release (all)
- [ ] T901 unit/contract/E2E + a11y gates 07, test every destination and action.
- [ ] T902 iOS Safari/PWA standalone + Android and tablet/desktop, visual screenshots.
- [ ] T903 performance and data parity report, all requirements traced, fix regressions.
- [ ] T904 staging review with flags if existing mechanism permits; rollback rehearsal.
- [ ] T905 approve rollout then monitor errors/performance; rollback by reverting wave or flag. No DB migrations in UI-only waves; data contract migrations require separate approved plan.
## Definition of done
Acceptance mapped to tests/evidence; all actions and fields preserved or explicit approved relocation with destination; no hidden gates bypass; docs updated; CI green, review and staging approved. Report gaps and evidence instead of marking unchecked items complete. Never merge a broad refactor before baseline and verified parity.
