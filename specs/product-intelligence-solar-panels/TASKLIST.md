# Tasklist executável — Product Intelligence A++ / Painéis
Status: backlog futuro. Todas as caixas abaixo pendentes até evidência de aceite no commit correspondente. A primeira fatia do PR #372 não é conclusão da wave. IDs RF/RNF e TDD estão nos arquivos adjacentes. Papéis são responsáveis sugeridos, não pessoas designadas.

| ID | P | Owner sugerido | Dependências | Entrega e aceite | Testes |
|---|---|---|---|---|---|
| G0-01 | P0 | Tech lead | — | inventariar PR #372, flags, templates, dados, CI e produção read-only; baseline com SHA | T30 |
| G0-02 | P0 | Product/Data | — | aprovar direitos de dados, imagens, PDFs, mercado e retenção; manifesto de fontes | T07,T19 |
| G0-03 | P0 | Architect | G0-01,02 | ADR identidade, schema, condições e evidência; aprovar contrato e rollback | T01–08,T14 |
| G0-04 | P0 | Product/Privacy | G0-01 | ADR eventos, consentimento, RFQ, save/share, Ads, KPIs; reconciliar Spec 028 | T20–23,T27,T33 |
| W1-01 | P0 | Rails | G0-03 | RF-01: schema expansivo ranges/multienum + constraints e índices avaliados | T01–03 |
| W1-02 | P0 | Data | W1-01,G0-02 | RF-03: identidade brand/family/variant/supplier, aliases e revisão | T05,T08 |
| W1-03 | P0 | Rails/Data | W1-01,02 | RF-17: condições, evidence/lineage e política de comparabilidade | T14 |
| W1-04 | P0 | Data | W1-02,03 | RF-02: normalizador, raw, ranges, warranties, unidades, conflitos | T04,T05,T31 |
| W1-05 | P0 | Rails | W1-04 | RF-02/16: dry-run, batch idempotente, retry, quarentena e rollback | T06,T07 |
| W1-06 | P0 | Ops/Admin | W1-05 | RF-16: governança via ActiveAdmin/CLI existentes, autorizações, auditoria | T06,T07,T33 |
| W1-07 | P0 | QA/Data | W1-06 | piloto autorizado com 150 registros ou fixture sintética equivalente; relatório de aceitos/quarentena sem perda/duplicata | T01–08,T31 |
| W2-01 | P0 | Rails | W1-01,03 | RF-04: operadores range/multienum, filtro antes da paginação | T09,T10 |
| W2-02 | P0 | Rails | W2-01 | RF-04: contextual facets, counts, sort estável, query cost | T11,T32 |
| W2-03 | P0 | Frontend | W2-01,02 | RF-04: URL codec canônico, SSR, back/forward, abort; remover fallback local somente no gate integrado | T12 |
| W2-04 | P0 | UI/Frontend | W2-03 | RF-04: sidebar/sheet, multi-select, min/max, chips, count, limpar/aplicar | T12,T25,T26 |
| W3-01 | P0 | Rails | W1-03 | RF-17: evoluir endpoint compare, status/reason e deltas com evidência; contrato legado | T13,T14 |
| W3-02 | P0 | UI/Frontend | W3-01,W2-03 | RF-13: renderer único, cards/thumbnail, sticky header, acordeões, tray, modal/página e estados | T15,T25,T26 |
| W3-03 | P1 | UI/Frontend | W3-02,G0-04 | RF-05: dropdown de prioridade, reorder reversível e explicação | T16 |
| W3-04 | P1 | Rails/Frontend | W1-02,W3-03 | RF-06: alternativas explicáveis, adicionar/substituir, limite 4 | T17 |
| W3-05 | P1 | UI/Data | W1-03,W3-02 | RF-07: warranty milestones + tabela e fontes, sem projeção | T18 |
| W3-06 | P1 | Frontend | W1-03,G0-02,W3-02 | RF-08: viewer lazy, revisão, source link seguro e fallback | T19 |
| W3-07 | P1 | Rails/Frontend | G0-04,W3-02 | RF-09: save/share, login return, owner scope, revalidação | T20 |
| W3-08 | P1 | Ads/Frontend | W3-02,G0-04 | RF-15: BannerSlot acima do header, disclosure, responsive creative, analytics isolado | T27 |
| W4-01 | P0 | Product/Analytics | G0-04 | RF-11: catálogo de eventos aprovado, alias/dedup/authority/retention | T23,T33 |
| W4-02 | P0 | Analytics/Frontend | W4-01,W2-04,W3-03 | RF-11: instrumentação por atributo, priority, compare, alternatives, fonte; sem PII e sem atribuir compra | T23 |
| W4-03 | P1 | Rails/Frontend | W1-02,W3-02 | RF-10: supplier sheet por relação autorizada/mercado/região | T21 |
| W4-04 | P1 | Rails/Frontend | W4-03,G0-04 | RF-10: RFQ existente com contexto produto/variante, consentimento e idempotência | T21,T22 |
| W4-05 | P1 | Analytics | W4-02,04,W3-08 | RF-11: dashboards de funil com denominadores e Ads segregado; validação de eventos em staging | T22,T23,T27 |
| X-01 | P0 | i18n/Frontend | todas W1–W4 | RF-12: keys e locales ativos, números/unidades e fallback em cada slice | T24 |
| X-02 | P0 | QA/UI | todas W2–W4 | RF-13/RNF-04/05: screenshots e a11y, 320–1440 px, teclado, touch, safe area | T25,T26 |
| X-03 | P0 | Security/Privacy | todas W1–W4 | RNF-01/02/09: RBAC, consent, source revocation, minimização, auditoria | T07,T20,T21,T23,T33 |
| W5-01 | P0 | QA | W1-07,W2-04,W3-08,W4-05,X-01–03 | RF-14: unit, request, contract, Jest, Playwright J01–J07, CI verde | T01–33 |
| W5-02 | P0 | Performance | W5-01 | RNF-03: carga staging 50k, EXPLAIN, p95, vitals, bundle e profiling | T28,T29,T32 |
| W5-03 | P0 | Ops/Tech lead | W5-02 | RNF-06/08: staging flags, rollback build/lote, runbook e smoke tests | T30 |
| W5-04 | P0 | Product/QA | W5-03 | aceite visual e comercial, revisão blockers, autorização release | T30 |

## Ordem operacional
G0 → W1 → W2 → W3 → W4 → W5, com W3-01 em paralelo com W2 após evidence; W4-01 e i18n podem começar cedo. Nenhuma dependência de direitos é contornada por dados sintéticos; sintéticos apenas para testes. Estimar esforço após inventário e ADR; não inventar prazos.

## Definition of Ready por task
Owner confirmado, RF/RNF/T e dependências aprovadas; critérios dados/quando/então; contrato e rollback; fonte/fixture autorizada; branch e baseline definidos.

## Definition of Done por task
Implementação mínima, RED/GREEN/refactor, evidências versionadas; CI aplicável verde; sem regressões ou duplicação de primitives; i18n/a11y/security conforme escopo; documentação e rollback. Marcar concluído apenas com commit e evidência. W5 é gate de release, não autorização automática de produção.

## Registro de execução sugerido
Task ID | status (todo/in_progress/blocked/review/done) | owner | PR/SHA | testes e exit codes | evidência | blockers | aceite. Não marcar tarefa como concluída com base apenas em documentação.
