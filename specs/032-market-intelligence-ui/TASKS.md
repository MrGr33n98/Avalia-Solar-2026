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
PR com diff pequeno, evidência por SHA, teste falhando antes do fix quando aplicável, resultado verde ou blocker honesto; critérios G01–G12; documentação e fallback. Checklists de cada widget: dados, visual, comportamento, a11y, segurança, performance, host. Sem dados inventados, sem merge/deploy/flag ON sem autorização.

Total revisado: 40 tasks (T001–T040). IDs anteriores preservados; T038–T039 são dependências W1, T040 gate W5. Nenhuma tarefa foi executada neste adendo documental.
