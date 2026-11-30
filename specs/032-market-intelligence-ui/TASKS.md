# Tasklist — gates incrementais
Todos itens inicialmente TODO. Não marcar concluído sem evidência SHA/arquivo/teste. P0 é dependência crítica. Status permitidos TODO/IN_PROGRESS/PASS/FAIL/BLOCKED/NOT_RUN. Um PR por wave/slice, sem merge/deploy automáticos.
## W0 Discovery (read-only)
- [ ] T001 P0 registrar main SHA, branch/worktree, specs existentes e agentes/skills instaladas; respeitar AGENTS.md.
- [ ] T002 P0 inventariar package, registry (itens reais), surface flags, resources/list/read, tools/list, schemas, controllers/services/policies/jobs, snapshots e testes.
- [ ] T003 P0 mapear cada MI01–12 para existing/partial/new/blocked com arquivo:linha e fonte de dado; identificar aliases/dedup com Specs 018/020/021/026 e propostas 029/030/031.
- [ ] T004 P0 medir baseline npm ci/verify, tests, build manifest gzip e screenshots; usar DB teste isolado, não ambiente compartilhado/produção.
- [ ] T005 P0 diagnosticar mobile iOS/Android real somente quando autorizado; registrar fallback, tool payload, metadados, CSP e flags sem segredos.
- [ ] T006 P0 entregar DISCOVERY_REPORT.md, GAP_MATRIX.csv, DATA_READINESS.md, SECURITY_MODEL.md, ADRs e plano; gate de aprovação antes de implementação.
## W1 Foundation
- [ ] T007 P0 auditar tokens/primitives e estudar SDK UI oficial seletivo com benchmark de bundle, sem adicionar dependência sem necessidade.
- [ ] T008 P0 ASCompanyAvatar e ASCompanyIdentity: casos logo/initials, shape/contrast, plot, alt, URL allowlist; teste geométrico.
- [ ] T009 P0 ChartFrame, FilterBar, Metric, EvidenceNote, legend, table, states e bridge reutilizáveis; resolver mobile overflow sem quebrar widgets atuais.
- [ ] T010 P0 schemas de envelope/versionamento/unknown; contracts tests Rails/Zod; policy/public-private/entitlement negative tests.
- [ ] T011 P0 gate bundle 120KiB e payload; profiling para ext-apps/Zod, sem relaxar orçamento.
- [ ] T012 P0 playground isolado, fixtures sintéticas, screenshot matrix, axe e visual regression CI.
- [ ] T038 P0 ASWidgetBrandHeader: localizar e validar asset oficial Avalia Solar, contrato geométrico e fallback; revisar regras do host, sem nova dependência pesada; ASCompanyAvatar separado.
- [ ] T039 P0 integrar header único e ASEvidenceFooter ao frame compartilhado, mapear moduleLabel MI01–MI12; preservar estados loading/empty/error/denied/stale/insufficient, responsividade e compatibilidade.
## W2 Public factual slice
- [ ] T013 P0 MI03 CompetitiveBattlecard usando compare_integrators existente; preservar contrato, 2–3 IDs, nota nula e cobertura declarada.
- [ ] T014 P0 seleção/legendas/evidência e links permitidos; e2e search -> compare -> detalhe -> perfil.
- [ ] T015 P0 resolver geometria 320/390, ambos temas, zoom, teclado; fallback textual.
- [ ] T016 P0 demonstrar staging/host real quando autorizado, flag canary e rollback OFF; se indisponível BLOCKED.
## W3 Competitive & product
- [ ] T017 P0 ADR metodologia por segmento, amostra, confiança, conflito de interesse, revisão independente.
- [ ] T018 P0 definir cálculo versionado e evidências, testes de limites/null e invariantes de pesos; não publicar sem aceite de Produto.
- [ ] T019 P0 MI01 Quadrant: markers logo, collision, threshold, seleção e tabela alternativa.
- [ ] T020 P0 MI02 Radar: 2–3 séries, escala, gaps, legenda e evidências.
- [ ] T021 P0 MI07 Product Value: classes equivalentes, preço/datasheet versionados; bloqueio de comparações sem evidência.
- [ ] T022 P0 MI09 Reputation: approved only, coortes, amostras, sem nota falsa.
- [ ] T023 P0 rodar gates W3 por widget; somente publicar superfícies com dados/autorizações aprovadas.
## W4 Private intelligence
- [ ] T024 P0 modelar escopo privado e entitlements, testes cross-tenant, suppression e audit metadata-only.
- [ ] T025 P0 MI04 BuyerIntent: nove sinais existentes a confirmar, contagem vs índice, janela e privacidade.
- [ ] T026 P0 MI06 Opportunity Matrix: supply/demand denominators, cobertura e amostra, sem alegar TAM nacional.
- [ ] T027 P0 MI10 Brand Growth: instrumentação, reconciliation GA4/PostHog/backend, funil/coorte e fontes.
- [ ] T028 P1 MI05 SOV: benchmark scope e denominator; MI08 AI visibility: query set versionado, n e evidências.
- [ ] T029 P1 MI11 Smart Reviews: consumir domínio Reviews Collection, device/canal, dedup e eventos; se NFC não implementado, indisponível.
- [ ] T030 P1 MI12 Scorecard: score apenas se aprovado; sugestões explicadas sem executar.
- [ ] T031 P0 testes autorizados e não autorizados, dados de outro tenant, erros, entitlement, sem PII em logs/telemetry.
## W5 Distribution & certification
- [ ] T032 P1 registrar componentes e resources versionados, manifests, docs e flags default OFF.
- [ ] T033 P1 avaliar CLI read-only market quadrant/benchmark/evidence e ui registry/smoke, reutilizar contratos, não construir todos 16/36 comandos sem discovery.
- [ ] T034 P0 CI lint/typecheck/unit/RSpec/contract/e2e/axe/visual/bundle; snapshots e tabela de métricas antes/depois.
- [ ] T035 P0 piloto usabilidade e host real web/iOS/Android quando autorizado; registrar n, task success e falhas.
- [ ] T036 P0 revisão segurança/privacidade/metodologia, rollback drill, feature flags e runbook; aprovação explícita antes de release.
- [ ] T037 P1 backlog pós-MVP: distribuição, Customer Decision Matrix, SWOT, forecast, product BCG, technology radar, mapas e outros componentes da família Intelligence. Deduplicar antes de estimar.
- [ ] T040 P0 gate G11/G12: matriz 12 widgets × temas × larguras/zoom e estados; screenshots, teste logo failure, identidade institucional e empresarial, sem duplicação; validar inline/fullscreen e fallback textual no host real quando autorizado.
## Definition of done
PR com diff pequeno, evidência por SHA, teste falhando antes do fix quando aplicável, resultado verde ou blocker honesto; critérios G01–G19; documentação e fallback. Checklists de cada widget: dados, visual, comportamento, a11y, segurança, performance, host. Sem dados inventados, sem merge/deploy/flag ON sem autorização.

