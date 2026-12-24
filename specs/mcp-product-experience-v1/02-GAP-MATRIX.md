# 02 — Gap Matrix (AS-IS vs TO-BE)

| ID | Domínio | Estado AS-IS (`e3837a596`) | Gap Identificado | Alvo W1 (Entregue/Planejado) | Alvo W2–W6 |
|---|---|---|---|---|---|
| GAP-01 | Conector MCP Público | `PublicToolRegistry` expõe 5 tools (empresas/categorias); `search_products` só no dispatcher legado | Zero tools de produtos no servidor `/mcp` | 4 tools públicas read-only atrás de `MCP_PUBLIC_PRODUCTS_ENABLED` | Ativação em staging após gates |
| GAP-02 | Contratos Zod/JSON Schema | `ProductComparator` aceita `{id, name, category, summary}` | Sem família, unidades, evidência ou oferta | `packages/mcp-ui/src/contracts/products.ts` com 9 tipos + paridade Rails | Binding nos widgets W2–W4 |
| GAP-03 | Performance API Produtos | `/products/filters` timeout (`21s+`); `/products` `2,29s`; N+1 em `as_json` | Inviável para latência p95 ≤ 600ms do MCP | Queries agrupadas + preload + cache + índices SQL | Benchmark staging com dados |
| GAP-04 | Flag Filtros Técnicos | `PRODUCT_FILTER_ENGINE_V2_ENABLED` ausente (`503`) | Filtro técnico inacessível em prod | Runbook de ativação controlada pós-W0 | Validação OFF/ON em staging |
| GAP-05 | Evidências Técnicas | `41.475` `source_reported`, `0` `verified` | Comparador conclusivo vazio | Matriz dual (`conclusive_rows` + `descriptive_rows`) | Curadoria documental para `verified` |
| GAP-06 | Ofertas e Fornecedores | `ProductOffer = 0`; `CompanyProduct` usado como vínculo | Risco de confundir dono de catálogo com distribuidor | `DeclaredSupplierRelationship` explícito (`declaration_only: true`) | Ofertas verificadas W5 |
| GAP-07 | Superfícies UI Produtos | `pc-product-passport` etc. existem em SDK v2 sem entry HTML nem tool | Sem UI renderizável para produtos no ChatGPT | Especificação geométrica e reutilização pronta | Entrypoints HTML W2–W4 (<= 120 KiB gzip) |
| GAP-08 | Taxonomia | Proposta externa usava `solar_panel` | Banco usa `solar.painel`, `solar.inversor`, `solar.bateria`, `ev.*` | Alinhado 100% às 6 chaves reais do banco | Manter `SpecTemplate` como fonte única |
