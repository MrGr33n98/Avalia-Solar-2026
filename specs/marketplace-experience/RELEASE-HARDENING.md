# Marketplace A+++ — Release hardening / especificação de aceitação
Base: PR #377, merge 3bce951808eb0c6b73d0c0f8a5e9d0b836af4260. Esta especificação descreve metas, não resultados medidos. Implementado = alteração presente nesta branch, não homologação. P0 bloqueia lançamento do escopo correspondente; P1 é evolução controlada.

## 1. Contrato visual e responsivo
Um DS compartilhado, inspiração Carbon/Swiss, mantendo tokens existentes. Não introduzir fonte ou biblioteca de ícones paralela.
- Tipografia PWA/Web (px): página 22/28; produto 20/24; modal 18/20; seção 16/18; card 14/14; corpo 14/14; metadata 12/12; especificação 12–13/13–14; preço 17/18; legenda 11/12. Pesos 400–600, line-height 1.35–1.5.
- Geometria: escala 2/4/8/12/16/24/32; margem mobile 12–16; card padding 8–12; gap 8–12; raio 8–12. Ícones 16–20, avatar 24–32, thumbnail 36–44; alvo touch >=44x44. Contraste WCAG AA como gate. Preservar foco visível, nomes acessíveis, reduced motion.
- Grid: 320–359 1–2 conforme largura útil; 360–767 2; 768–1023 3; 1024–1439 3–4; >=1440 4–5 conforme container. Card meta 260–300 px quando conteúdo permite, sem truncar informação essencial. Lista horizontal compacta com foto e ações alinhadas.
- Cards: imagem com fallback neutro, marca separada de fornecedor, título máximo 2 linhas com texto completo acessível, specs reais e unidade declarada, preço/estado de consulta fiel ao contrato, checkbox e favorito independentes, sem badges fictícios. Não confundir ativo no catálogo com estoque.
- Dock: minimizado 44 px desktop; mobile recolhido na navegação; compacto meta <=64 px (sem safe-area externa); expandido meta <=220 px, scroll interno e limite de quatro produtos. Selecionar não deve abrir modal automaticamente. Preservar seleção em minimizar/fechar/voltar; limpar tem undo. Imagens e logos reais com fallback. Um dono do overlay ativo.
- Modal: fullscreen mobile, desktop máximo 1280 px/90dvh; matriz com coluna de critério sticky, cabeçalhos e células na mesma grade. Rolagem horizontal apenas dentro da matriz quando necessária (2 produtos mínimo 288 px; 4 mínimo 624 px). Footer de ações sticky. Não permitir sobreposição de CTA, nav e IA. Validar 320/390/768/1024/1440 px e zoom 200%.
- Ads: metas mobile 80–104 px / desktop 100–140 px, preservar aspecto e legibilidade; se não houver arte adequada, priorizar não cortar imagem; identificar publicidade; não alterar ranking por patrocínio.
- Motion 150–220ms como meta. Sem animação que bloqueie interação; respeitar prefers-reduced-motion. Safe-area iOS/Android, teclado, rotação e histórico.
- Filmografia/iconografia: usar ícones existentes para categoria, busca, filtros, coração, checkbox, setas, ficha técnica, evidência, compartilhar, fornecedor e orçamento; não usar pictogramas de certificação como decoração. Imagens de produtos reais e licenciadas; logos canônicos; banners separados de conteúdo editorial.

## 2. Storyboard das seis folhas (TO-BE)
| Folha | Quadros e transição | Keypoint e recuperação |
|---|---|---|
| 01 PWA Discovery | Início > Explorar > categorias > busca > filtros/família > catálogo grid/lista > card | A1 resultado relevante; limpar filtros, vazio útil; confirmar filtros; manter URL, posição e visualização no retorno |
| 02 PWA PDP | Card > galeria/swipe/zoom > marca > key specs > descrição/especificações/garantia > relacionados > fornecedores | A2 descobrir alternativa; clicar atributo filtra catálogo; link de volta ao resultado; sem associação de fornecedor inventada |
| 03 PWA Comparison | checkbox 1 > dock compacto > minimizar > 2 > modal > matriz > acordeão > alternativas catálogo/favoritos > substituir/adicionar até 4 | A3 compreender diferença; remover preserva restantes; não abrir modal com um único item; foco retorna ao botão, sem cobrir IA/nav |
| 04 Web App | sidebar/filtros > grid/lista > PDP > dock lateral/inferior > modal até 1280 > matriz > PDF | Mesmos dados e estado do PWA; teclado e scroll local; export/compartilhamento só quando disponível |
| 05 Decision | favoritos > comparação salva > datasheet/evidência > fornecedores > RFQ > confirmação | A4 confiança documental, A5 fornecedor; login só em ação privada; consentimento e confirmação real de envio; ausência de fornecedor explicitada |
| 06 DS/Intent | tokens > estados de controles > exposição > interação > shortlist > comparação > decisão | Eventos sem PII, ids canônicos e consentimento; distinguir cliques de conversões; dashboard por coorte e período |

