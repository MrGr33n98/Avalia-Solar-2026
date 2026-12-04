# Public MCP discovery and distribution — release checklist

Status: implementation candidate. No external registration, DNS changes, environment changes or production rollout performed by this PR.

## Architecture
- www: indexable HTML documentation (/mcp, /developers, /developers/mcp/tools), /llms.txt, /llms-full.txt, /mcp-server.json and /mcp-tools.json.
- API: existing OAuth-protected Streamable HTTP /mcp, existing OAuth metadata. No transport/auth change.
- Registry: root server.json is a candidate for br.com.avaliasolar/marketplace. The public copy must match.
- The JSON tool catalog documents the five baseline tools only. It is not a runtime inventory; authenticated tools/list is authoritative for exact schemas, protocol negotiation, optional flags and enabled tools. No private catalog, tokens, client IDs or buyer data in public files.
- Do not advertise experimental AI catalogs, MCP server cards, OpenAPI or verification challenge files as supported standards without a concrete client requirement and schema validation.

## Pre-release checks (read-only)
1. Run node scripts/check-mcp-discovery.mjs from repo root. Run frontend npm test -- --runInBand __tests__/seo/mcp-discovery.test.ts, typecheck, lint and build with the usual CI gates. Preserve existing MCP backend tests.
2. Validate server.json against the official schema and publisher requirements: https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/cli/commands.md
3. After staging deployment, GET all www routes and static files; expect HTTP 200 and correct media types; check HTML canonicals, robots exclusions, sitemap membership, locale and mobile rendering.
4. Confirm canonical resource and issuer using existing OAuth metadata and a real authorized client. Validate initialize, notifications/initialized, tools/list, read-only tools/call, invalid token, wrong audience/scope, quotas, origin/host and denied private tools. Check current production canary runbook and obtain GO. Do not bypass gates or expose preview tokens.
5. Inspect Cloudflare WAF/AI crawl controls and origin responses to legitimate search crawlers. Existing wildcard robots policy is deliberately unchanged, including training access. Decide any explicit training opt-out separately. Robots is not access control.
6. Verify no unapproved claims in public data, privacy/terms are reachable, and sponsored positioning is disclosed.

## External publication (owner approval)
- MCP Registry: install official mcp-publisher, validate candidate using current CLI, authenticate with DNS or HTTP for avaliasolar.com.br. Configure only the actual proof supplied by the publisher. Publish only after GO and record registry URL and response. See https://github.com/modelcontextprotocol/registry/blob/main/docs/modelcontextprotocol-io/remote-servers.mdx
- OpenAI: https://developers.openai.com/plugins/deploy/submission — verify organization and domain, complete OAuth and review requirements, submit through the authorized owner dashboard. Serve only the real challenge at the exact required host/path when issued.
- Claude: https://claude.ai/directory/manage — validate custom remote connector, prepare submission with privacy, authentication and tool examples. Directory approval is separate from Registry.
- Gemini, Copilot, Perplexity and other agents: validate each supported client, auth flow and distribution process independently; do not assume automatic registry ingestion.
- Optional directories: Smithery, Glama and PulseMCP, subject to compatibility and terms. Record submissions and actual approved listing links.

## Acceptance and rollback
- [x] Candidate manifest, public documentation, baseline catalog, links and static consistency checks in branch.
- [ ] CI green, schema validation and live HTTP smoke.
- [ ] Security/canary GO and external interoperability.
- [ ] Domain ownership verification and Registry publication.
- [ ] OpenAI and Claude directory reviews and verified listings.
- [ ] Crawler analytics and privacy-safe usage telemetry verified; no guarantees of automatic selection or search placement.

Revert the PR to remove discovery docs; follow the existing PRODUCTION_CANARY_RUNBOOK for transport rollback. Remove or update external listings separately if published. Do not change production flags through this documentation release.
