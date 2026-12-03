# US Market MVP — gated directory increment

Base: main / 4b9603fe0e9910384b9466e2c132e2e509f6c5ae.
Goal: BR remains unchanged, US is a distinct commercial market (USD / en-US), not a translated BR catalog.

## Implemented in this increment (validation pending)
- [x] 50 states + DC; US-XX subdivision codes.
- [x] Separate company presence with evidence URL and draft/published/suspended status.
- [x] Public read-only US configuration and directory APIs, no-store, no BR fallback.
- [x] Compact country control beside BR home heading, separate US preview route and filters.
- [x] ActiveAdmin presence management under existing admin authentication/Pundit.
- [x] SEO off; paid ads, billing and automatic translations not enabled.
- [x] Initial RSpec coverage and OpenAPI contract.

## Confirmed gaps from main
Company validates Brazilian locations and coverage normalizer; company query uses BR geography; legacy homepage uses BR caches and banners. LocalizedContent already exists and must be extended rather than replaced. Existing locale en is not a market identifier.

## Remaining release gates
- [ ] Run migration on PostgreSQL and regenerate db/schema.rb; validate rollback and CI.
- [ ] Test RBAC, public visibility, draft/suspended isolation, negative cross-market requests and mobile widths 320/390/768.
- [ ] Import versioned US Census states/counties/localities with source IDs, checksums, aliases and hierarchy validation. Current city filter matches curated text, not a complete city registry.
- [ ] Establish global company identity and separate US legal entity creation without BR validation bypass. Current preview references existing Company records; it does not support creating US-only companies yet.
- [ ] Add per-market products/services, categories, profiles, favorites, compare, reviews and regional verification; update all existing APIs/search indexes/cache/SSR/PWA and avoid leaking BR contact/reputation.
- [ ] Reuse LocalizedContent for reviewed en-US copy; translate the whole shell, navigation and errors, preserve original reviews and technical units; no paid generation by default.
- [ ] Implement market-targeted ad placements (home hero, featured, category, search) and eligibility, review, reporting and transparent Sponsored labels. No paid delivery until separate approval.
- [ ] Add market-scoped CLI/MCP contracts, dry-run, admin audit trail, approval and analytics.
- [ ] Curate real US businesses with permission and documented evidence; no synthetic records.
- [ ] Legal/privacy review; billing, paid campaigns and SEO have separate approval gates.
- [ ] End-to-end staging acceptance and rollback drill.

## Staging only (all flags default off)
Run backend migration first. Then configure US_MARKET_DIRECTORY_ENABLED=true on Rails and US_MARKET_PREVIEW_ENABLED=true on Next server, with NEXT_PUBLIC_US_MARKET_PREVIEW_ENABLED=true at frontend build. Verify /markets/us responds only on public host and never on CRM/app; ensure API disabled returns 404 and no fallback. Do not set these flags in production before approvals. Disable all three to hide preview. Keep additive data until rollback is reviewed.

## Tests to run
- Rails: bundle exec rspec spec/services/markets/us_directory_spec.rb spec/requests/api/v1/us_market_spec.rb
- Next: npm run typecheck; npm test -- --runInBand; npm run build
- Smoke legacy BR Home, ads, sitemap, auth, US preview and public-host firewall.
- Contract: openapi.yaml (preview contract only).

## Multi-domain follow-up
See [multi-domain.md](multi-domain.md) for the gated origin registry, host routing, isolated shell, proxy template and staging checks. Mission Control reader and R3 typed draft/create/update adapters added; CI approval pending. No new domain has been registered or configured in production.

## Native US catalog increment
The directory now supports native businesses without creating BR Company rows: business_name and stable business_slug identify native entries, with an optional company_id for a linked global business. The unreleased preview API returns the directory entry ID in `id` and nullable global `company_id`. This is not yet full US SaaS onboarding or a global identity merge system. Rollback must preserve native data; the second migration refuses destructive rollback if native entries exist. ActiveAdmin and typed R3 operations are extended; no real business records were created.
