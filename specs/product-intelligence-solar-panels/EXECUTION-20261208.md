# Execution report — 2026-12-08
PR #372, draft. This is an implementation ledger, not a release certificate.

## Actual validation in this session
- Ruby syntax checks passed for SolarPanelNormalizer and SolarPanelBatchPreview, copied verbatim from the committed GitHub blobs and checked with git hash-object:
  - normalizer 09944f89b795fe6e7acdb56bae3c129053a7dd2c
  - preview 3476134a75bdb42fb064c4b01f9b42fb332bf22c
- Executed both pure Ruby services twice against the user-supplied 150-record JSON sample, without Rails, DB writes, remote requests, or publishing. Replay produced identical output.
- Canonical manifest SHA256: e4cceb72f03d9a02bfadb97c7dfd80e636697d53d294783ead3c45accdcc668a.
- 150 normalized previews; 150 review_required; 0 ready_to_publish; 6 records flagged numeric_specification_key. No duplicate external IDs flagged. 150 power ranges, 148 efficiency ranges, 146 dimensions, 119 warranty milestones, 95 known architecture sets, 69 substrate values, 68 explicit bifacial flags. Missing bifacial tokens were NOT inferred as false.
- This proves deterministic preview only, not persistence idempotency, full taxonomy coverage, data rights, identity accuracy, or technical source verification. Full raw dataset was not committed to GitHub.
- Historical pre-implementation head d343578 had successful comparison, i18n and performance contract gates; main CI was cancelled. New head requires fresh CI; no Rails/Jest/Playwright or production validation claimed.

## Implementation status (all pending review and test execution unless expressly noted)
| Work | State | Evidence / outstanding |
|---|---|---|
| W1-01 structured schema | implemented candidate | range/multienum using existing JSON storage, strict write validation, additive panel templates; DB constraints/index/perf and legacy range compatibility not certified |
| W1-02 identity/variants | partial | raw reported identity retained; explicit brand/manufacturer resolution and confirmed canonical family/SKU mapping still required |
| W1-03 evidence | implemented candidate | additive migration and current-value fingerprint; policy permits only approved scalar keys/conditions; no actual verified source records created |
| W1-04 normalize | partial, preview tested | deterministic parser for 20 canonical keys; raw retained; expand remaining attributes, variant conflict detection |
| W1-05 import | partial | deterministic batch preview and duplicate/conflict detection; persistent import, checkpoint, rollback and approvals not completed |
| W1-06 governance | pending | ActiveAdmin, central CLI and source-approval workflow |
| W1-07 pilot | preview only | 150 reviewed locally, publication blocked |
| W2-01/02 filters | implemented candidate | range overlap, multienum OR, contextual counts; technical sort and performance pending |
| W2-03/04 frontend | implemented candidate | URL codec, SSR, shared filters, counts, multienum; browser history, direct URLs, backend-flag pairing and E2E not verified |
| W3-01 compare | implemented candidate | current evidence gates and public scope; verify migrations and tests |
| W3-02 renderer | implemented candidate | shared modal/page; visual parity, sticky identities, image geometry and accessibility pending |
| W3-03 priorities | implemented candidate | reversible group order; no rankings |
| W3-04 alternatives | partial | actual same-category catalog discovery; variant/attribute/market ranking and explicit replacement at cap pending |
| W3-05/06 warranty/PDF | implemented candidate | milestones only for verified manufacturer warranty; sandboxed on-demand PDF preview and external fallback; document approval and browser compatibility pending |
| W3-07 save/share | implemented candidate | private owner-scoped API + UI, dedup and deletion, public share path; pagination/login E2E pending |
| W3-08 Ads | implemented candidate | existing BannerSlot/compare_page_top reused on modal/page; delivery/targeting/autoplay/geometry not verified |
| W4-01/02 events | partial | consent-respecting analytics pilot gated separately; canonical attribute and priority, no fabricated company; event registry/BI server ingest, dedup and retention decisions pending |
| W4-03 suppliers | partial | existing authorized relations and public links; explicit region/market coverage filtering pending |
| W4-04 RFQ | partial | gated existing wizard with server-side validation of selected supplier, consent and active authorized product IDs persisted in decision_context; confirmed variant identity and routing/OTP E2E pending; no real lead submitted |
| W4-05 dashboards | pending | actual PostHog/GA4/Buyer Intent dashboards and baseline |
| X-01 i18n | partial | shared comparison copy expanded to pt-BR/en/es/pt-PT/zh-CN; verify translated technical template labels, number/unit formatting, all states and locale routes |
| X-02/X-03/W5 | pending | full CI, migrations/schema, visual/a11y/E2E, load, privacy and rights approval, staging/rollback, release |

## Flags
Existing: NEXT_PUBLIC_PRODUCT_COMPARISON_MODAL_V1, NEXT_PUBLIC_SOLAR_PANEL_FILTER_V2, PRODUCT_FILTER_ENGINE_V2_ENABLED.
New candidates: PRODUCT_COMPARISON_SAVES_ENABLED + NEXT_PUBLIC_PRODUCT_COMPARISON_SAVES_V1; PRODUCT_COMPARISON_RFQ_ENABLED + NEXT_PUBLIC_PRODUCT_COMPARISON_RFQ_V1; NEXT_PUBLIC_PRODUCT_COMPARISON_INTENT_V1.
All default off. No flags activated, no migrations executed in a real DB, no merge or deploy, no asset download or source publication. Decisions on JSON storage, additive evidence and saved comparison tables, conservative scalar comparison and same-category alternatives are implementation candidates to review, not ADR approvals.

## Release blockers
1. Actual source rights and identity mapping/variants.
2. Persistent idempotent ingest, conflict rollback, Admin/CLI.
3. Confirm migration compatibility, all CI checks and test evidence (including legacy range writes, ownership and RFQ).
4. Complete advanced alternatives/technical sorting and commercial regional filtering, BI event registry/retention and dashboards.
5. Staging responsive, accessibility, performance and rollout approval.
Do not mark tasks done solely because code exists.