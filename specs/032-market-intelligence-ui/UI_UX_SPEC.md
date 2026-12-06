# UI/UX Contract — Premium Compact / Host-first
## 1. Direção
Swiss: grid, alinhamento, tipografia e precisão; Carbon: densidade e legibilidade; Apps SDK: linguagem visual do host. Inspiração, não copiar marcas/interfaces proprietárias. Usar tokens reais existentes e modo do host; acento Avalia Solar apenas em dados/ações significativos. Sem header duplicado do ChatGPT (o header institucional Avalia Solar é uma atribuição compacta dentro do widget, não uma reprodução da chrome), gradientes decorativos, sombras pesadas, cards dentro de cards sem função, badges redundantes, ícones genéricos ou textos repetidos. Um foco por widget.
## 2. Geometria normativa
Medidas em CSS px; usar rem para texto e respeitar zoom. Container queries em largura útil do iframe, não viewport do aparelho. Box sizing border-box; min-width:0 em flex/grid; nenhuma largura fixa que transborde.
| Token | Valor alvo |
|---|---|
| Grid base | 4 px; gaps 4/8/12/16/24 |
| Padding frame | 12 em <360; 16 em 360–599; 20–24 em >=600 |
| Gap entre seções | 16; 24 apenas em fullscreen |
| Gap avatar/texto | 8–12 |
| Border | 1 px token host |
| Radius | 8–12 card; 6–8 controles; 50% avatar |
| Botões | visual 32–36; área de toque preferencial 44x44 sem sobreposição; mínimo WCAG 24x24 com exceções normativas |
| Linha de tabela | 40–48; pode crescer com conteúdo |
| Chart padding | 12–16 interno; margem eixo calculada por texto real |
| Avatar | 24 tabela/legend; 32 plot/list; 40–48 card; 64 scorecard; 80 hero |
| Chart | altura inline alvo 220–320 em 390 px; aspect ratio flexível, sem cortar labels |
| Scroll | vertical do host; horizontal apenas tabela/plot contido e explicitamente indicado |
| KPI | 2 colunas mobile; 3–4 somente se label e valor inteiros couberem |
Faixas alvo 320, 360, 375, 390, 430, 480, 600, 768, 1024 px + 200% zoom. Em 320–390: header logo/título, filtros em linha quando cabem ou wrap; chart + resumo compacto; detalhes progressivos. Nunca diminuir fonte para forçar quatro KPIs. Fullscreen é opcional por capability e solicitado pelo usuário. Preservar safe area/control do host.
## 3. Tipografia
Fonte: stack do host (system UI), não importar fonte remota só para imitar marca. Título principal 18–20/24–28, semibold 600; título seção 14–16/20–24 600; corpo 14/20 400; labels 12–13/16–18 500; metadados 12/16 400; KPI 24–28/28–34 600; eixos/legendas >=12/16 CSS px na tela final, oferecer tabela equivalente se não couber. Evitar maiúsculas longas; números tabular-nums, alinhados à direita e unidade junto do valor. Contraste WCAG AA 4.5:1 texto normal, 3:1 texto grande e controles essenciais. Sem significado apenas por cor: rótulo, forma, padrão ou ícone com nome acessível. Locale pt-BR, vírgula decimal, moeda/unidade, datas e timezone claros. Truncar nome somente com acesso ao texto completo por foco/toque, nunca cortar dígitos de nota ou valores.
## 4. ASCompanyAvatar (regra de produto)
Props: companyId, name, logoUrl nullable, size enum 24/32/40/48/64/80, decorative boolean, optional imageVersion. Círculo estável, object-fit:contain, padding proporcional 10–15%, fundo neutro claro quando necessário preservar logo (inclusive dark). Não distorcer, recortar marca, recolorir ou substituir por ícone genérico. Usar URL HTTPS da origem allowlisted no contrato MCP; fallback de iniciais determinístico para null/erro/timeout; label nome acessível se avatar isolado e alt vazio se texto adjacente. Não fazer fetch de logo externa nem gerar logo. Reservar dimensões e evitar layout shift. Em quadrantes, radar legendas, rankings, tabelas, tooltips, battlecards, gráficos e cards: toda empresa identificada tem avatar oficial ou fallback explícito; em plot, marker 24–32 se couber, resolução de colisões por offset/leader lines, cluster com drill-down se necessário; legenda/table acessível sempre mantém avatares. Não mover ponto real para acomodar rótulo sem linha de ligação; marcador e linha precisam preservar coordenada. Sem logo em entidade que não seja empresa (região, categoria); logo da empresa focal no header quando aplicável.
## 5. Composição comum
Primeira região: ASWidgetBrandHeader (logo Avalia Solar + texto institucional + módulo). Segunda região: título, avatar(s) da(s) empresa(s), nome/escopo; período/fonte/status em metadata. Não repetir marca institucional em subcards. Filtros: período, segmento, região, empresa apenas quando suportados; manter seleção válida, reset explícito. Summary: 2–4 KPIs realmente relevantes, labels completos, units. Visualization: eixos/denominador/legenda, destaque de seleção sem encobrir outras empresas. Detail: uma área expansível, evidência e explicação. Footer: fonte/data/metodologia/limites, link para perfil ou detalhe quando real. Não incluir botão sem efeito; uma ação primária, secundárias discretas.
## 6. Comportamento obrigatório
- Primeiro paint: skeleton com dimensões estáveis; vazio diferenciado de erro, dado indisponível, amostra insuficiente, proibido, offline e stale (mostrar timestamp).
- Filtros locais respondem sem tool call; remotos por ação confirmada ou debounce 250–350ms quando justificado, cancelar/ignorar respostas obsoletas, cursor atrelado aos filtros. Sem auto-loop de tools.
- Seleção de empresa via marker, lista e teclado sincronizada; foco visível; tooltip por hover/foco/toque, fechar com Escape/toque fora; não depender de hover.
- Drill-down não altera filtros silenciosamente; voltar restaura seleção/scroll quando possível. Alterações de período mostram loading sem exibir valores antigos como novos. Estado de erro recuperável com retry explícito e mensagem humana.
- Renderização inline é resumo; dados extensos em expansão ou fullscreen quando host permitir; fallback em texto acessível. Não usar links externos como botões falsos; validar destinos e host bridge. Não emitir mensagens, gravar dados, mudar planos ou disparar campanhas implicitamente.
- Animações 120–200ms apenas se úteis; prefers-reduced-motion respeitado; sem autoplay. aria-live polido para carregamento/resultado, não narrar cada animação.
## 7. Padrão de visualização
Quadrante: eixos com unidade 0–100, linha de corte explícita, 4 rótulos curtos, legenda/tooltip com score e confiança. Radar: máximo 6 eixos inline, escala comum, 2–3 séries distinguíveis por cor+traço. Battlecard: colunas comparáveis, unknown em texto, linha de diferença sem vencedor. SOV: barras ordenadas e donut opcional se partes formam total; não confundir com participação em vendas. Funil: larguras proporcionais ao denominador real, etapas com definição/coorte, sem funil monotônico forçado se eventos não forem sequenciais. Heatmap/matriz: unidades, bins, amostra e legenda; sem geolocalização inferida. Tendências: escalas e intervalos iguais; sem interpolar ausências como observações; eixo zero em barras; percentuais distinguem p.p. e %.
## 7.1 ASWidgetBrandHeader — contrato visual obrigatório (P0)
| Propriedade | Requisito |
|---|---|
| Ordem | Primeiro elemento de conteúdo em MI01–MI12; sem chrome duplicada |
| Identidade | Logo oficial do Avalia Solar + texto visível "Avalia Solar" |
| Asset | SVG/PNG oficial versionado, proveniente do repo/brand kit aprovado; sem busca externa, favicon genérico ou logo gerada |
| Logo | 24 px default, 32 px em composição ampla; caixa estável, contain, preservar proporção e cores |
| Altura | 40–48 px alvo; altura automática em wrap/zoom, sem recortar |
| Nome | 14/20 px, peso 600 |
| Módulo | 12/16 px, peso 400–500, cor de metadata; alinhar à direita se couber, senão próxima linha |
| Gap | 8 px logo–nome; 8–12 px entre grupos |
| Padding | 12–16 px compartilhado com frame, sem somar padding duplo |
| Separador | 1 px neutro opcional conforme contraste/hierarquia, alinhado à grade |
| Ações | Nenhuma por padrão; links/menu somente se função real e autorizada, sem ícone inerte |
| Dark mode | Variante aprovada ou fundo neutro de proteção; não recolorir logo arbitrariamente |
| Fallback | Se asset falhar, manter texto institucional e espaço estável; não inventar imagem |
No 320–390 px, módulo pode quebrar abaixo sem reduzir tipografia nem truncar Avalia Solar. Header não sticky por padrão; não ocupar espaço de navegação do host. Inline/fullscreen compartilham componente. Logo decorativa com alt vazio quando nome adjacente; nome acessível quando isolado. Não implicar parceria/endosso OpenAI. Em loading, vazio, erro, acesso negado, stale e insuficiência, mostrar header mesmo sem entidade empresarial. Em blocos compostos, somente o frame externo apresenta a assinatura. ASEvidenceFooter é separado e obrigatório quando houver dado: fonte(s), data, metodologia/versão, amostra/limitações; não repetir informações sem utilidade.
## 8. Gates verificáveis
G01 sem overflow externo, overlap, corte, scroll trap ou labels ilegíveis nas larguras alvo, temas e zoom. G02 avatar em 100% das ocorrências empresariais elegíveis; teste logo presente, null, 404, SVG/PNG horizontal, nome longo e dark. G03 axe 0 serious/critical + revisão manual teclado, leitor de tela, foco, zoom, toque e redução de movimento; conformidade WCAG 2.2 AA como objetivo, não certificação automática. G04 bundle dentro do orçamento gzip nível 9 de cada superfície em `packages/mcp-ui/scripts/bundle-budgets.json`; alerta acima de 120 KiB, teto absoluto 256 KiB; medir baseline e dependências. G05 payload alvo <=64 KiB estruturado, sem PII ou fixtures; pagination se maior. G06 interação local p95 <=100ms e INP <=200ms no harness controlado, tool p95 <=600ms em staging como meta a medir cold/warm, não promessa; não regressão >10% baseline sem ADR. G07 zero valores inventados, desconhecido != zero, legenda com fonte/atualização. G08 snapshots antes/depois em light/dark e mobile real quando autorizado. G09 teste host ChatGPT web/iOS/Android quando disponível e host MCP Apps de referência; se bloqueado marcar BLOCKED e não liberar. G10 zero ação sem autorização, feature flags OFF por padrão, fallback textual e rollback testados. G11 12/12 widgets usam ASWidgetBrandHeader (logo oficial e texto Avalia Solar) e ASEvidenceFooter quando há dados; verificar DOM, screenshot e todos estados, asset failure, zoom e ambos temas; sem chrome duplicada, sem menu inerte, sem overflow ou logo deformada. Fallback textual atribui Avalia Solar sem simular imagem. G12 confirmar ASCompanyAvatar em todas as empresas elegíveis, inclusive marcadores e legenda, e distinção visual inequívoca entre fonte Avalia Solar e empresas analisadas.

