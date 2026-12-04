# Backlog — ordered delivery, estimates and acceptance
All tasks TODO. SP estimates preliminary Fibonacci, not hours. P0 gates before money. Roles are proposed (BE/FE/QA/SRE/SEC/LEGAL/PM); no assignments made. Each task must link PR, tests and evidence. Dependencies are task IDs.
| ID | Phase | Task / deliverable | Dep | Owner | SP |
|---|---|---|---|---|---:|
| T01 | F0 | Inventory deployed routes/flags and mock transactions, read-only evidence | — | SEC/SRE | 5 |
| T02 | F0 | Approved containment legacy payment writes, auth/policy, no mock success | T01 | BE/SEC | 8 |
| T03 | F0 | Threat model, data flow, incident review and legal roles | T01 | SEC/LEGAL | 5 |
| T04 | F0 | Audit schema, proposal child immutability, tenant ownership and legacy drift | T01 | BE | 5 |
| T05 | F0 | ADR canonical API, capability and selected vs signed semantics | T03,T04 | PM/BE | 5 |
| T06 | F1 | Commerce resource OAuth, scopes, metadata, token/revoke tests | T05 | BE/SEC | 8 |
| T07 | F1 | Capability registry, flags OFF and country/category/host gating | T05 | BE | 5 |
| T08 | F1 | Approval aggregate, trusted review, digest, expiry/replay/actor policy | T06 | BE/SEC | 13 |
| T09 | F1 | Idempotency/outbox/inbox primitives and event schemas | T05 | BE | 8 |
| T10 | F1 | RFQ draft and selected recipients mapping to existing lead services | T07,T09 | BE | 8 |
| T11 | F1 | Consent receipt, submit preview/commit and anti-spam | T08,T10 | BE | 8 |
| T12 | F1 | OpenAPI 3.1 + schema/client generation, fixtures, errors | T06,T10 | BE | 5 |
| T13 | F1 | MCP commerce read/RFQ tools and annotations, output validator | T11,T12 | BE | 8 |
| T14 | F1 | RFQ wizard, approval UI, receipts and host fallback | T11,T12 | FE | 13 |
| T15 | F1 | Supplier inbox and recipient entitlement, SLA/decline | T10 | BE/FE | 8 |
| T16 | F1 | E2E authenticated request + retries + a11y + consent metrics | T13,T14,T15 | QA | 8 |
| T17 | F2 | Proposal read DTO and same-RFQ comparison/version constraints | T12,T04 | BE | 5 |
| T18 | F2 | Version snapshot digest and immutable items/terms/documents | T04 | BE | 8 |
| T19 | F2 | Negotiation preview/commit, stale version approval invalidation | T08,T18 | BE | 8 |
| T20 | F2 | Availability and booking with TZ/hold/conflict/cancel | T08,T17 | BE | 8 |
| T21 | F2 | Selection preview + explicit consequences, preserve legacy project | T18,T19 | BE | 8 |
| T22 | F2 | UI proposal compare, negotiation, meeting, selection/handoff | T17,T19,T20,T21 | FE | 13 |
| T23 | F2 | MCP proposal/meeting tools + cross-host contract tests | T21,T20 | BE/QA | 8 |
| T24 | F2 | Pilot request-to-selection, manual supplier fulfillment, metrics | T16,T22,T23 | PM/QA | 5 |
| T25 | F3 | Counsel-approved contract templates, merchant roles and cancellation policy | T03,T24 | LEGAL | 8 |
| T26 | F3 | Contract/signers/order schema and state machine | T25,T21 | BE | 13 |
| T27 | F3 | e-sign provider assessment, sandbox session and verified webhook | T26,T09 | BE/SEC | 8 |
| T28 | F3 | Contract UI, audit receipt and immutable document download | T27 | FE | 8 |
| T29 | F3 | Contract cancellation/support, fulfillment milestone evidence | T26 | BE/FE | 8 |
| T30 | F3 | E2E sign, version invalidation, permissions, manual review | T28,T29 | QA | 8 |
| T31 | F4 | PSP RFP Brazil, Connect/local alternative, KYB, Pix, seller liability, pricing | T25 | PM/LEGAL | 8 |
| T32 | F4 | Payment/order and ledger design, reconcile mock quarantine | T02,T26,T31 | BE/SEC | 13 |
| T33 | F4 | Hosted checkout + approval exact amount/currency/payee | T32,T08 | BE | 13 |
| T34 | F4 | Webhook signature/inbox, dedup/order, provider fetch and reconciliation | T33,T09 | BE | 13 |
| T35 | F4 | Refund/dispute/cancel and support runbooks | T34 | BE/LEGAL | 13 |
| T36 | F4 | Seller onboarding and controlled payouts/maker-checker if PSP allows | T34,T31 | BE/SEC | 13 |
| T37 | F4 | Checkout status/receipt, failure recovery, support UI | T33,T35 | FE | 8 |
| T38 | F4 | PSP sandbox end-to-end, failure injection, double-entry invariant | T34,T35,T36,T37 | QA/SEC | 13 |
| T39 | F4 | Production readiness review + limited cohort only upon authorization | T38,T30 | SRE/LEGAL | 8 |
| T40 | F5 | ChatGPT MCP app review and scope/host approval matrix | T24 | PM/BE | 8 |
| T41 | F5 | Claude connector and fallback conformance | T24 | BE/QA | 5 |
| T42 | F5 | Muse API tool adapter and own agent integration test | T24 | BE/QA | 5 |
| T43 | F5 | Copilot Studio connector pilot/admin governance | T24 | BE/QA | 5 |
| T44 | F5 | Google UCP eligibility/partner sandbox and version pin | T31 | PM/BE | 8 |
| T45 | F5 | ACP eligible merchant catalog/checkout conformance | T39,T40 | BE | 13 |
| T46 | F5 | UCP eligible checkout adapter conformance | T39,T44 | BE | 13 |
| T47 | F5 | AP2 mandates and cryptographic replay/issuer validation | T46 | BE/SEC | 13 |
| T48 | F5 | A2A discovery/status optional only if use case proven | T23 | BE | 5 |
| T49 | All | SLO dashboards, rate limits, trace correlation, alerts and DLQ | T09 | SRE | 8 |
| T50 | All | CLI/ActiveAdmin audit controls, maker-checker and least privilege | T08,T34 | BE | 8 |
| T51 | All | i18n, responsive native UI, accessibility and bundle regression | T14,T22 | FE/QA | 8 |
| T52 | All | Data rights, retention, privacy/security review, vendor contracts | T03,T31 | LEGAL/SEC | 8 |
| T53 | All | Backup restore, rollback, kill-switch drills and incident simulations | T49,T39 | SRE/QA | 8 |
| T54 | All | Independent architecture/EGM review, spec drift traceability | T05,T12 | PM/SEC | 5 |

## Exit gates
F0 G03/G04 mitigated and evidence; F1 request E2E with authorized recipient and no duplicate; F2 real supplier responds/selection no contract claim; F3 verified signed contract with support/cancel; F4 real provider sandbox and approval from PSP/legal/security, then authorized pilot; F5 separate host approvals per category/country. Tasks T40–44 may run earlier as discovery, not enable transactions. Definition of Ready: requirements, owner, dependency, test, risk and rollback; Done: reviewed code, green CI, staging proof, no P0, feature OFF or approved cohort, updated docs. No task marked done by this document.

