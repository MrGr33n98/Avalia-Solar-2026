# MCP Product Experience v1 — Spec Pack (W0/W1)

Pacote Spec-Driven de arquitetura, governança, contratos, performance baseline e execução incremental da experiência pública de produtos no servidor MCP do Avalia Solar (`POST /mcp`).

- **Branch:** `feat/mcp-product-experience-w0-w1`
- **SHA de referência:** `e3837a596`
- **Escopo atual:** W0 (Performance RCA & Baseline + Inventário 79 itens) e W1 (4 tools públicas read-only + contratos Zod/JSON Schema + testes).

## Índice de Entregáveis

1. [00-VERIFIED-AS-IS-INVENTORY.md](./00-VERIFIED-AS-IS-INVENTORY.md) — Inventário verificado dos 79 itens do registry + 16 superfícies standalone + backend/web
2. [01-ROOT-CAUSE-ANALYSIS.md](./01-ROOT-CAUSE-ANALYSIS.md) — RCA de performance (`EXPLAIN` PostgreSQL, N+1 em `Product#as_json`, timeout 21s+ em `/products/filters`) e governança
3. [02-GAP-MATRIX.md](./02-GAP-MATRIX.md) — Matriz consolidada de gaps AS-IS vs TO-BE
4. [03-COMPONENT-REUSE-MATRIX.md](./03-COMPONENT-REUSE-MATRIX.md) — Plano de reutilização de componentes UI e serviços backend
5. [04-PRD.md](./04-PRD.md) — Requisitos de produto para W1–W4 e critérios de aceite
6. [05-DDD-ARCHITECTURE.md](./05-DDD-ARCHITECTURE.md) — Contextos delimitados, invariantes e separação de entidades
7. [06-MCP-TOOL-CONTRACTS.md](./06-MCP-TOOL-CONTRACTS.md) — Contratos das 4 tools públicas W1 (`search_products`, `get_product_details`, `compare_products`, `get_product_facets`)
8. [07-EVIDENCE-GOVERNANCE-ADR.md](./07-EVIDENCE-GOVERNANCE-ADR.md) — ADR de governança de evidências (`source_reported` vs `verified`)
9. [08-SUPPLIER-SEMANTICS-ADR.md](./08-SUPPLIER-SEMANTICS-ADR.md) — ADR de vínculos cadastrais (`company_products` / `Product#company`) vs `ProductOffer`
10. [09-UI-UX-GEOMETRY-SPEC.md](./09-UI-UX-GEOMETRY-SPEC.md) — Geometria compacta host-first, breakpoints `280–1120px` e catálogo de estados
11. [10-STATE-MACHINES.md](./10-STATE-MACHINES.md) — Máquinas de estado de descoberta, ficha, comparador e fallback
12. [11-TDD-MATRIX.md](./11-TDD-MATRIX.md) — Matriz de testes unitários, request specs, regressão N+1 e contratos Zod
13. [12-PERFORMANCE-BASELINE.md](./12-PERFORMANCE-BASELINE.md) — Medições reais de produção, SQL counts e budgets de bundle
14. [13-TASKLIST.md](./13-TASKLIST.md) — Checklist W0/W1 concluído e pendências W2–W6
15. [14-RELEASE-GATES.md](./14-RELEASE-GATES.md) — Critérios de aprovação de merge, staging canary e produção
16. [15-EGM-REVIEW.md](./15-EGM-REVIEW.md) — Revisão de engenharia, governança e risco
17. [16-EGM-DRIFT-REPORT.md](./16-EGM-DRIFT-REPORT.md) — Divergências identificadas entre documentação MVP anterior e runtime efetivo
