# 01 — Root Cause Analysis (Performance W0 & Governança de Catálogo)

## 1. Resumo dos Gargalos Comprovados

Medições diretas na API pública (`api.avaliasolar.com.br`) e inspeção read-only via `EXPLAIN` e instrumentação `sql.active_record` em `ab0-backend` (SHA `e3837a596`, `15.195` produtos totais, `7.735` ativos, `71.582` `product_specifications`, `54` `SpecTemplate.filterable`):

### RCA-01 — Timeout (`HTTP 000` após `21.057 ms`) em `GET /api/v1/products/filters`
- **Causa raiz 1 (Loop O(T) de agregação SQL):** Quando `PRODUCT_FILTER_ENGINE_V2_ENABLED` não está ativa (estado atual em produção) ou sem `product_type`, `ProductsController#filters` iterava pelos `54` `SpecTemplate.filterable` executando 1 a 3 queries por template (`ProductSpecification.joins(:product).where(...)`), gerando **80 a 110+ consultas**, cada uma com `Seq Scan on products` (custo `3045.94`, `EXPLAIN` comprovado) + `Bitmap Heap Scan on product_specifications`.
- **Causa raiz 2 (N+1 de ActiveStorage em `product_companies_payload`):** `product_companies_payload` chamava `company.logo_url` para cada empresa retornada sem `.preload(logo_attachment: :blob)`.
- **Causa raiz 3 (Duas varreduras de preço + ausência total de cache):** `minimum(:price)` e `maximum(:price)` executavam 2 scans sem índice, sem `Rails.cache.fetch`.
- **Correção aplicada (W0):**
  - Substituição do loop de 54+ queries por **3 queries agrupadas** (`batched_string_spec_options`, `batched_boolean_spec_options`, `batched_numeric_spec_options`).
  - Adição de `.preload(logo_attachment: :blob)` em `product_companies_payload`.
  - Consolidação de `MIN(price), MAX(price)` em uma única query `pick(...)`.
  - Cache `Rails.cache.fetch(..., expires_in: 5.minutes)` chaveado por `updated_at` e `count` ativos.

### RCA-02 — N+1 SQL em `Product#as_json` (`GET /api/v1/products` e `/products/:id`)
- **Evidência:** A serialização de **10 produtos** (`per_page=10&include_specs=true`) disparava **22 consultas SQL** (`103,56 ms` em Ruby/SQL local de serialização; **`2.298 ms` ponta-a-ponta** sem `include_specs` e `1.330 ms` com `include_specs` em produção).
- **Causa:** `Product#public_company_relationships` executava `company_products.visible.where(authorized: true).joins(:company)...` e `Product#serialized_product_offers` executava `relationship.product_offers.visible`, **invalidando o `.preload(:company_products => :product_offers)`** feito no controller e disparando N+1 queries por produto.
- **Correção aplicada (W0):** Filtragem em memória quando `company_products.loaded?` e `product_offers.loaded?`, além de preload completo em `ProductsController#index` e `#set_product`.

### RCA-03 — Explosão O(T²) em `ProductSpecifications::FacetQuery`
- **Causa:** `FacetQuery.call` reexecutava `FilterQuery.call(scope, family:, filters: selected.except(template.key))` para **cada um dos até 100 templates** e fazia 2–3 queries por template, mesmo quando `selected.except(template.key)` resultava no exato mesmo recorte para 95%+ dos templates.
- **Correção aplicada (W0):** Memoização de `context_cache` por assinatura ordenada de filtros (`selected.except(k)`) + batching agrupado por `spec_template_id` para todos os tipos escalares (`decimal`, `integer`, `enum`, `string`, `boolean`).

### RCA-04 — Planos PostgreSQL sem Índices Compostos/Parciais
- **Evidências `EXPLAIN` em `ab0-backend`:**
  1. `index_default_sort`: `Parallel Seq Scan on products` + `Incremental Sort` (custo `23459..23485`) por ausência de índice parcial `(featured DESC, created_at DESC, id DESC) WHERE status = 'active'`.
  2. `filter_query_numeric`: `Index Scan` apenas por `spec_template_id` com filtro em heap `value_number >= 500` (custo `1208`) por ausência de índice composto `(spec_template_id, value_number)`.
  3. `brand_facets`: `Seq Scan on products` (custo `3045..3240`) por ausência de índice parcial `(brand_id) WHERE status = 'active' AND brand_id IS NOT NULL`.
- **Correção aplicada (W0):** Migration aditiva reversível [20261216190000_add_mcp_product_catalog_indexes.rb](../../AB0-1-back/db/migrate/20261216190000_add_mcp_product_catalog_indexes.rb) com `algorithm: :concurrently` (PostgreSQL).

### RCA-05 — Comparações Numéricas Bloqueadas por Ausência de Evidências `verified`
- **Evidência:** `41.475` linhas em `product_specification_evidences` estão **100% em `source_reported` (0 `verified`)**. Como `ProductComparisonService` e `ComparisonEvidencePolicy` exigem `current_verified?`, toda comparação retorna `comparisons: []` e `conditions_unverified`.
- **Solução W1:** Preservar `comparison_evidence_policy.rb` intacta para comparação conclusiva e expor `descriptive_rows` no MCP identificando explicitamente `verification_status: 'source_reported'` e `ranking_eligible: false`.

### RCA-06 — Ofertas Comerciais Zeradas (`ProductOffer = 0`)
- **Solução W1:** Separar `DeclaredSupplierRelationship` (de `company_products` / `Product#company`) de `CommercialOffer` (`availability: 'unknown'`, `price: nil`, `stock: nil`), proibindo inferência comercial.
