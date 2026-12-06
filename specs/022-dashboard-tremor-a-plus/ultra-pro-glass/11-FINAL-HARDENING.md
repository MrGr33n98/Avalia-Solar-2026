# Wave 4 — integration and final hardening
## Integration evidence
Main included the squash merges of #345/#346. Reconstructed the merge using main tree 9151e10a02e2d5b84d0913e0537a85f40f830412 plus the exact 40-file delta since #346, with both parent histories. Merge commit 39f68ca90e34aec79e037d76d491226ce3783624 was verified against main (behind=0; exactly 40 files in delta) before fast-forwarding PR #348. No unrelated files were removed. #347 is superseded for integration by #348; do not merge it independently.
## Delivered hardening
- Centralized operational access policy shared by EnterpriseDashboard, RoleBasedDashboardLayout, LiveInbox and ICP. Dedicated enterprise routes use the same Glass footer and permission-aware toolbar. ICP retains its contextual save bar, with the previously inert command navigation fixed. Proposals no longer impose a separate hard-coded viewport height.
- Quote form: uses shared density, accessible controls and responsive preview; no fabricated analytics. Reads entitlement and permission flags strictly; isolates the editor per tenant; drops late load responses, serializes pending saves, flushes before publish and best-effort on route unmount, warns on browser unload, permits retry of a failed save. API errors do not enable customization. Backend refuses a requested tenant ID outside the authenticated user's company/memberships rather than substituting the user's own company. No schema change. Cross-tab conflict resolution and guaranteed offline draft recovery are not claimed.
- Dashboard page remounts company UI on tenant switch. Existing abort and stale-response guards retained. Canonical route and 40 panel IDs unchanged.
- Critical Chromium gate: geometry, four entries, lens alignment, unique command button, single mounted panel, labels, three themes, 12 widths, accessibility, screenshots and lab diagnostics.
- Existing tenant IDOR, delayed response, aliases, active-panel and navigation history fixture tests added to critical CI; integration test clicks the canonical child rather than its expandable group. Added Android/Pixel 5 Chromium and iPad Mini WebKit emulated profiles for geometry. These are automated browser profiles, NOT physical PWA verification.
- Added quote-form frontend tests (read-only, actual metrics unavailable, save-before-publish, stale company response), backend tenant-boundary request spec, and dedicated-layout nav test.
## Tasklist reconciliation (implementation is not acceptance)
| Tasks | Current status | Evidence / remaining requirement |
|---|---|---|
| T001/T003 | Partial | 29 registry IDs, 40 panels and workspace inventory; exhaustive role/plan field/action mapping remains |
| T002/T004 | Pending evidence | New browser suite collects after-state screenshots/lab observations; identical before/after baseline and device measurements not complete |
| T005 | Documented | Shared Spec 022 and one DS approved in design; runtime review pending |
| T101–T104 | Implemented, integrated test pending | Shared footer, accordion, toolbar and search; fixture and geometry gates |
| T105/T106 | Partial | Safe-area reserve, contextual ICP bar, routing and aliases; physical keyboard, overlay focus, per-workspace scroll and dirty guard verification remain |
| T201–T203 | Implemented in scoped surfaces, review pending | Semantic tokens, compact primitives, shared geometry; residual legacy styles not certified |
| T204 | Partial | 320 CSS px, long-label bounds, axe and multi-theme browser gate; actual zoom/contrast review remains |
| T301–T305 | Implemented, integration test pending | Executive overview, KPI placement, action center, opportunity and attribution disclosures |
| T306 | Partial | Skeleton alignment improved; no exhaustive state matrix measured |
| T401–T403 | Implemented in overview; additional validation pending | Explicit existing date API, no invented unknown/zero conversion; quote metrics unavailable rather than fictitious |
| T404–T405 | Partial | Attribution/intent guards, tenant tests, explicit campaign scope; full cross-workspace/data-table/export equivalence remains |
| T501–T503 | Migrated UI, test pending | Leads/inbox/proposal compact surfaces, existing handlers preserved; all actions and drafts need end-to-end verification |
| T504 | Implemented hardening, tests pending | Quote form and AI Studio, explicit permission, save order, tenant isolation |
| T601–T605 | Migrated UI, test pending | Reviews, collection, widgets/badges, catalog, profile, projects/media; exhaustive action and upload verification remains |
| T701–T704 | Migrated UI, test pending | Buyer intent/ranking/tracking/ads/teams/plan/ICP, common access map. Sponsored description is pre-existing placeholder; no confirmed editor API in inspected code, no fake editor added |
| T801–T803 | Partial | Existing lazy imports and abort guards preserved; new browser observations; comparative lab/field measurements and memory profiling remain |
| T901 | Automated checks configured; pending results | Integrated CI includes relevant unit/backend/E2E and emulated browser gates |
| T902 | Partial | Browser emulation not physical Safari/Android/standalone or assistive technology validation |
| T903 | Pending | Comparative performance and exhaustive parity report |
| T904/T905 | Pending | Staging review, approved rollout, smoke tests and monitoring; no production deploy in this branch |
## Release decision
Do not certify 100% or mark all task checkboxes complete without evidence. Physical iOS/Android standalone, zoom and assistive technology, staging access and measured parity are remaining external execution gates. Prior foundation #346 7/7 and Wave 2 #347 2/2 were green; new commit must have its own results. Retain draft until all required gates pass. Revert integration PR if rollout requires rollback; no DB migration.
