# MCP Product Visual Engine Parity — Pacote de Especificação

Especificação técnica, diagnóstico de causa raiz (RCA), registro de gaps, matriz de reuso e plano de execução para paridade visual das superfícies MCP de produtos W2–W4 (`ProductsWidget`, `ProductDetailView`, `ProductCompareView`) com o Web App/PWA (`SolarPanelVisualEngine` e templates WebP oficiais).

- **Branch isolada:** `fix/mcp-product-visual-parity`
- **SHA base:** `dd5f4d13d` (`main`)
- **Princípios obrigatórios:** `REUSE FIRST · EVIDENCE FIRST · NO FAKE PRODUCT IMAGES`

## Entregáveis

1. [01-ROOT-CAUSE-ANALYSIS.md](./01-ROOT-CAUSE-ANALYSIS.md) — Auditoria empírica do catálogo em produção (7.735 produtos ativos) e análise de causa raiz (RC-1 a RC-4)
2. [02-GAP-REGISTER.md](./02-GAP-REGISTER.md) — Registro estruturado de gaps entre backend, contratos Zod/JSON Schema, CSP e UI MCP
3. [03-COMPONENT-REUSE-MATRIX.md](./03-COMPONENT-REUSE-MATRIX.md) — Matriz de reuso entre `AB0-1-front`, `AB0-1-back` e `packages/mcp-ui` considerando isolamento de builds Docker
4. [04-SPECIFICATIONS.md](./04-SPECIFICATIONS.md) — Contrato `identity.visual`, diagnóstico `MediaUrl.diagnose`, CSP `ResourceRegistry`, componentes `ProductThumb` e `BrandIdentityBadge`
5. [05-TASKLIST.md](./05-TASKLIST.md) — Lista de tarefas executáveis e critérios de validação (Vitest, RSpec, Playwright, axe-core, budgets e gates)
