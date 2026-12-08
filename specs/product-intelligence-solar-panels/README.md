# Solar panel discovery & comparison — first delivery slice

Status: draft; not released. Base: abb832b4ef90043a7be8aa445ff46ebf2ce0cbcd.

## Reuse
- Product, SpecTemplate, ProductSpecification, FilterQuery, FacetQuery and the existing product comparison endpoint remain the sources of truth.
- Existing ProductCard, Radix Dialog, Button, BannerSlot, BannerContainer and compare_page_top inventory are reused. The banner is displayed above the comparison title and disclosed; no paid placement changes technical ordering.
- Catalog selection supports 2–4 products and a responsive dialog. Rows with unverified conditions are descriptive only. The differences mode excludes those rows.
- Technical filter pilot is restricted to solar.painel, using the existing server-side scalar filter contract and URL serialization. Range-valued product attributes and multienum are NOT implemented here.

## Flags (off by default)
- NEXT_PUBLIC_PRODUCT_COMPARISON_MODAL_V1=true (frontend)
- NEXT_PUBLIC_SOLAR_PANEL_FILTER_V2=true (frontend)
- PRODUCT_FILTER_ENGINE_V2_ENABLED=true (backend, existing)

Validate in staging before enabling. Do not activate flags or publish external data from this PR.

## Remaining gates / tasklist
- [ ] Approve source licenses and rights for data, images and documents.
- [ ] Reconcile manufacturer, brand, supplier, family and variants; quarantine malformed table rows.
- [ ] Approve typed range/multienum persistence, measurement conditions and attribute lineage; do not remove comparison evidence gate.
- [ ] Implement range overlap and multi-select operators, contextual counts, technical sorting and SSR parity.
- [ ] Complete comparison UX: images, product alternatives, priority selector, warranty milestones, sources, save/share, sticky identity, supplier discovery, RFQ and validated intent attribution.
- [ ] Reconcile event names and consent policy with existing registry; no purchase inference.
- [ ] Verify banner delivery, targeting, geometry, carousel and impression attribution on both viewports.
- [ ] Translate all new strings, test accessibility and responsive behavior.
- [ ] Execute focused Jest/RSpec, typecheck, full CI, browser E2E and representative load tests.
- [ ] Confirm deployed SHA, flags, inventory, staging and rollback before production.

No external data imported, no migrations applied, no flags enabled, no production changes. Tests added but not executed by this connector session.


## Specification pack (proposed)
- [PRD](PRD.md) — objectives, scope, personas, waves, KPIs and release gates.
- [Requirements](REQUIREMENTS.md) — RF-01–17 and RNF-01–12, acceptance criteria.
- [User journeys](USER-JOURNEYS.md) — J01–J07, responsive UX and interaction states.
- [Architecture and contracts](ARCHITECTURE-CONTRACTS.md) — DDD, logical schema, APIs, events, ingestion and rollout.
- [TDD matrix](TDD-MATRIX.md) — T01–T33, test levels and evidence.
- [Tasklist](TASKLIST.md) — 35 work items, dependency order, proposed owners, acceptance and tests.

Documentation only; all future work remains pending until its evidence and approval are recorded. Proposed targets, entity names and contracts are not production measurements or implemented capabilities.
