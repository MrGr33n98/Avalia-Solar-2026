# SPEC 023 — extensão: catálogo /products Premium Compact v2

## PRD
**Objetivo:** aproximar a experiência PWA/Web do mock aprovado (referência Astryx-inspired), mostrando os produtos mais cedo e mantendo duas colunas no smartphone. A referência é estética, não fonte de preço, avaliação, estoque ou identidade de produtos.

**Escopo:** /products e seu carrossel, toolbar, grade, variante compacta de ProductCard e skeletons. Preservar banner real, aviso de tradução parcial, filtros, seleção de categorias, ordenação, favoritos, paginação, CTAs, tracking e SSR. Sem novas dependências, backend, migrations, alteração do shell global ou publicação de dados fictícios. O modo lista permanece disponível; a grade é padrão para todos os viewports, sem leitura de window na renderização inicial.

**User story:** como comprador no smartphone, quero visualizar dois produtos lado a lado, filtrar e alternar para lista sem grandes espaços vazios, para comparar opções com menos rolagem.

## Gap analysis (código real antes da intervenção)
| Gap | Causa | Correção | Prioridade |
|---|---|---|---|
| Toolbar ocupa várias linhas | mb-7 + gap-4 + pb-5, flex-col no mobile | grid adaptativo com gap 6px; contagem, sort e toggle na mesma linha a partir de 390px; duas linhas abaixo disso | P0 |
| Filtro distante dos produtos | gap-8 + mb-4 | gap de 8px; botão 44px | P0 |
| Grade de uma coluna | grid-cols-1 sm:grid-cols-2 | 2 colunas mobile, 3 md, 4 xl; lista mantém uma coluna | P0 |
| Cards muito altos | aspect 4/3, p-4, pt-3, sombras e hover | variante compacta opt-in; imagem 144/160/176px, padding 8/12px, sem elevação | P0 |
| Carrossel vertical | cards de 108–116px | composição imagem + texto horizontal, mínimos 64–76px, skeleton correspondente | P1 |
| Skeleton diferente | imagem de 190px, padding 20px, gap 20px | grade idêntica e reserva menor | P1 |
| Informação comercial | parcelamento sem condição comercial explícita | não exibir parcelamento calculado na variante compacta; não inventar stock ou reviews | P0 |
| Tradução parcial | aviso longo | manter aviso real e reduzir padding; não alegar tradução integral | P1 |

## Requisitos mínimos e critérios de aceite
- RM01 (revisão Product Discovery V2, PR #427/#428): 1 coluna abaixo de 360 CSS px, 2 em 360–639 CSS px, 3 em md e 4 em xl (até 5 em 2xl); gap 8/12px; min-width:0 e sem overflow da página. Alteração proposta para preservar controles e leitura em 320px, sujeita à homologação visual e de acessibilidade.
- RM02: toolbar até 100px em todos os viewports testados; três controles numa linha a partir de 390px quando couber; quebra natural de textos localizados; filtro logo abaixo, sem separador/margem duplicados.
- RM03: controles primários e favoritos com alvo de toque preferencial >=44px, navegação por teclado, aria-pressed e nomes acessíveis. Dots do carrossel preservados.
- RM04: imagens object-contain e tamanhos responsivos; nome, preço e fornecedor visíveis; nenhum estoque ou avaliação inferido do mock; CTA existente e regras de plano preservados.
- RM05: loading, vazio, erro, sucesso, lista, grade, filtros e paginação preservados; seleção do carrossel não perde sort.
- RM06: sem novas chamadas de API, sem nova biblioteca e sem alterar contratos/SEO/analytics intencionalmente.
- RM07: testar PT/EN e idiomas longos; aviso de tradução parcial permanece; traduções integrais de cards são trabalho separado.
- RM08: medir screenshots before/after com viewport e dados iguais; meta de redução de altura da área filtros >=30%, não resultado aferido; LCP <=2,5s, INP <=200ms, CLS <=0,1; sem regressão de bundle.
- RM09: CI, build, typecheck, lint, Jest, Playwright, Safari/PWA e auditoria visual antes do merge.

## Contrato e arquitetura
Contrato original desta SPEC: não alterar GET /api/v1/products e /products/filters. A extensão Product Discovery V2 (#427/#428) mantém compatibilidade de brand_id individual e o significado global de /products/filters, acrescentando /products/filters/brands contextual e multisseleção; ver evidências e gates da extensão. ProductCard ganha density opcional default|compact, com uso explícito pelo catálogo. ProductCategoryRail mantém eventos e categoria selecionada. Sem migrações, sem mudança de dependências. Reverter PR para rollback.

## Tasklist
- [x] Ler componentes reais e spec existente.
- [x] Compactar toolbar, filtro, espaçamentos e grid.
- [x] Grade como default e lista preservada.
- [x] Variante compacta de card, imagens e controles.
- [x] Carrossel horizontal e skeletons.
- [x] Ampliar Playwright (320–1920px, grade 2 colunas, troca lista/grade, altura).
- [ ] Executar CI e corrigir falhas.
- [ ] Capturar screenshots reais em PT/EN e Safari/PWA.
- [ ] Auditar métricas reais e performance com Chrome DevTools.
- [ ] Homologar e aprovar deploy.

## Limitações
Implementação incremental sem acesso a navegador autenticado/ambiente local nesta sessão. Testes adicionados não equivalem a testes aprovados. A variante lista conserva geometria anterior; o foco do mock é a grade. Banner global, tradução completa, FAB e bottom nav ficam fora do escopo da PR para evitar regressões cruzadas.
