# Contract schemas — draft examples, not deployed
Version 0.1. All IDs in illustrative payloads are synthetic. This document complements 05 and 06; implementation must extract executable OpenAPI 3.1 and JSON Schema 2020-12 files and run contract tests. Do not register tools yet.

## RFQ draft schema (JSON Schema)
~~~json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "additionalProperties": false,
  "required": ["service_type", "location", "requirements", "recipient_ids"],
  "properties": {
    "service_type": {"enum":["solar_installation","solar_maintenance","battery_storage","ev_charging","energy_consulting"]},
    "location": {
      "type":"object","additionalProperties":false,
      "required":["country","city","region"],
      "properties":{"country":{"const":"BR"},"city":{"type":"string","minLength":1,"maxLength":120},"region":{"type":"string","pattern":"^[A-Z]{2}$"}}
    },
    "requirements":{
      "type":"object","additionalProperties":false,
      "properties":{
        "property_type":{"enum":["residential","commercial","industrial","rural","other"]},
        "monthly_consumption_kwh":{"type":"number","exclusiveMinimum":0},
        "description":{"type":"string","maxLength":2000}
      }
    },
    "recipient_ids":{"type":"array","minItems":1,"maxItems":3,"uniqueItems":true,"items":{"type":"string","format":"uuid"}}
  }
}
~~~
Recipient maximum 3 is a proposed MVP anti-spam limit, not current platform rule; validate against supplier capacity and commercial policy. Validate Brazilian UF enumeration and geographic catalog server-side, not regex alone. Category-specific required fields and upper limits to be defined in domain schema per service type; unknown/absent accepted until submission if appropriate. No contact details until approved secure identity sharing. Never accept buyer_user_id from an agent.

## MCP confirmed mutation schema
~~~json
{
  "name":"submit_request",
  "description":"Submit an existing request draft to its reviewed recipients only after trusted human approval. Does not accept a proposal or pay.",
  "inputSchema":{
    "type":"object","additionalProperties":false,
    "required":["request_id","revision","approval_id","idempotency_key"],
    "properties":{
      "request_id":{"type":"string","format":"uuid"},
      "revision":{"type":"integer","minimum":1},
      "approval_id":{"type":"string","format":"uuid"},
      "idempotency_key":{"type":"string","minLength":1,"maxLength":128}
    }
  },
  "annotations":{"readOnlyHint":false,"destructiveHint":true,"idempotentHint":true,"openWorldHint":true}
}
~~~
Annotation idempotentHint is conditional on implementing and passing same-key conformance, not a guarantee today.

## Approval binding — server canonical data
~~~json
{
  "schema_version":1,
  "actor_ref":"buyer:opaque",
  "client_ref":"host:opaque",
  "resource_ref":"request:opaque",
  "action":"submit_request",
  "revision":3,
  "recipient_refs":["company:opaque-a","company:opaque-b"],
  "data_categories":["project_city","verified_contact"],
  "policy_version":"2026-12-draft",
  "expires_at":"2026-12-04T18:05:00Z",
  "nonce":"server-generated"
}
~~~
Canonical encoding must be deterministic (choose and pin RFC 8785 or equivalent in ADR), SHA-256 digest; for payment include exact amount_minor, currency, seller/payee, order and contract version/digest. Store token hash; approval state transitions pending→approved→consumed or expired/revoked. Actor approval only via trusted UI, never by arbitrary model argument. Atomic check and consumption with mutation/outbox. Same-key successful replay returns original receipt without consuming approval again. Confirm no provider calls inside an uncommitted transaction; outbox worker handles asynchronous effect.

## Money / payment projection
~~~json
{
  "order_id":"00000000-0000-4000-8000-000000000001",
  "currency":"BRL",
  "total_minor":2500000,
  "seller_ref":"company:opaque",
  "payment_state":"pending",
  "settled_minor":0,
  "refunded_minor":0,
  "updated_at":"2026-12-04T18:00:00Z"
}
~~~
Amounts integer nonnegative, no floats, no client-controlled price. Refund <= provider-confirmed captured amount less previous refunds (and dispute/reserve policy); distinguish authorization/capture/settlement. BRL example only; no actual quoted value. Price, tax, shipping/service terms and seller of record must be explicit before approval. Provider status unknown stays pending/review.

## Evidence and response contracts
Each evidence record: source_type enum(platform_verified, supplier_reported, public_document, provider_verified), source_ref opaque, observed_at timestamp, status enum(confirmed,reported,unknown,not_applicable), optional safe description and link if public. Never mark supplier-reported as independently verified. Result envelope: schema_version, trace_id, data, next_actions (allowlisted action enum, required scope, requires_approval, capability), warnings. Strict output schema, no internal notes/PII. Error envelope as 05; rate-limit Retry-After. Security schema tests include additional fields, wrong formats, string oversize, invalid enum, missing required fields and Unicode/canonicalization.
## Protocol mapping invariants
ACP/UCP checkout schema versions must be pinned to partner docs and mapped explicitly to canonical offer/order; this schema does not claim conformance. AP2 signature/mandate verification is an independent gate; use published provider fixtures, not homemade crypto. A2A task status mirrors canonical receipt, never generates authorization. Do not expose any public pay/release tool.