Baseline MI: 40 tasks T001–T040 preservadas. Extensão CD: 24 tasks T041–T064 abaixo. Baseline v0.3: 64 tasks; v0.4 acrescenta T065–T074, total 74. Nenhuma tarefa executada neste adendo documental.

## CD-W0 Discovery privado (read-only, gate antes de implementação)
- [ ] T041 P0 inventariar os 29 IDs de navegação e feature flags, mapear rotas reais, serviços, contratos, policies, entitlements e fontes.
- [ ] T042 P0 classificar 90 candidatos nominais (89 + Copilot) existing/partial/new/blocked e aliases MI; GAP_MATRIX com evidência e teste, sem estimar lacuna não comprovada.
- [ ] T043 P0 auditar private MCP, OAuth/membership/RBAC, EntitlementService, data readiness e tracking consentido; threat model cross-tenant, cache e revogação.
- [ ] T044 P0 auditar dashboard mobile, UI Registry e host; baseline e prioridades; entregar plano e parar para aprovação.
## CD-W1 Foundation e Customer Success
- [ ] T045 P0 reutilizar ASWidgetBrandHeader/ASCompanyAvatar/ASEvidenceFooter; validar header e avatar em estados e contextos.
- [ ] T046 P0 company context server-side, schemas, entitlement real, cache isolado, cancelamento de requests e testes negativos.
- [ ] T047 P0 CompanySuccessScore, CompanyDailyBriefing e CompanyActionCenter; score de adoção explicável.
- [ ] T048 P0 CompanyCopilot: registry de consultas, route keys e recursos elegíveis, sem mutações.
- [ ] T049 P0 PlanEntitlement, FeatureAdoption e SubscriptionValueReport; quotas reais e estado locked.
## CD-W2 Performance e Reputação
- [ ] T050 P0 Analytics/SaaSROIIntelligence, ConversionAnalytics, ChannelPerformance, AudienceAnalytics; distinguir receita atribuída de ROI.
- [ ] T051 P0 Buyer Intent e Track Your Prospects: todos candidatos das duas abas, métricas, dedup/consentimento, coortes, reuso MI04.
- [ ] T052 P0 RankingIntelligence, RankingHistory e RankingGapAnalysis; método e snapshots.
- [ ] T053 P0 ReputationActionCenter, ReviewResponseAssistant, ReviewSentimentExplorer; rascunhos somente.
- [ ] T054 P0 ReviewCollectionCenter, QRPerformance, NFCDeviceManager, ReviewCampaignBuilder; gates de readiness e canal, não inventar NFC.
- [ ] T055 P1 Widgets de Reputação, Trust Widget e Selos: todos candidatos, preview e evidências.
## CD-W3 Oportunidades
- [ ] T056 P0 Leads: matriz, pipeline, qualificação e SLA próprios.
- [ ] T057 P0 Mensagens: CompanyInbox, ConversationSummary, ResponseDraft e UnreadDigest; privacidade, sem envio.
- [ ] T058 P0 Propostas: ProposalIntelligence, Pipeline, HealthScore, Followup com estados reais e versões.
- [ ] T059 P1 Assistente IA condicional e Formulário de Orçamento: todos candidatos, avaliação/preview sem publicação.
## CD-W4 Perfil, Divulgação e Conta
- [ ] T060 P0 Informações Gerais, Categorias e Produtos/Serviços: todos candidatos, qualidade, catálogo e preview de editor.
- [ ] T061 P1 Projetos, Materiais, Fotos/Vídeos e Perguntas: todos candidatos, permissões e métricas.
- [ ] T062 P1 Publicidade, Descrição Patrocinada, Integrações, Equipe, Configurações, Suporte/Treinamento: todos candidatos; ações somente leitura/preview e segregação patrocinada.
## CD-W5 Certificação
- [ ] T063 P0 verificar 29 abas/90 candidatos na matriz, 13 blueprints + Copilot, dedup/reuse, G01–G15, screenshots e testes host real quando autorizados.
- [ ] T064 P0 segurança, piloto, métricas, CI/budget e rollback; relatório PASS/FAIL/BLOCKED/NOT_RUN por SHA; revisão antes de liberar, sem auto-merge/deploy.

