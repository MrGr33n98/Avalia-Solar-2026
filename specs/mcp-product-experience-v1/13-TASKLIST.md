# 13 — Tasklist (W0/W1 Executadas e Pendências W2–W6)

## W0 — Baseline, RCA & Otimização de Produtos (Branch Atual)
- [x] Verificar `HEAD` (`e3837a596`), working tree, PRs abertos e criar branch `feat/mcp-product-experience-w0-w1`
- [x] Inventariar todos os 79 itens de `packages/ui-registry/registry.json` + 16 superfícies standalone + serviços backend
- [x] Medir endpoints ao vivo, flags de produção e executar `EXPLAIN` read-only + contagem N+1
- [x] Eliminar N+1 de `Product#as_json` (`public_company_relationships` e `serialized_product_offers`)
- [x] Reescrever `ProductsController#filters` com batching agrupado (3 queries) + preload `logo_attachment` + `Rails.cache.fetch`
- [x] Otimizar `ProductSpecifications::FacetQuery` com memoização de contexto + batching escalar
- [x] Criar migration aditiva reversível de índices PostgreSQL (`20261216190000_add_mcp_product_catalog_indexes.rb`)
- [x] Escrever teste de regressão de queries (`products_performance_regression_spec.rb`)

## W1 — Contratos & 4 Tools Públicas Read-Only (Branch Atual)
- [x] Criar `packages/mcp-ui/src/contracts/products.ts` (9 contratos + 4 envelopes) e `product-contracts.spec.ts`
- [x] Implementar `Mcp::Public::ProductSerializer` e `Mcp::Public::ProductService` (`search_products`, `get_product_details`, `compare_products`, `get_product_facets`)
- [x] Integrar em `PublicToolRegistry` (atrás de `MCP_PUBLIC_PRODUCTS_ENABLED`), `InputValidator`, `Executor`, `OutputValidator`, `Canary::Guard`, `TextSummaryFormatter`, `ModernPreviewProtocol` e `RemoteTransportController`
- [x] Publicar manifesto candidato `AB0-1-front/public/mcp-product-tools.v1.json` sem quebrar baseline v1
- [x] Criar specs RSpec (`product_service_spec.rb` e `public_products_execution_spec.rb`) e pacote completo `specs/mcp-product-experience-v1/` (17 documentos)

## Pendências Posteriores (Fora desta Branch — W2 a W6)
- [ ] Executar RSpec completo e Vitest/Playwright no CI do PR (ambiente Windows local sem PostgreSQL/gems Rails e sem `node_modules` em `packages/mcp-ui`)
- [ ] Medir latência pós-migration em staging e validar `PRODUCT_FILTER_ENGINE_V2_ENABLED=true`
- [ ] **W2:** Construir entry HTML `products.v1.html` (`<= 120 KiB` gzip) para Product Discovery e registrar `ui://avalia-solar/products/v1.html` em `ResourceRegistry`
- [ ] **W3:** Conectar `PC02 ProductPassport` ao entry `product.v1.html` com datasheets e fornecedores declarados
- [ ] **W4:** Construir `product-compare.v1.html` com modo dual (conclusivo + descritivo) substituindo o protótipo `CatalogPanels.tsx`
- [ ] **W5:** Pipeline de verificação documental (`verified` em `product_specification_evidences`), população de `ProductOffer`, RFQ autenticado e Buyer Intent
- [ ] **W6:** Homologação em ChatGPT/MCP Apps real, canary e release gradual das flags
