# 14 — Release Gates & Critérios GO/NO-GO

## Gates Obrigatórios Antes de Merge (PR `feat/mcp-product-experience-w0-w1`)
1. `CI — Web & Backend (Quality & Tests)`: RuboCop, Brakeman, Gitleaks e suíte RSpec completa (`products_performance_regression_spec.rb`, `products_filtering_spec.rb`, `product_comparison_spec.rb`, `public_tool_registry_spec.rb`, `product_service_spec.rb`, `public_products_execution_spec.rb`) **verdes**.
2. `MCP Remote — Transport Contract Gate`: `npm ci && npm run verify` em `packages/mcp-ui` (TypeScript + Vitest incluindo `product-contracts.spec.ts` + build budget), `packages/ui-registry` (`validate` + tests) e specs `/mcp` **verdes**.
3. `mcp-discovery.test.ts` e `validate-docs-pr.sh` **verdes**.

## Gates Obrigatórios Antes de Ligar Flags em Staging/Produção
- Nenhuma flag (`MCP_PUBLIC_PRODUCTS_ENABLED`, `PRODUCT_FILTER_ENGINE_V2_ENABLED`, `MCP_BRAND_PROFILE_CATALOG_ENABLED`, `MCP_PUBLIC_SDK_V2_ENABLED`) deve ser ligada em produção neste PR.
- Para ativar em staging:
  1. Rodar `rails db:migrate` em staging para aplicar índices concorrentes.
  2. Validar `GET /api/v1/products/filters` e `?product_type=solar.painel` com `p95 <= 600 ms` e payload `< 64 KiB`.
  3. Validar `tools/list` e `tools/call` em staging com `MCP_PUBLIC_PRODUCTS_ENABLED=false` (bloqueado) e `=true` (200 OK com dados reais e zero rascunhos).
  4. Executar `POST /mcp` com token OAuth canary validando rollback imediato (`ENV = 'false'`).