## 3. Matriz de gaps e tasklist
| ID | Superfície | Prioridade | Implementação nesta branch | Gate ainda necessário |
|---|---|---|---|---|
| MK-01 | Catálogo | P0 | Contexto de retorno temporário e restauração de scroll/view | Back/forward, URL, TTL, grid/lista e locale em browser |
| MK-02 | Categorias | P0 | Reaproveita entrega #377 e tokens | Inventário visual de todos os seletores, migração dos overlays legados e touch |
| MK-03 | Filtros | P0 | Família explícita, backend query, links técnicos e wiring de flags | Habilitar em staging frontend + PRODUCT_FILTER_ENGINE_V2_ENABLED; cobertura e facets coerentes antes de paginação; malformed links |
| MK-04 | Cards | P0 | Compactação horizontal, key specs, imagem/logo, oferta e observer | Auditar todos os consumidores de card e validar altura/overflow/ações |
| MK-05 | PDP | P1 | Zoom, sticky tabs, links de retorno e specs | Swipe, zoom, foco, rotação, sticky real |
| MK-06 | Key Specs | P0 | Exploração de seis famílias canônicas | Auditoria de chaves, unidades, templates e cobertura de dados |
| MK-07 | Dock | P0 | Ajustes de safe area, largura, foco, ownership | 1–4 itens, coexistência empresa/produto/IA, teclado, dispositivos reais |
| MK-08 | Modal | P0 | Ownership, estados de evidência e descoberta | Matriz 2–4 itens, nomes longos, tabela alinhada, footer, leitor de tela |
| MK-09 | Prioridades | P1 | Reaproveita critérios disponíveis #377 | Vocabulário específico por família e ordenação explicável |
| MK-10 | Alternativas | P1 | Tab favoritos autenticados, validação de produto e paginação | Mercado, país, variantes, autorização e paginação reais |
| MK-11 | Empresas relacionadas | P1 | Mantém relações públicas comprovadas | Grafo fabricante/produto/distribuidor, cobertura e proveniência |
| MK-12 | Fornecedores | P1 | Identidade visual e descoberta existentes | Mercado/cobertura e disponibilidade comprovada; sem inventar estoque |
| MK-13 | Garantias | P0 | Revogação/conflito não contam como diferença validada | Cobertura e autorização de evidências, condições e prazo |
| MK-14 | Datasheets | P0 | Reaproveita viewer #377 | Fonte/licença, PDF mobile, fallback e navegação |
| MK-15 | Favoritos | P1 | Discovery com sessão autenticada, logo e seleção/substituição | Isolamento de conta, erro 401, troca de sessão, limites |
| MK-16 | Salvos | P1 | Flag no build/release | Backend, login, persistência e restauração real |
| MK-17 | Ads | P1 | Largura responsiva sem crop forçado | Artes mobile específicas, disclosure, CLS e contexto |
| MK-18 | RFQ | P0 | Overlay com prioridade e flag no build | Consentimento, validação, idempotência, resposta real, auditoria de backend |
| MK-19 | Buyer Intent | P0 | Identidade de evento via options, limpeza de texto livre no catálogo, observer | Aprovar registro e retenção, ingestão global, dedup e dashboard; não ativar antes |
| MK-20 | DS | P1 | Tokens reutilizados no catálogo e cards | Auditoria transversal, contraste, tipografia, ícones e motion |
| MK-21 | PWA | P0 | Coordenação nav/dock/modal/filter/quote/media | Safari iOS instalado, Android instalado, rotação, teclado, offline/reconexão |
| MK-22 | Performance | P0 | Controle de observer, testes e workflow de evidência | Dataset representativo 50k, latência p95, CWV RUM, EXPLAIN e teste de carga |

