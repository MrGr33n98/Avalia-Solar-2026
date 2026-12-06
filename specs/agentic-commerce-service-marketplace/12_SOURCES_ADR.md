# Evidence register and decision log
Audit date 2026-12-04. Internal baseline commit 0f6dd92fbe51d9a7d3d0cda530c9f8d8720d9ef6. Source links below; external docs may evolve; recheck at implementation.

## Repository evidence
- [Public executor](https://github.com/MrGr33n98/Avalia-Solar-2026/blob/0f6dd92fbe51d9a7d3d0cda530c9f8d8720d9ef6/AB0-1-back/app/services/mcp/public/executor.rb) — 12 allowed directory tools.
- [Public registry](https://github.com/MrGr33n98/Avalia-Solar-2026/blob/0f6dd92fbe51d9a7d3d0cda530c9f8d8720d9ef6/AB0-1-back/app/services/mcp/public_tool_registry.rb) — read-only annotations.
- [Routes](https://github.com/MrGr33n98/Avalia-Solar-2026/blob/0f6dd92fbe51d9a7d3d0cda530c9f8d8720d9ef6/AB0-1-back/config/routes.rb#L535-L538) — payment endpoints.
- [PaymentsController](https://github.com/MrGr33n98/Avalia-Solar-2026/blob/0f6dd92fbe51d9a7d3d0cda530c9f8d8720d9ef6/AB0-1-back/app/controllers/api/v1/payments_controller.rb) — mock and local release.
- [Proposal controller](https://github.com/MrGr33n98/Avalia-Solar-2026/blob/0f6dd92fbe51d9a7d3d0cda530c9f8d8720d9ef6/AB0-1-back/app/controllers/api/v1/marketplace_proposals_controller.rb) — auth, scope, compare/meetings.
- [Decision service](https://github.com/MrGr33n98/Avalia-Solar-2026/blob/0f6dd92fbe51d9a7d3d0cda530c9f8d8720d9ef6/AB0-1-back/app/services/marketplace/proposal_decision_service.rb) — locks, version, project.
- [Proposal version](https://github.com/MrGr33n98/Avalia-Solar-2026/blob/0f6dd92fbe51d9a7d3d0cda530c9f8d8720d9ef6/AB0-1-back/app/models/marketplace_proposal_version.rb) — publication validation.
- [Storefront status](https://github.com/MrGr33n98/Avalia-Solar-2026/blob/0f6dd92fbe51d9a7d3d0cda530c9f8d8720d9ef6/specs/026-agentic-storefront/IMPLEMENTATION_STATUS.md) — historic pending gates.
- docs/mcp/C2_OAUTH_TOKEN_CONTRACT.md; docs/proposals/current-contract.md; docs/process-maps/avalia-solar-bpmn-analysis.md — supporting docs; not runtime proof.

## External primary references
- OpenAI [commerce overview](https://developers.openai.com/commerce/guides/overview), [build plugin](https://developers.openai.com/commerce/guides/build-a-plugin), [checkout policy/reference](https://developers.openai.com/plugins/build/monetization), [UI policy](https://developers.openai.com/plugins/build/chatgpt-ui), [ACP checkout](https://agentic-commerce-protocol.com/docs/commerce/specs/checkout), [delegated payment](https://agentic-commerce-protocol.com/docs/commerce/specs/payment). Category and approval restrictions mean native solar services checkout NOT confirmed.
- Google [UCP guide](https://developers.google.com/merchant/ucp), [FAQ](https://developers.google.com/merchant/ucp/faq), [AP2/UCP example](https://codelabs.developers.google.com/next26/adk-agent-commerce?hl=en). Merchant eligibility separate.
- Anthropic [remote MCP connector](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), [MCP Apps](https://claude.com/resources/articles/interactive-tools-in-claude).
- Meta [Model API](https://dev.meta.ai/docs/overview), [tool calling](https://dev.meta.ai/docs/cookbook/tool-function-calling?project_id=29035399122726954&team_id=1741581793652561). Model API tools not proof of Meta AI consumer app checkout.
- Microsoft [Copilot Studio MCP](https://learn.microsoft.com/en-us/microsoft-copilot-studio/guidance/extend-with-model-context-protocol), [add MCP preview](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/tools-add-mcp-server).
- Stripe [Connect Brazil](https://stripe.com/br/connect), [pricing](https://stripe.com/br/connect/pricing). No actual account eligibility or provider agreement verified.
- Brazil [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm), [Decree 7.962/2013](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm). CDC/MP 2.200-2 and engineering obligations require counsel verification; no legal approval assumed.

## Decisions (proposed, not signed)
ADR-01 one Rails domain core vs microservices: reuse and reduce drift; revisit on measured load.
ADR-02 separate public read from buyer write: prevent privilege escalation; resource/scopes independent.
ADR-03 MVP RFQ then proposal; no instant solar price or checkout until verified.
ADR-04 selection != signature != settlement != fulfillment; preserve existing user-visible behavior through adapter.
ADR-05 PSP hosted, no custody and no autonomous payout; legal/financial approval gate.
ADR-06 trusted review/approval even when host provides approval; digest and idempotency server side.
ADR-07 host-specific capability negotiation; no claim of universal availability.
ADR-08 no paid lead sale or ranking bias; fee model optional after governance.
ADR-09 Brazil first, currency/country separate, international gated.
ADR-10 documentation branch only, no new dependencies, migrations, production changes or claims of implementation.

