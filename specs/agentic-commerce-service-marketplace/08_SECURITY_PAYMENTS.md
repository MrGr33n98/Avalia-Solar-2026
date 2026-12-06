# Security, payment and legal controls
## P0 containment (separate change approval)
Legacy PaymentsController uses fallback User.first and pi_mock_; release updates local status. Audit actual routes, auth middleware, external reachability, historical mock rows and monitoring. Until verified, disable legacy money writes via approved kill switch/route guard; preserve evidence; do not run real payment tests on prod. Fail closed, no synthetic success. Report incident and owners; independent security signoff.
## Threat model
| Threat | Controls / test |
|---|---|
| BOLA / cross tenant | scoped find, policy in service, deny default; random other user IDs |
| confused deputy / forged host | audience/resource/client/user binding, PKCE, explicit delegation, revoke |
| prompt injection from supplier content | untrusted data only, schema allowlist, model cannot authorize, no arbitrary URLs |
| approval tampering/replay | canonical digest exact action/amount/recipient/revision, TTL 5 min proposed, atomic single use, reauth high risk |
| duplicate/parallel orders | idempotency unique scope + request hash, locks, provider key, outbox |
| price manipulation | server calculation from signed version; no client amount; currency check |
| webhook fraud | raw signature verification, timestamp, replay dedupe, provider event fetch, event ordering |
| SSRF/XSS/exfiltration | allowlisted origin, CSP, validated redirects, safe rendering, encrypted documents |
| spam/RFQ abuse | quotas user/client/company, rate limit, opt-out, allowlist recipients, abuse review |
| data leakage | minimization, no prompts/PII in telemetry, access audit, redaction, retention |
| unauthorized payout | two-person maker-checker, policy, settlement/reconciliation, verified provider transfer |
| AI false assertions | only verified state; no autonomous payment, signing or guarantees |

## PSP architecture
Evaluate Stripe Connect Brazil and alternative local PSP (Pix/cards, split, onboarding, KYB, KYC, chargebacks, refunds, payouts, reserve and tax obligations); no provider selected. Determine merchant/seller of record and responsibility before implementation. Use provider-hosted checkout, separate connected seller account, do not take custody or market as escrow unless counsel/PSP explicitly approve. Payment attempt states created/pending/authorized/captured/settled/failed/cancelled/refunded/disputed; transitions based on actual provider event + lookup, not local intent creation. Ledger double-entry per currency, reconciliation daily, exception queue; payouts only eligible amount <= settled less refunds/reserves; refund cap and reversal idempotent. Distinguish platform fee vs service price; no lead resale. Payment approvals show payee and amount, no standing mandates in MVP. PSP sandbox evidence required for SCA, delayed Pix, out-of-order webhooks, refund and dispute.
## Legal checklist Brazil (legal review required)
LGPD Lei 13.709: lawful basis by purpose, controller/processor mapping, data subject rights, minimization, retention, secure upload, DPIA/RIPD when appropriate, cross-border transfer and vendor agreements. Consent for chosen recipients/marketing separate from other lawful bases. CDC and Decreto 7.962/2013: clear supplier identity, total pricing, conditions, accessible summary/correction, confirmation, support and applicable withdrawal/cancellation rights; counsel validates services-specific timing/exceptions. Electronic signature: review MP 2.200-2 art.10 and applicable legal form; choose provider, identify signers and authority, hash document and audit receipt; no assumption that clicking proposal acceptance is sufficient. Engineering/installation: responsible professional, required ART/TRT and applicable standards/utility approvals as relevant; no promise of performance or approval. Financing referral only after counsel/regulated partner review; no credit underwriting by platform. Country launches require local legal matrix; tax invoice responsibilities, consumer dispute process, accessibility, partner terms and data residency assessed before enablement.

