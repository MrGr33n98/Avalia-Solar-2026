# Tasklist — MCP Product Visual Engine Parity

## Fase 1 — Documentação e Contratos
- [x] Auditar catálogo produtivo (`7.735` produtos ativos, `7.732` templates relativos, `3` fotos oficiais, `7.509` logos de marca).
- [x] Confirmar `HTTP 200` dos WebPs em `https://www.avaliasolar.com.br/product-templates/solar-panel/`.
- [x] Criar `01-ROOT-CAUSE-ANALYSIS.md`, `02-GAP-REGISTER.md`, `03-COMPONENT-REUSE-MATRIX.md`, `04-SPECIFICATIONS.md` e `05-TASKLIST.md`.

## Fase 2 — Backend (`AB0-1-back`)
- [x] Implementar `MediaUrl.diagnose` e `MediaUrl.official_allowed` preservando `MediaUrl.allowed` sem relaxamento de segurança.
- [x] Criar `Mcp::Public::ProductVisualResolver` com paridade estrita ao `SolarPanelVisualEngine`.
- [x] Atualizar `Mcp::Public::ProductSerializer` (`identity` + `detail#image_urls` + `serialize_brand`).
- [x] Atualizar `Mcp::Ui::ResourceRegistry#public_logo_resource_domains` (e spec correspondente) para garantir `www.avaliasolar.com.br` e `api.avaliasolar.com.br` no CSP.
- [x] Criar e atualizar RSpecs cobrindo foto oficial, nulo, URL inválida, origem bloqueada, template DB, fallback por regra, família desconhecida, logo disponível/ausente.

## Fase 3 — MCP UI (`packages/mcp-ui`)
- [x] Atualizar `ProductIdentitySchema` com `ProductVisualSchema` opcional em `contracts/products.ts`.
- [x] Criar `src/visual/solar-panel-visual-engine.ts` como adaptador client-side com os 8 templates WebP.
- [x] Atualizar `ProductThumb.tsx` com cadeia Oficial → 404 Fallback → Ilustrativa explícita → Neutro.
- [x] Criar `BrandIdentityBadge.tsx` e integrar em `ProductsWidget.tsx`, `ProductDetailView.tsx` e `ProductCompareView.tsx`.
- [x] Atualizar CSS compartilhado (`widgets-v1.css`) para light/dark contrast-safe e responsividade `280–1120px`.
- [x] Enriquecer `product-fixtures.ts` cobrindo visualização ilustrativa explícita e fallback determinístico.

## Fase 4 — Testes e Evidências
- [x] Criar testes de paridade (`scripts/visual-parity.test.mjs`) + Vitest (`product-visual-parity.spec.tsx`) incluindo cenários de HTTP 404, URL inválida, logo presente/ausente e integração W2–W4.
- [x] Expandir E2E Playwright (`product-widgets.spec.ts`) validando renderização de imagem oficial, fallback HTTP 404, logo de marca, breakpoints `280–1120px`, `light`/`dark`, `axe-core` WCAG AA e zero overflow horizontal.
- [x] Rodar `npm run verify`, `npx playwright test`, `ruby -c` nos arquivos Ruby.
- [ ] Aguardar execução completa de CI/RSpec no PR da branch `fix/mcp-product-visual-parity`.
- [ ] Manter deploy/merge/flags produtivas bloqueados até homologação explícita.
