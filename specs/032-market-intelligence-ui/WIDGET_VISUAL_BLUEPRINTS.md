# Widget visual blueprints — Avalia Solar Intelligence v0.2
Status: referência de design aprovada como direção de produto; não é screenshot, código implementado nem evidência de host real. Aplicar UI_UX_SPEC.md, FR13–FR14 e G11–G12. Todos os números e empresas em fixtures de design são sintéticos. Não publicar pontuações fictícias de marcas reais.

## 1. Anatomia obrigatória (12/12)
```text
┌────────────────────────────────────────┐
│ [logo oficial] Avalia Solar    [Módulo]│ ASWidgetBrandHeader
├────────────────────────────────────────┤
│ [avatar empresa] Nome / título         │ ASCompanyIdentity
│ Escopo / período / status              │
│ [Filtros reais, quando aplicáveis]     │
│ Métricas ou visualização               │
│ [Legenda / seleção / detalhes]         │
│ Fonte · data · método · limites        │ ASEvidenceFooter
└────────────────────────────────────────┘
```
Header: 24 px logo (32 em composição ampla), 14/20 semibold nome, 12/16 módulo; altura alvo 40–48 px, gap 8, padding compartilhado 12–16 mobile. Em largura pequena permitir wrap do módulo e altura natural; não truncar "Avalia Solar". Separador neutro 1 px opcional. Usar asset oficial aprovado e versionado, não favicon arbitrário. Em modo escuro preservar marca. Sem menu de reticências inerte, publicidade, chrome do host duplicada ou cabeçalhos repetidos em subcards. Header permanece em loading, empty, error, stale, denied e insufficient. No fallback textual atribuir Avalia Solar.

Avatar empresarial: 24 em tabelas/legendas, 32 em plot quando couber, 40–48 em cards, 64 scorecard. Logo real de company.logo_url, fallback determinístico de iniciais. Legendas e detalhes mantêm identidade e nome textual. Sem confundir Avalia Solar (fonte) com empresa analisada. Região/categoria não recebe logo empresarial fictícia. Para cada plot com empresas, resolver colisões preservando coordenadas reais; tabela/legenda acessível como alternativa.

## 2. Layouts por widget
| ID | Nome do componente | moduleLabel no header | Identidade abaixo do header | Composição principal (ordem) | Interação mínima |
|---|---|---|---|---|---|
| MI01 | MarketQuadrant | Market Intelligence | Logos no plot, legenda e empresa selecionada | segmento → quadrante → legenda → scorecard de eixos → evidências | filtro de segmento, seleção por ponto/teclado/lista, detalhe |
| MI02 | CompetitiveRadar | Competitive Intelligence | 2–3 avatares de empresas com traços da série | critérios → radar com escala comum → tabela de dimensões → evidências | selecionar dimensão/empresa e abrir detalhe |
| MI03 | CompetitiveBattlecard | Sales Intelligence | 2–3 colunas com avatar e nome | resumo factual → tabela comparativa → ações de perfil → fonte | diferenças/tudo, abrir perfil e evidência |
| MI04 | BuyerIntentRadar | Buyer Intelligence | avatar da empresa autenticada | período → KPIs → barras dos sinais → detalhe agregado | período/categoria, detalhe com autorização |
| MI05 | CompetitiveShareOfVoice | Market Intelligence | avatares em legenda/linhas | período/fonte → donut opcional ou barras → participação por empresa e outros → amostra | filtro de janela e fonte, seleção da série |
| MI06 | MarketOpportunityMatrix | Expansion Intelligence | avatar da empresa focal, se houver | segmento/região → matriz oferta × demanda → lista de oportunidades → evidências | selecionar região e categoria |
| MI07 | ProductValueMatrix | Product Intelligence | logo fabricante em card, marcador e legenda | modelos equivalentes → preço × desempenho → atributos e fontes → detalhe | selecionar modelos e métricas comparáveis |
| MI08 | AIVisibilityBenchmark | Agentic Intelligence | avatares das empresas e identificação de séries | escopo de benchmark → índices/contagens → tendência → dimensões e evidências | janela, fonte, dimensão e referência |
| MI09 | ReputationBenchmark | Trust Intelligence | avatar empresa e coorte claramente identificada | amostra/período → KPIs → comparação de critérios → nota metodológica | critérios, janela e detalhe |
| MI10 | BrandGrowthIntelligence | Growth Intelligence | avatar empresa autenticada | período → KPIs → funil proporcional → gargalos | período/canal, drill-down por etapa |
| MI11 | SmartReviewsIntelligence | Smart Reviews | avatar empresa autenticada | período → métricas de dispositivos/acessos/reviews → canais → conversão | filtro QR/NFC/WAHA/links, detalhe autorizado |
| MI12 | ExecutiveCompanyScorecard | Executive Intelligence | avatar da empresa em destaque | score elegível ou insuficiente → dimensões → recomendações explicadas | explorar dimensão, evidência e plano sugerido |

