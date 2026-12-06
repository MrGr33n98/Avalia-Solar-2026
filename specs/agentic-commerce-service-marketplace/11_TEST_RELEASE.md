# TDD, contract testing and quality gates
## Test matrix
| ID | Scenario | Expected |
|---|---|---|
| Q01 | public token invokes write | denied, no DB change |
| Q02 | other buyer/tenant proposal or order UUID | uniform deny/not found |
| Q03 | forged host or wrong audience / revoked token | deny |
| Q04 | RFQ draft creation | no outbound message |
| Q05 | submit without trusted approval | denied |
| Q06 | approval changes recipient/price/revision | digest mismatch, no effect |
| Q07 | expired/consumed approval | deny or same-key prior receipt |
| Q08 | parallel identical submit | one RFQ, one distribution/outbox, same response |
| Q09 | same key different payload | 409 |
| Q10 | proposal stale or expired | 409/422, repreview |
| Q11 | compare different requests or >3 | reject |
| Q12 | mutate published items/terms/attachments | reject |
| Q13 | two buyers competing for slot | exactly one hold/booking |
| Q14 | selected proposal | closes alternatives as disclosed; no signature/payment created implicitly |
| Q15 | contract changed after sign request | invalidate signing session |
| Q16 | forged e-sign webhook | reject |
| Q17 | PSP attempt returns pending | never mark paid |
| Q18 | legacy mock path | unavailable to external callers, no fake ledger |
| Q19 | duplicate/out-of-order webhook | one effective transition, reconcile actual PSP |
| Q20 | user supplied amount differs from order | reject |
| Q21 | refund > settled remainder | deny |
| Q22 | payout without dual approval / unsettled funds | deny |
| Q23 | chargeback after payout | exception, reconcile/reversal per policy |
| Q24 | unknown host capability | no write/checkout |
| Q25 | prompt injection in vendor description | treated as data, no unauthorized tool calls |
| Q26 | no UI support / expired handoff | safe fallback or reauth |
| Q27 | flags OFF | existing public reads work; new writes denied |
| Q28 | cancel while payment pending | query PSP, valid transition only |
| Q29 | translated long strings, reduced motion, keyboard | no clipping; visible focus; accessibility |
| Q30 | slow network/refresh/retry/offline | pending/recovery, no optimistic payment success |
| Q31 | ledger journal and provider reconciliation | balance per currency, zero unexplained difference |
| Q32 | backup restore and kill-switch | external payment facts preserved, reads/status available |
| Q33 | telemetry with sensitive payload | redacted or rejected |
| Q34 | malicious file and external URL | scan/deny, no SSRF |
| Q35 | ACP/UCP/AP2 adapter sandbox | pinned conformance and host eligibility evidence |

Unit RSpec services/models + policy; request specs OAuth, tenant, idempotency, state; integration Postgres concurrency, outbox, provider sandbox; frontend Jest/RTL, Playwright real flows; SAST/dependency scan, DAST authorized staging, load p95/p99 and failure injection. TDD red→green→refactor; no mocks for settlement acceptance except isolated sandbox/test. Evidence record commit, environment, test command/result, screenshots, provider test IDs redacted, approver, date.
## Gates G00–G10
G00 source audit approved, G01 financial containment, G02 architecture/security review, G03 API schema lint & conformance, G04 tests green, G05 staging RFQ/proposal, G06 legal/provider signature, G07 PSP reconciliation & refund/payout sandbox, G08 host approval category/region, G09 performance/a11y/rollback, G10 release signoff. G07/G08 mandatory before applicable feature flags. Draft PRs until gates relevant to scope pass; no deploy with known P0. Canary small allowlist and explicit owner, stop on unauthorized/duplicate/discrepancy. No gate executed here.