## 4. Dados, arquitetura e critérios de segurança
Famílias: solar.painel, solar.inversor, solar.bateria, ev.wallbox, ev.dc_rapido, ev.ocpp_software. Apenas valores estruturados, unidades comprovadas, template filterable e operadores suportados. Range e multienum preservam sua semântica. Ausência de família/valor não deve ser inferida pelo título. Diferenças só com evidência aplicável e validada; missing, not_applicable, source_reported, verified, conflicted e revoked são conceitos distintos. Sem selo, ranking, garantia, estoque ou compatibilidade inferidos. Grafo alvo: Brand -> Family -> Variant -> Product -> Specification -> Evidence; Product -> Supplier por relação documentada; mercado/território explícito. A importação e direitos do dataset, identidade de variantes e checkpoint/rollback persistente são gates separados. Sem migração de catálogo nesta rodada.
Overlay coordinator: claim/release por proprietário, filters < comparison < media < quote. A lib legada continua compatível; validar todos os chamadores antes de afirmar exclusão mútua integral. Não expor dados de favoritos sem sessão.

## 5. Intenção e métricas
A1 encontrar equipamento (product_impression/product_viewed); A2 alternativa (related_product_clicked / descoberta contextual); A3 diferença (product_comparison_added, product_compared, product_specs_expanded, comparison_priority_selected, comparison_differences_enabled); A4 confiança (specification_source_opened, datasheet_opened); A5 fornecedor (supplier_discovery_opened, RFQ confirmado pelo backend). L0 exposição, L1 exploração, L2 consideração, L3 shortlist, L4 intenção técnica, L5 intenção comercial, L6 conversão confirmada. Não confundir intenção com lead, compra ou receita.
Payload mínimo de comparação: event_id pela opção canônica, product_ids únicos 1–4 (2–4 na comparação), surface, product_id/attribute_key/priority quando aplicável; sem nome/e-mail/telefone ou consulta livre. Consentimento no pipeline central. Aprovar catálogo de eventos, global allowlist, atribuição neutra, schema/retention e dedup backend antes de ligar flag; compatibilidade dos consumidores de search_results_loaded/filter_applied deve ser revisada, pois texto/valor livre foi removido no catálogo. Dashboard proposto: exposição -> PDP -> seleção -> comparação -> documento -> fornecedor -> RFQ confirmado, agrupado por sessão/mercado/família/período, sem duplicar eventos. Não há dashboard nem baseline RUM criados nesta rodada.
North star: sessões elegíveis com decisão técnica qualificada / sessões elegíveis. Metas iniciais: +15% relativo vs baseline em taxa de comparação e exploração de atributos, +10% em descoberta de fornecedores, -20% abandono do dock; medir antes de fixar OKR. Guardrails: zero perda de seleção, zero cruzamento de conta, zero falsa evidência/estoque.

## 6. Definition of Done e gates
- [ ] CI completo verde para o SHA exato do PR; TypeScript, Jest e RSpec.
- [ ] Comparar dois produtos reais com/sem specs; quatro produtos; filtros por família antes da paginação; sem erro silencioso.
- [ ] Capturas reais de catálogo, primeira seleção, dock, matriz, PDP e retorno em 320/390/1440; ampliar suite a 768/1024 e teclado.
- [ ] PWA físico Safari iOS e Android: safe-area, teclado, rotação, navegação, foco, reconexão.
- [ ] LCP p75 <=2,5s, INP p75 <=200ms, CLS p75 <=0,1 (metas de campo); API comparação p95 <=400ms, facetas p95 <=600ms (metas em ambiente documentado); validar carga com 50k representativos e índices. Sem números simulados apresentados como reais.
- [ ] Staging: ligar flags apenas com contratos backend equivalentes e dados autorizados; validar feature off/rollback.
- [ ] Analytics: registry, consentimento, ingestão sem company_id indevido, dedup, dashboard e aprovação de retenção.
- [ ] Produção: SHA publicado confirmado + smoke somente leitura + revisão visual + monitoramento de erros.
- [ ] Revisar todas as tasks P1 sem declarar 100% com gates pendentes.