## 3. Regras específicas de visualização
- MI01 e MI07: logos reais nos marcadores e legenda; tamanho 24–32 px condicionado ao espaço. Usar seleção externa acessível se interação direta indisponível. Não mover valores reais para acomodar nomes. Pontos sem dados não são plotados; listar exclusões com motivo.
- MI02: 3–6 eixos em inline, escala comum, séries distinguíveis por traço/rótulo/cor; gaps explícitos e alternativa tabular. Sem nota inventada.
- MI03: comparar somente fatos disponíveis. Nota nula com zero avaliações não vira 0/5. Não declarar vencedor com base em completude cadastral.
- MI04/MI08/MI10/MI11/MI12: inteligência privada, autorização no backend; respeitar quotas e ocultar dados restritos. A marca não altera regras de acesso.
- MI05: donut apenas quando universo e denominador reconciliam; incluir outros quando aplicável. Share of Voice não é participação de vendas.
- MI06: bolhas por região não têm logo de empresa; indicar unidade de tamanho, eixos, escopo e limites de amostra. Não inferir coordenadas geográficas.
- MI07: imagem de equipamento só de SKU real vinculado e autorizado, sem representar foto ilustrativa como modelo comparado.
- MI08: benchmark amostral e reproduzível; não alegar acesso geral a conversas privadas.
- MI09: amostra pequena sinalizada e sem conclusões robustas; ratings reais somente aprovados.
- MI10: largura do funil proporcional ao denominador; não forçar sequência quando eventos não são sequenciais.
- MI11: NFC e QR pertencem a Reviews Collection; hardware só se catálogo real disponível, imagens opcionais. Sem incentivos por nota positiva.
- MI12: score composto somente após aprovação metodológica; sugestões explicáveis, sem execução automática.

## 4. Acceptance checklist por componente
- Header institucional único e primeiro no frame, asset oficial, texto visível Avalia Solar e moduleLabel correto.
- Avatar oficial/fallback em todas as ocorrências empresariais elegíveis, incluindo legenda/plot, sem distorção.
- Fonte, metodologia, data, amostra/limitações sempre quando aplicáveis; unknown != zero.
- Responsividade, contraste, teclado, toque, leitor de tela, foco, 200% zoom e reduced-motion; sem CTA inerte.
- Estados de erro, sem dados, acesso negado, stale e loading com header preservado; fallback textual honesto.
- Testes DOM, screenshots light/dark nas larguras de UI_UX_SPEC.md, build/payload budgets e host real quando autorizado. Registrar PASS/FAIL/BLOCKED/NOT_RUN por widget e SHA. Nenhum resultado de teste afirmado por este documento.

## Extensão v0.3
Os 12 MI permanecem conforme acima. Para Company Dashboard, consultar COMPANY_DASHBOARD_BLUEPRINTS.md (13 widgets prioritários + CompanyCopilot) e COMPANY_DASHBOARD_PRD.md (inventário das 29 abas). O mesmo header, avatar e evidência é obrigatório em todas as superfícies CD; contextos privados exigem G13–G15.

## v0.4 — UI v2
Todos os MI01–MI12 seguem PREMIUM_COMPACT_UI_V2.md e UI_V2_COVERAGE_MATRIX.md. Nas comparações, header com logos e scores compartilham tracks; nowrap de números/unidades e fallback por dimensão. Nos gráficos, preservar eixos e seleção, nunca deslocar coordenadas para acomodar logos. Aplicar G16–G19.
