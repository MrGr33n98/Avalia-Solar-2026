# 03 — Component Reuse Matrix

Diretriz obrigatória: reutilizar código validado do repositório antes de criar novos componentes ou serviços.

## 1. Reutilização Backend

| Artefato Existente | Papel no Domínio | Como Reutilizar na W1 | Restrição |
|---|---|---|---|
| `ProductSpecifications::FilterQuery` | Filtro por família e expressões tipadas | Chamado diretamente em `ProductService#apply_search_filters` | Preservar validação estrita; não aceitar família inexistente |
| `ProductSpecifications::FacetQuery` | Agregação de facetas contextuais | Otimizado (W0) com memoização + batching e reutilizado em `get_product_facets` | Manter resposta <= 64 KiB |
| `ProductComparisonService` | Motor de comparação 2–4 produtos | Chamado diretamente em `ProductService#compare_products` | Nunca relaxar `ComparisonEvidencePolicy` |
| `ProductSpecifications::ComparisonEvidencePolicy` | Gate de elegibilidade conclusiva | Usado para preencher `comparison_eligible` sem alterações | Manter intacto |
| `Mcp::Public::Cursor` | Paginação assinada HMAC | Reutilizado com escopo `search_products_v1` | `MAX_OFFSET = 500` |
| `Mcp::Public::OutputValidator` | Bloqueio de chaves privadas e cap 64 KiB | Valida as 4 novas tools automaticamente | Não elevar `MAX_BYTES` |
| `Mcp::SearchProductsService` (legado) | Busca antiga `/api/v1/mcp/tools/` | Não usado no `/mcp` público; substituído por `Mcp::Public::ProductService` | Preservar legado sem quebrar retrocompatibilidade |

## 2. Reutilização Frontend (`packages/mcp-ui`)

| Item do Registry | Decisão para W2–W4 | Ação Necessária |
|---|---|---|
| `as-tokens`, `as-host-bridge`, `as-localization`, `evidence-card` | **Reuso direto** | Consumir via `@avalia-solar/*`; nunca duplicar CSS tokens |
| `as-intelligence-primitives` (`SDKWidgetShell`, `ASCompanyIdentityRow`, `ASNumericValue`) | **Reuso direto** | Base de todas as novas superfícies de produto |
| `as-intelligence-families` (`ScorecardExecutiveView`, `ComparisonMatrixView`) | **Reuso direto** | Adaptar props com `conclusive_rows` e `descriptive_rows` |
| `pc-product-passport` (`src/sdk/public-commerce.tsx`) | **Reuso em W3** | Ligar ao DTO `ProductDetail` de `get_product_details` |
| `pc-product-compatibility-checker`, `pc-warranty-intelligence`, `pc-alternative-brands-explorer` | **Reuso em W3/W4** | Conectar quando dados verificados/documentais existirem |
| `pc-smart-company-match` | **Reuso parcial em W5** | Respeitar `DeclaredSupplierRelationship` sem inferir oferta |
| `product-comparator` (`src/blocks/CatalogPanels.tsx`) | **Depreciar / substituir na W4** | Manter isolado no playground v1; criar matriz técnica tipada no SDK |
