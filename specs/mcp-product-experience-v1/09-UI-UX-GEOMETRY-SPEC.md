# 09 — UI/UX & Responsive Geometry Spec (W2–W4 Blueprint)

Implementação visual completa ocorrerá nas Waves W2–W4 reutilizando `@avalia-solar/as-intelligence-primitives`, `@avalia-solar/as-intelligence-families` e `@avalia-solar/public-commerce-sdk`.

## 1. Superfícies Planejadas
1. **Product Discovery (`ui://avalia-solar/products/v1.html` — W2):** barra de busca + filtros por `product_type` e facetas (`get_product_facets`) + grade responsiva de `ProductSummary` + bandeja de seleção para comparar (`2..4`).
2. **Product Passport (`ui://avalia-solar/product/v1.html` — W3):** reutiliza `PC02 ProductPassport` + `PC04` + `PC05` + tabela de especificações por família + `DeclaredSupplierRelationship` sem oferta falsa.
3. **Technical Comparator (`ui://avalia-solar/product-compare/v1.html` — W4):** reutiliza `ComparisonMatrixView` com aba/filtro "Conclusivo (verificado)" vs "Descritivo (`source_reported`)" + banner fixo `ranking_disabled_reason`.
4. **Brand Catalog (`ui://avalia-solar/brand-catalog/v1.html` — W2/W3):** portfólio ativo por `brand_slug` sem depender do preview de 3 itens.

## 2. Regras Host-First & Breakpoints Obrigatórios
- **Tokens:** reutilizar `--as-*` de `src/design/tokens.css` e `src/sdk/v2.css` (grid base `4px`, alvo interativo `>= 44px`, contraste WCAG AA, `prefers-reduced-motion`).
- **Larguras obrigatórias (zero overflow horizontal `scrollWidth <= clientWidth`):**
  - `280px` e `320px`: 1 coluna compacta; matriz comparativa com cabeçalho fixo e scroll horizontal contido na tabela.
  - `360px` e `390px`: 1–2 colunas inline; filtros em gaveta/chips.
  - `480px`: 2 colunas em Discovery; 2 produtos lado a lado no comparador.
  - `720px`: 3 colunas; painel lateral de facetas opcional.
  - `960px` e `1120px`: 3–4 colunas / fullscreen para 3–4 produtos no comparador.

## 3. Catálogo Obrigatório de 10 Estados
Toda superfície de produto deve tratar explicitamente:
`loading`, `ready`, `empty`, `partial` (algumas specs ausentes ou família heterogênea), `error`, `retry`, `stale` (`data_as_of` antigo), `unavailable` (flag desligada/503), `permission_denied` (401/403 canary/OAuth) e `missing_evidence` (banner claro para `source_reported` sem `verified`).
