# Product Intelligence V2 — implementation ledger

Base: 9d3387a460522d79b8af659d5739fb52d0644018

## Phase 1
- [x] Branch created
- [x] Inspect Product, SpecTemplate, ProductSpecification, UpsertService and ProductsController
- [x] Implement gated server-side numeric, categorical and boolean filters before pagination
- [ ] Run service and request tests
- [ ] Verify family inference: current products have no explicit family column; family is inferred from assigned templates, not from category names.
- [ ] Range and multienum storage and validation
- [ ] Contextual facets and technical sorting
- [ ] ENF parity and expanded taxonomy
- [ ] Dynamic web and PWA renderer, URL persistence, five locales
- [ ] Admin, CLI, MCP, analytics, SEO
- [ ] Performance, staging and release gates

## Contract (initial slice)
GET /api/v1/products?product_type=solar.inversor&specs[potencia_kw][min]=5&specs[potencia_kw][max]=15

Feature flag PRODUCT_FILTER_ENGINE_V2_ENABLED defaults off. Numeric min/max/eq, categorical in[], boolean eq. AND across keys. Unknown attributes and invalid values return 422. Missing values never match an explicit filter. Existing response shape preserved. No migration or production activation in this slice.