## UI2-W0 Discovery e regressão (read-only)
- [ ] T065 P0 reproduzir falha do screenshot em harness e host real quando autorizado; investigar CSS/DOM, medir tracks, textos e overflow, registrar antes/depois.
- [ ] T066 P0 validar matriz 152/152, aliases, contratos e registry real; inventariar componentes existentes fora da matriz e mapear famílias, sem presumir ausência.
## UI2-W1 Foundation
- [ ] T067 P0 tokens de densidade v2, header/avatar/footer compartilhados e estados em todas as famílias, sem regressão de acessibilidade.
- [ ] T068 P0 primitive de valor indivisível e grade comparativa; testes unitários/DOM com 0/null/100/negativos/moeda longa, 2/3/4+ empresas, fallback stack.
- [ ] T069 P0 implementar após aprovação correções de geometria nas famílias comparison/heatmap/ranking/bars, começando pelo Competitive Gap Analysis e comparador existente.
- [ ] T070 P0 adaptar demais famílias: matrix/radar, scorecard/executive, trend/timeline, funnel, simulator, network/map, action-plan/copilot, form, media, SWOT, integration/settings.
## EI-W2 Enterprise intelligence
- [ ] T071 P0 validar dados, método e contratos dos 50 candidatos; dedup de SubscriptionValueReport, Annual/ExecutiveBusinessReview e outros aliases.
- [ ] T072 P0 implementar após aprovação os nove blueprints EI por prioridade e readiness; preservar demais 41 ocorrências no backlog; sem score ou relação comercial inventados.
## UI2-W3 Certification
- [ ] T073 P0 gates G16–G19 em CI; 9 larguras, temas, zoom, teclado, touch, screenshot e fragmentação numérica medida; host real quando autorizado.
- [ ] T074 P0 publicar relatório de cobertura nominal 152 e superfícies reais, evidências por SHA, budget, segurança e rollback; bloqueios explícitos; sem auto-release.
Total v0.4: 74 tasks T001–T074. Todos continuam TODO/NOT_RUN neste PR documental.

## PC-W0 Discovery (read-only)
- [ ] T075 P0 auditar sete PC, dados públicos, policies, registry e dedup com MI/CD/EI; mapear fontes/SKUs e gaps com evidência.
- [ ] T076 P0 threat model de orçamento privado por sessão, upload quando suportado, consentimento, minimização, retenção, prompt injection, autorização e fallback manual; aprovação antes de implementação.
## PC-W1 Discovery e trust
- [ ] T077 P0 SmartCompanyMatch: critérios, cobertura, busca e ordenação explicável, reutilizar ferramentas existentes.
- [ ] T078 P0 AlternativeBrandsExplorer: equivalência, filtros, avatares, perfil e compare existentes, sem patrocínio interferir.
- [ ] T079 P0 CompanyDueDiligence: checklist e evidências públicas, distinção de verificação e certificação.
## PC-W2 Product intelligence
- [ ] T080 P0 ProductPassport: SKU, fotos/logos, documentos, fontes e deep link QR/NFC público sem dados de proprietário.
- [ ] T081 P0 ProductCompatibilityChecker: documentação de modelo/firmware, condições, unknown e tabela responsiva.
- [ ] T082 P0 WarrantyIntelligence: termos versionados e mercado, exclusões e comparação sem quebra numérica.
## PC-W3 Quote e certificação
- [ ] T083 P0 SolarQuoteAnalyzer: sessão privada, entrada manual/upload seguro autorizado, revisão de extração, cálculo, checklist e sem compartilhamento.
- [ ] T084 P0 validar 159/159 matriz, 7 PC e G20–G23, UI v2, testes de segurança/contrato/visual, host real autorizado e relatório por SHA; sem auto-release.
Total v0.5: 84 tasks T001–T084, todos TODO/NOT_RUN neste adendo. G01–G23 aplicáveis por superfície.
