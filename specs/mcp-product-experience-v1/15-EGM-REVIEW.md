# 15 — Engineering & Governance Review (EGM Review)

## Pontos Auditados
- **Segurança & Isolamento de Drafts:** `ProductService` utiliza `Product.active_status` combinada com `company_id IS NULL OR company_id IN (Company.active_status)` — idêntico a `ProductComparisonService#load_products`. Produtos `draft`, `archived`, `disabled` ou vinculados a empresas inativas retornam `404` (`ProductService::NotFound`).
- **Integridade de Evidências:** `ComparisonEvidencePolicy` e `ProductComparisonService` não foram enfraquecidos; `conclusive_rows` permanece vazio quando evidências estão apenas em `source_reported`. Nenhuma promoção automática ocorre.
- **Privacidade & Contrato:** `OutputValidator` continua aplicando lista de `PRIVATE_KEYS` e cap de `65.536` bytes. Nenhuma mutação ou tool administrativa entra em `PublicToolRegistry`.
- **Semântica Comercial:** `ProductOffer` vazio garante `commercial_offer.price = nil`, `availability = 'unknown'` e `declaration_only = true` para `company_products` e `Product#company`.
- **Rollout Seguro:** As 4 tools de produtos ficam protegidas atrás de `MCP_PUBLIC_PRODUCTS_ENABLED` (default `false`), mantendo intacto o comportamento atual de produção (`5` tools) até aprovação dos gates de CI e staging.

## Riscos Residuais
1. Ambiente Windows local não executa RSpec nem `vitest`/`tsc` em `packages/mcp-ui` (sem PostgreSQL/bundler gems e sem `node_modules` instalados nesse subpacote); a execução integral dessas suítes depende do GitHub Actions no PR aberto.
2. `EXPLAIN ANALYZE` pós-otimização de `/products/filters` e dos índices da migration só poderá ser medido após execução da migration e deploy em staging populado ou CI PostgreSQL.
3. Sem curadoria documental para `verified`, `compare_products` operará em modo `estritamente descritivo` (`conclusive_rows = []`).
