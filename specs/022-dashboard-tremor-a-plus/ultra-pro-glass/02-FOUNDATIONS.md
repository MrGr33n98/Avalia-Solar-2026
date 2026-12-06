# Foundations — Ultra Pro Glass
Todos os valores abaixo são metas iniciais a reconciliar com tokens existentes. Não são CSS computado nem valores medidos.
## Tokens semânticos
| Token | Light proposta | Dark proposta | Regra |
|---|---|---|---|
| surface | #F5F7FA | #101827 | fundo |
| panel | #FFFFFF | #172235 | cards opacos |
| ink | #101828 | #F1F5F9 | texto |
| muted | #53637B | #B0BED0 | contraste validado |
| border | #DCE3EC | #34445A | 1px |
| accent | #3159DF | #9AB5FF | ação/estado |
| rail | #052845 | #05243D | sidebar |
| brand-gold | #EAB63D | #EAB63D | marca, não texto pequeno em branco |
| positive / warning / danger | mapear dashboard existentes | mapear existentes | texto + ícone + cor, não só cor |
## Geometria por viewport (CSS px)
| Token | 320–359 | 360–767 | 768–1179 | >=1180 |
|---|---:|---:|---:|---:|
| content inset | 12 | 12 | 16 | 24 |
| section gap | 8 | 8–12 | 12 | 16 |
| card padding | 10 | 12 | 12–16 | 16 |
| card radius | 10 | 10 | 10–12 | 12 |
| header height excl. safe area | 52 | 52 | 56 | 56 |
| controls visual | 36–40 | 36–40 | 36–40 | 32–36 |
| touch targets | >=44 | >=44 | >=44 touch | >=44 touch |
| KPI grid | 2x2 | 4 se couber, senão 2x2 | 4–5 | 5 |
| chart plot | 160–180 | 160–200 | 200–240 | 220–280 |
| footer | 60–64 | 60–64 | ocultar quando rail estável | oculta |
| rail | drawer | drawer | compact existente | 240 ou recolhido |
Breakpoints são contrato proposto; validar breakpoint dashboard real (1180) e transição 768 sem lacuna. Em zoom e idiomas longos, preferir reflow a truncar. Não fixar alturas de conteúdo textual.
## Tipografia
Fonte atual da marca; sem nova fonte remota. Page 22–24/600; section 15–16/600; card 14/600; body 13–14/400; metadata 12/400; KPI 22–24/600 tabular; nav 11–12/500. Line-height 1.3–1.5; inputs editáveis iOS 16; zoom 200% e reflow até 320 CSS px. Nomes completos em detalhes e acessibilidade; não esconder valor numérico.
## Glass contract
Somente footerbar, header sticky e overlays pontuais. Reusar glass-surface, blur 18px e saturate(1.8), lente interna, borda e sombra sutis. Fundo aproximado 72–85% opaco ajustado por contraste. Fallback opaco para ausência de backdrop-filter, forced colors, baixa capacidade ou preferência de contraste. Não aplicar blur a gráfico, tabela, lista longa ou cada card. Lente largura 1/N posições reais, animar transform 300–380ms; reduced-motion sem movimento. Barra 12px inset e safe-area bottom uma única vez. Sem mudança de geometria ao alternar lente, badge ou estado.
## States
default, hover, focus-visible, active, selected, disabled, locked, loading, error, empty, offline, stale. Focus ring de 2px com contraste e offset. Ícones coerentes, 16–20 conteúdo, 20–22 nav; rótulo acessível em ícone-only. Transições 120–180ms, sem animar layout longo. Preferir divisórias 1px e dois níveis de sombra (chrome/overlay), cards planos.
## Implementação
Mapear tokens dashboard-* no CSS existente; variantes semantic density compact/comfortable, sem classes ad hoc por tela. Storybook ou playground existente se disponível; sem instalar runtime novo só para demos. Verificar contraste WCAG 2.2 AA como alvo, teclado, leitor de tela, texto longo e safe area.