## 9. Referência de composição
Ver WIDGET_VISUAL_BLUEPRINTS.md para os 12 layouts e cabeçalhos de módulo. Os blueprints são referências de implementação, não screenshots de runtime.

## 10. Extensão visual Company Dashboard (v0.3)
Aplicar integralmente G01–G12 às superfícies de COMPANY_DASHBOARD_PRD.md. Ver COMPANY_DASHBOARD_BLUEPRINTS.md para 13 protótipos e Copilot. Padrão: ASWidgetBrandHeader institucional único; avatar da empresa autorizada; período, contexto e estado; 1–4 KPIs e informação acionável; ASEvidenceFooter quando houver dados. Se denied, manter marca institucional e não renderizar identidade/dados de tenant não autorizado. Troca de empresa: invalidar estado e queries da anterior antes de nova renderização, cancelar/ignorar resposta obsoleta; não carregar cache de outro tenant. Compactar listas por paginação, não por redução de tipografia. Editor/formulário: rascunho local, preview/diff, erros de campo, sem gravação nesta fase. Copilot: sugestões executam consultas permitidas e links validados, sem controles inertes. Planos e limites vêm do backend, inclusive ilimitado, não contratado e desconhecido. Estado locked não revela dado premium nem simula valor. Em todas as superfícies preservar logo oficial, acessibilidade e dark mode.
G13: testes cross-tenant, troca de empresa, cache, entitlement revogado, flag OFF, dados privados fora do público/modelo/logs além do estritamente necessário. G14: ação de leitura real e preview local não persistente, nenhum contato/convite/publicação/compra/alteração automática; deep links resolvidos por registry. G15: 29/29 entradas mapeadas e 90/90 candidatos nominais classificados com evidence, status e dedup; cobertura visual por superfície elegível, 13 blueprints e Copilot verificados quando implementados. Não confundir cobertura documental com implementação.

## 11. Redesign transversal v0.4
PREMIUM_COMPACT_UI_V2.md prevalece em conflitos de geometria dos blueprints anteriores. Obrigatório para todos os 152 candidatos e componentes existentes/futuros quando alterados: colunas numéricas com mínimo baseado em conteúdo (44px para score simples), nowrap de valor/sinal/unidade, tabular-nums, header e linhas na mesma grade; stack ou scroll interno acessível quando não couber. Linhas naturais, não alturas rígidas. Dois KPIs por linha mobile por padrão; três apenas se legíveis. Aplicar G16–G19, screenshot e asserções DOM/CSS nos viewports/temas/zoom, sem alegar teste host real se indisponível. Usar UI_V2_COVERAGE_MATRIX.md e ENTERPRISE_INTELLIGENCE_PRD.md para rastreabilidade.

## 12. Public Commerce v0.5
Aplicar PREMIUM_COMPACT_UI_V2.md e blueprints PUBLIC_COMMERCE_PRD.md aos sete PC. Comparação de garantias/compatibilidade com grade compartilhada e fallback por critério; passaporte SKU com mídia oficial; quote analyzer com revisão de campos, status privado e sem CTA de envio automático. G20–G23 obrigatórios quando aplicáveis.
