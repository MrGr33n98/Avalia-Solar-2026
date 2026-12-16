# 11 — TDD Matrix (W0 & W1)

| Suite / Arquivo | Tipo | Escopo Coberto | Comando |
|---|---|---|---|
| `AB0-1-back/spec/requests/api/v1/products_performance_regression_spec.rb` | Request Spec (W0) | Limita SQL queries (`<= 16`) em `/api/v1/products/filters` com 8 templates e elimina N+1 (`<= 18` queries) em `company_relationships` + `offers` | `bundle exec rspec spec/requests/api/v1/products_performance_regression_spec.rb` |
| `AB0-1-back/spec/services/mcp/public/product_service_spec.rb` | Service Spec (W1) | `PublicToolRegistry` gating OFF/ON, `search_products` + cursor + draft isolation, `get_product_details` (`DeclaredSupplierRelationship` vs `ProductOffer` vazio), `compare_products` (`source_reported` descritivo + política conclusiva preservada), `get_product_facets`, `OutputValidator`, `TextSummaryFormatter` | `bundle exec rspec spec/services/mcp/public/product_service_spec.rb` |
| `AB0-1-back/spec/requests/api/v1/mcp/public_products_execution_spec.rb` | Request Spec `/mcp` (W1) | `tools/call` OAuth + `Canary::Guard`, `MCP_PUBLIC_PRODUCTS_ENABLED` OFF (`-32602`) vs ON (`200`), `404` para produto `draft` | `bundle exec rspec spec/requests/api/v1/mcp/public_products_execution_spec.rb` |
| `AB0-1-back/spec/requests/api/v1/products_filtering_spec.rb` | Request Spec existente | Regressão `/api/v1/products`, `/filters`, `/brand_facets`, logo priority e ofertas | `bundle exec rspec spec/requests/api/v1/products_filtering_spec.rb` |
| `AB0-1-back/spec/requests/api/v1/product_comparison_spec.rb` | Request Spec existente | Integridade `ProductComparisonService` e `ComparisonEvidencePolicy` | `bundle exec rspec spec/requests/api/v1/product_comparison_spec.rb` |
| `packages/mcp-ui/tests/unit/product-contracts.spec.ts` | Unit Spec Zod (W1) | Valida os 4 envelopes e 9 DTOs de produto, nulos preservados, `source_reported` e `ranking_eligible=false` | `npx vitest run tests/unit/product-contracts.spec.ts` |
| `packages/ui-registry/tests/validate.test.mjs` | Node Test | Integridade dos 79 itens em `registry.json` | `node scripts/validate.mjs && node --test tests/validate.test.mjs` |