## 7. Execução e rollout
Novo workflow Marketplace — deployed decision journey aceita origem HTTPS autorizada avaliasolar.com.br e dois caminhos reais distintos. Chromium gera screenshots/report; não envia orçamento real nem modifica favoritos. Unit tests marketplace-release-hardening.spec.ts e RSpec product_comparison_spec.rb integram gate de comparação. Workflow é manual, não comprova execução. Flags V3, painel, saves, RFQ e intent encaminhadas ao build, default off; ativação coordenada em staging. Não modificar cobrança, entitlements, dados de clientes, secrets ou produção neste PR.


## 8. Continuação da execução — critérios de aceite por superfície
PR #377: CI pós-merge e workflows CD concluídos com sucesso. A auditoria SEO pós-deploy falhou porque xml_locs incluía image:loc na lista de páginas canônicas; correção com regressão preserva validação de hosts canônicos e duplicatas. Nova execução ainda necessária. PR #378: corrigida expressão regular de rota no ProductsPageClient, que impedia compilação; nenhuma supressão de TypeScript. Category Quick Picker e MobileCompanyFiltersSheet usam claims de modal com proprietário, busca do seletor em 16 CSS px e alvo touch explícito. Busca de alternativas tem paginação, retry e distinção entre falha e vazio; garantia revogada/divergente não gera gráfico. Smoke ampliado para 320, 390, 768, 1024, 1440 px e verifica dock <=64 px, limites horizontais e separação da bottom nav. São mudanças de código, não aprovação de execução.

### Filmografia operacional e estados
| Cena | Entrada | Interação e saída | Estado alternativo | Critério mínimo |
|---|---|---|---|---|
| F01 descoberta | Home / Explorar | categoria com ícone -> busca | sem resultados, limpar | linha 48px, input 16px, confirmação transacional |
| F02 catálogo | filtros aplicados | card -> PDP / comparação | imagem ausente, preço sob consulta | 2 colunas a partir de 360 quando couber; ações independentes |
| F03 PDP | produto | swipe/zoom, tabs, specs -> alternativa | sem família/evidência/fornecedor | preservar retorno e unidade; não inferir fatos |
| F04 seleção | checkbox | 1 item -> dock compacto -> recolher -> 2–4 itens | limite/undo | <=64px compacto; zero perda de seleção |
| F05 decisão | comparar | matriz -> acordeão -> prioridade -> substituir | heterogêneo, não aplicável, sem dado | header/critério alinhados; scroll local |
| F06 validação | atributo | fonte ou PDF -> voltar | revogado, bloqueio de viewer | não apresentar evidência inválida como verificada |
| F07 alternativas | marca/categoria/favoritos | buscar, paginar, adicionar/substituir | erro/retry, 401, vazio | não confundir indisponibilidade com vazio |
| F08 comercial | fornecedores reais | perfil -> RFQ -> retorno | sem fornecedor, erro, consentimento | somente envio persistido é conversão |
| F09 retorno | fechar/minimizar | seleção e filtros mantidos | offline / refresh | nenhuma seleção perdida no escopo da sessão |

### Gate de release mínimo
1. CI aprovado para o head final, sem ignorar testes.
2. Staging com flags compatíveis frontend/backend, dados autorizados e rollback comprovado.
3. Evidência visual e funcional em cinco viewports e PWA instalado real. Smoke não altera favoritos nem envia RFQ; jornada privada requer fixture/staging autorizado.
4. Verificação de acessibilidade, scroll, foco e ausência de sobreposição; contraste AA e teclado.
5. Dados: cobertura de templates, relações e mídia medida; nenhuma compatibilidade ou estoque presumidos.
6. Carga em ambiente representativo 50k, métricas reais e relatório RUM.
7. Analytics: registry, dedup, consentimento e dashboards validados antes de ativar.
8. Produção: SHA, flags, smoke e auditoria SEO aprovados. Não considerar o programa inteiro concluído apenas por merge ou CI.

### Pendências fora das correções desta rodada
Grafo de relações com proveniência, variantes canônicas, política por mercado, taxonomia completa, licença/importação, arte Ads específica, dados reais de fornecedores, testes autenticados de favoritos/salvos/RFQ, dashboard e deduplicação, benchmark 50k, certificação física iOS/Android. Manter flags de expansão off até homologação. Nenhuma mudança de billing, ranking ou dados produtivos.
