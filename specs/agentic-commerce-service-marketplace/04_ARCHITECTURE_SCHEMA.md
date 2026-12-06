# Arquitetura, DDD, schema e migração
## Decisão
Rails modular monolith + Postgres + Redis/Sidekiq existentes, Next.js/PWA e packages/mcp-ui. Não introduzir microserviços/Kafka sem carga comprovada. Domain services e policies comuns aos adaptadores. REST e MCP não duplicam regras.
~~~mermaid
flowchart TD
  A[ChatGPT / Claude / Gemini / Muse / Copilot] --> G[Capability adapters]
  W[Web / PWA / CLI] --> G
  G --> P[OAuth + policy + approval + idempotency]
  P --> D[Commerce application services]
  D --> R[Existing Lead / Proposal / Project]
  D --> C[Contract / Order / Payment / Dispute]
  R --> DB[(Postgres)]
  C --> DB
  DB --> O[Transactional outbox]
  O --> Q[Sidekiq workers]
  Q --> PSP[PSP / e-sign / notifications]
  PSP --> I[Verified webhook inbox]
  I --> D
~~~
## Bounded contexts
Discovery/Trust (existing read-only), Qualification/RFQ (reuse Lead/LeadDistribution; agent wrapper), Proposal (MarketplaceProposal/Version/Decision/Meeting), Contract (new), Order/Fulfillment (reuse Project/Milestone via adapter), Payments/Ledger (new isolated from SaaS subscriptions and legacy Transaction mock), Approval/Delegation, Integrations, Analytics. Context boundaries enforced by service interfaces; no direct mutation from host adapters. Policy object checks actor/tenant/resource/action, service checks invariant in transaction.

## Proposed tables (names provisional; migration audit required)
| Aggregate/table | Key fields and constraints |
|---|---|
| commerce_requests | uuid PK, buyer_user_id FK, legacy_lead_id unique nullable, country, currency, category_id, state, context_json allowlist, revision, expires_at; buyer index |
| commerce_request_recipients | request_id FK, company_id FK, consent_receipt_id, state, unique(request_id,company_id) |
| commerce_approvals | uuid, actor_id, client_id, action, resource_id, revision, digest SHA256, expires_at, consumed_at, revoked_at, policy_version, unique token hash |
| commerce_contracts | uuid, buyer/company IDs, proposal_id, proposal_version_id, status, total_minor bigint, currency, signed_at, document digest, terms_version, lock_version; one active contract per selection |
| commerce_contract_signers | contract_id, role, signer_identity_ref, provider_ref, state, signed_at; encrypted sensitive metadata |
| commerce_orders | uuid, contract_id unique, project_id nullable, state, currency, total_minor >=0, seller_id, created_at, lock_version |
| commerce_payment_attempts | uuid, order_id, PSP, provider_reference unique(provider,ref), amount_minor, currency, state, approval_id, expires_at; unique idempotency association |
| commerce_ledger_entries | uuid, journal_id, account_ref, currency, signed amount_minor, source_event_id, created_at; append-only, balanced journal per currency; reversal entries |
| commerce_refunds / disputes | order/payment_id, provider_ref unique, amount_minor, reason_code, state, approved_by, timestamps |
| commerce_webhook_inbox | provider,event_id unique, payload_digest, verification, status, received_at, processed_at; raw encrypted minimal retention |
| commerce_outbox | event_uuid unique, aggregate_id, version, event_type, payload allowlist, attempts, published_at |
| commerce_idempotency | actor_id, client_id, action, key, request_hash, result_ref, status, expiry; unique tuple; conflict if same key different hash |
| commerce_capabilities | country, host, seller/category scope, version, enabled, reason, reviewed_at; deny default |
| commerce_audit_events | event_uuid, actor pseudonym/ref, client, action, resource, before/after state, approval ref, trace, result, timestamp; append-only |

No PAN/CVV/raw provider token storage. Integer minor units with currency exponent validated. FKs restrict deletion where legal retention required; tombstone/pseudonymization plan. UTC timestamptz; local timezone separately. No blind JSON of user prompt or financial data.
## Migration strategy
Inspect actual schema and constraints before choosing new tables; avoid duplicating existing structures. Expand-contract, nullable references + batched backfill dry-run, reconciliation and unique indexes concurrently when appropriate, no irreversible data deletion. Legacy mock transactions quarantine/read-only; never convert to actual settlement. Feature flags OFF; migration rollback keeps durable financial facts. Snapshot signed document immutable; children/attachments protected; outbox same DB transaction; provider retries idempotent; webhooks event ordering handled by fetching provider state.
## ADRs
A01 canonical application services; A02 separate buyer commerce resource /mcp/commerce proposed; A03 approval digest per mutation; A04 selection not contract; A05 PSP-hosted payment and no custody; A06 deterministic summaries and evidence; A07 no new infra until baseline; A08 adapter feature negotiation.

