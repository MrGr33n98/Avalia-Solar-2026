# Proposed canonical REST API v1 — NOT DEPLOYED
Prefix /api/v1/commerce. Existing /api/v1/proposals endpoints remain; adapt existing service and DTOs, no breaking change. JSON, RFC3339 UTC, opaque UUID public IDs, cursor pagination (limit 1–50), ISO currency/minor units, trace_id. OAuth bearer audience commerce; scopes below. GET side-effect-free. Mutations require Idempotency-Key (max128), explicit If-Match/revision when applicable and approval when marked A. 201 created, 200 replay/read, 202 accepted pending, 204 cancel where defined. HTTP 401/403/404/409/422/429/503 as appropriate; no sensitive existence leaks.
| Method / route | Input | Output | Scope / approval |
|---|---|---|---|
| GET /capabilities | country, host, category | flags, protocol versions, reasons | public projection |
| GET /offers | category, city, query,cursor | items, evidence, freshness, next_cursor | discovery:read |
| POST /requests | service_type, location, requirements, recipient_ids | draft id, revision, expires_at | request:write |
| GET /requests/:id | — | scoped RFQ, state, recipients | request:read |
| PATCH /requests/:id | allowed fields, revision | updated draft | request:write |
| POST /requests/:id/submit/preview | revision | approval challenge + review data | request:write |
| POST /requests/:id/submit | revision, approval_id | submitted receipt | request:write A |
| GET /requests/:id/proposals | cursor | authorized published proposals | proposal:read |
| GET /proposals/:id | — | current version, items, terms, evidence | proposal:read |
| POST /proposal-comparisons | proposal_ids (2–3) | read-only comparison same request, version | proposal:read |
| POST /proposals/:id/change-requests | version_id, reason, approval_id | receipt | proposal:write A |
| GET /proposals/:id/slots | range, tz | actual slots, expiry | meeting:read |
| POST /proposals/:id/meetings | slot_id, revision, approval_id | confirmed/pending | meeting:write A |
| POST /proposals/:id/select/preview | version_id | digest, impact | proposal:write |
| POST /proposals/:id/select | version_id, approval_id | selected receipt, project ref | proposal:write A |
| GET /contracts/:id | — | snapshot, signer state, terms, digest | contract:read |
| POST /contracts/:id/sign-session | revision, approval_id | short-lived hosted URL | contract:sign A |
| GET /orders/:id | — | state, amounts, project | order:read |
| POST /orders/:id/checkout/preview | revision | amount/payee/currency, approval | payment:write |
| POST /orders/:id/checkout | approval_id, revision | PSP hosted URL, attempt id, pending | payment:write A |
| GET /payment-attempts/:id | — | verified state, safe receipt | payment:read |
| GET /projects/:id | — | milestones, evidence, status | project:read |
| POST /orders/:id/cancel-requests | reason, approval_id | case id, pending | order:write A |
| POST /orders/:id/refund-requests | amount_minor optional, reason, approval_id | case id, pending | refund:request A |
| GET /cases/:id | — | state/support contact | case:read |
| POST /webhooks/:provider | provider signature/raw body | 2xx after durable inbox | provider only |

No public endpoint for payout/release; isolated ops service with maker-checker and provider authorization. Provider-side endpoints (company tenant scope) for inbox, accept/decline RFQ, draft/publish proposals, availability, evidence and status updates reuse company admin services, with new adapter if required. Approval issuance is NOT model-callable: trusted human UI, strong auth for financial/legal acts, one-time consumption within transaction. Preview is safe/no external effects. Compare POST pure and no persistence by default.

## Example preview / confirm (synthetic)
~~~json
{"request_id":"rq_example","revision":3,"action":"submit_request","recipient_ids":["company_a"],"data_categories":["contact","project_city"],"expires_at":"2026-12-04T18:00:00Z"}
~~~
~~~json
{"approval_id":"ap_example","state":"awaiting_user","review_url":"https://app.avaliasolar.com.br/commerce/approve/example","digest":"sha256:example","expires_at":"2026-12-04T18:05:00Z"}
~~~
After trusted approval, submit includes approval_id and revision. Server independently reconstructs digest and validates actor/client/recipient/expiry; model cannot set approved=true. Response:
~~~json
{"request_id":"rq_example","state":"submitted","receipt_id":"rc_example","trace_id":"tr_example"}
~~~
## Error envelope
~~~json
{"error":{"code":"STALE_VERSION","message":"A proposta foi atualizada.","retryable":false,"trace_id":"tr_example","details":{"current_revision":4}}}
~~~
Codes: AUTH_REQUIRED, SCOPE_DENIED, NOT_FOUND, APPROVAL_REQUIRED, APPROVAL_EXPIRED, STALE_VERSION, IDEMPOTENCY_CONFLICT, SLOT_UNAVAILABLE, CAPABILITY_DISABLED, PROVIDER_PENDING, INVALID_TRANSITION, RATE_LIMITED. Retry only retryable with same key; no automatic retry of new monetary actions.
## Events
commerce.request.submitted, proposal.published, proposal.selected, contract.signed, payment.authorized, payment.settled, payment.failed, refund.completed, project.milestone.completed, dispute.opened. Envelope event_id, type, schema_version, aggregate_id, aggregate_version, occurred_at, trace_id, safe payload; at-least-once delivery, consumer dedupe; never send contract text or contact data to analytics. OpenAPI 3.1/JSON Schema executable specs and generated clients are implementation tasks; this file is normative design draft, not machine-validated OpenAPI.

