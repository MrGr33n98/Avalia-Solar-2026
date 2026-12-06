# Agent protocols, MCP tool contracts and distribution
## Host matrix (verified documentation, not account eligibility)
| Channel | Integration route | Gate |
|---|---|---|
| ChatGPT | Apps/plugins MCP + structured commerce APIs/ACP where approved; hosted handoff | app review, policies, eligible category/geography, commerce partner approval; services not assumed eligible |
| Claude | Remote MCP custom connector OAuth + tools; MCP Apps where supported | tenant settings and permissions; user approval and fallback |
| Gemini / Google AI Mode | UCP capability/merchant onboarding; AP2 where supported, Google PSP handler | merchant/category/country acceptance; not generic solar services by default |
| Muse (Meta) | Meta Model API tool/function calling in our own or partner agent | model API access; native Meta AI directory/checkout NOT confirmed |
| Copilot Studio | MCP/custom connector | preview/tenant/admin policy; not all consumer Copilot surfaces |
| Other agents | REST/OpenAPI + MCP, A2A when justified | conformance, agreements, sandbox, explicit capability |
| Perplexity/others | public discovery + hosted link; explore partner API | no native marketplace claim |

## Boundary
Existing public tools remain read-only. Proposed /mcp/commerce resource with distinct audience, scopes and allowlist; no private/admin registry reuse. OAuth authorization code PKCE S256, exact resource, token rotation, subject binding; metadata and dynamic registration only if provider requires and security permits. Host identity is not user identity. Provider capabilities cached with TTL/version, deny if absent. MCP annotations accurately describe side-effects, not authorization.

| MCP tool (proposed) | Inputs | Result | Risk |
|---|---|---|---|
| find_service_offers | category, geo, requirements | offers, evidence | read |
| get_service_offer | offer_id | details + freshness | read |
| create_request_draft | requirements, recipient_ids, idempotency_key | draft/revision | reversible write |
| get_request | request_id | state + next actions | private read |
| preview_request_submission | request_id, revision | approval URL | preview |
| submit_request | request_id, revision, approval_id, key | receipt | confirmed write |
| list_my_proposals | request_id,cursor | published proposals | private read |
| compare_my_proposals | ids | facts + evidence | read |
| preview_proposal_change | id, version, reason | approval challenge | preview |
| request_proposal_change | id, version, reason, approval_id,key | receipt | confirmed write |
| list_meeting_slots | proposal_id, range, tz | slots | read |
| book_meeting | slot_id, approval_id,key | receipt | confirmed write |
| preview_proposal_selection | id, version | approval + impact | preview |
| select_proposal | id, version, approval_id,key | receipt | confirmed write |
| get_contract | id | safe terms + state | private read |
| open_contract_signing | id, approval_id,key | hosted link | confirmed write |
| get_order | id | amount + state | private read |
| preview_checkout | id, revision | price/payee + approval | preview |
| open_checkout | order_id, approval_id,key | hosted checkout only | financial; F4 gate |
| get_payment_status | attempt_id | PSP verified state | read |
| get_project_status | id | milestones + evidence | read |
| request_cancellation / request_refund | id, reason, approval_id,key | case | confirmed write |
| get_support_case | id | safe case | read |

All schemas strict additionalProperties:false, max lengths, enums, canonical IDs, locale allowlist; output structuredContent with schema version, trace and evidence; UI resource only if host support negotiated. Tool results must not contain instruction-like untrusted HTML. No tool accepts arbitrary tenant/user ID, raw payment credentials, arbitrary URL or approval override. Example submit schema: required request_id string UUID, revision integer >=1, approval_id UUID, idempotency_key string 1..128. Bind readOnlyHint:false, destructiveHint:true for external commitments (conservative), idempotentHint:true only proven same-key behavior, openWorldHint:true when external recipient/PSP. Do not expose sign/payout/finalize money as silent tools. If host does not permit write, return discovery/hosted handoff with explanation.

## ACP / UCP / AP2 / A2A
ACP product discovery and checkout adapters for eligible fixed-price goods or explicitly approved categories, map to canonical order; no fake SKU for customized installation. UCP discovery profile and capability/checkout mapping per pinned spec; publish well-known only after exact version and partner validation. AP2 signed mandates bound to checkout state, currency, amount, merchant, expiry, nonce; verify signatures/replay/issuer and PSP support. A2A optional agent-to-agent requests/status, not authorization. Version and compatibility matrix, conformance suite with real sandboxes; never infer host distribution from schema publication.
## Distribution
Public site structured data Organization/Service/Product only accurate fields, canonical URLs, crawlable catalog, no PII; agent registry/app submission, verified domain, docs and privacy URL. MCP auth metadata and health checks; separate sandbox endpoint. Locales PT-BR/EN/ES/PT-PT/ZH-CN per current stack, country capability independent. Hosted links short-lived, opaque, allowlisted exact origins and no open redirect. See sources.

