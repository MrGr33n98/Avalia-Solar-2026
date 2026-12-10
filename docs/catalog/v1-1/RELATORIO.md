# Relatório — Catálogo de painéis V1.1 (10/12/2026)

Estados: **implemented** e **tested** localmente. **merged**, **deployed**, **imported** e **published** = não. Dados reais, planos e decisões ficam em `documents/` (fora do Git); aqui entram apenas agregados.

## 1. Arquitetura entregue
`dataset → catalog_pipeline.build_plan (R0) → plano imutável + 15 artefatos → approve (ledger) → apply/resume por lotes (Gateway Rails → PersistProduct + UpsertService, transação por item) → status/audit → rollback em duas etapas`.

## 2. Execução integral real (R0) — plano não autorizado para produção
Fontes:
- `dataset_apenas_specs.csv`: 11.902 linhas, sha256 `cec022214a2f24cab6d16b6593898e789b872d5511b3b47e6df5216825177e34`.
- Proveniência: 11.902 linhas.
- `dataset_solar_completo.csv`: 11.931 linhas; 29 IDs não estão no dataset.

Templates do snapshot de produção (13). Plano `09c1ad1bd09ca024c7c7dd333a3b20c97d99bff3f155665cc6fd729b8b96f621`.

| Métrica | Resultado |
|---|---:|
| Linhas / IDs únicos | 11.902 / 11.902 |
| Elegíveis | **0** (nenhuma decisão de marca ou categoria aprovada; produção tem 3 marcas) |
| Conflito fabricante × modelo | 734 |
| Divergência potência × modelo | 239 |
| Potência que é faixa de família | 8.375 (+16 faixas invertidas) |
| Eficiência que é faixa | 7.863 |
| Tecnicamente limpas (só faltam decisões), alvo com 25 templates | 2.280 |
| Entidades declaradas | 1.342 — Pareto: classe A = 606 entidades (9.516 produtos), B = 385 (1.790), C = 351 (596); top 10 = 409 produtos; 157 entidades com 1 produto |
| Datasheets | 5.359 PDFs com marcadores válidos (`rights_pending`), 13 rejeitados, 6.530 linhas sem PDF, 14 PDFs órfãos |
| Direitos na proveniência | 11.902 `pendente` |
| Duração | 52 s sem PDFs (meta ≤ 120 s: **ok**); 243 s com hash de 9,4 GB de PDFs; pico de 228 MB de RAM |

Matriz de atributos (`attribute_matrix.*`):
- Em produção existem só os 13 templates do seed enterprise.
- Com produção como alvo, só 4 atributos do dataset têm template (`potencia_wp`, `eficiencia_pct`, `garantia_produto_anos`, `peso_kg`).
- 15 atributos ficam sem template, entre eles os 12 estruturados ainda não semeados em produção e `bifacial`, `max_system_voltage_v`, `height_mm`, `width_mm`, `depth_mm`, que não têm template em nenhum seed.
- A coluna `Spec_Temperature` (8.613 linhas preenchidas) não é consumida pelo normalizador.
- Um peso tem 7 casas decimais e passa da escala do Rails; a linha fica bloqueada.

## 3. Piloto local (banco descartável `avalia_catalog_pilot`, RAILS_ENV=test)
Decisões `local_pilot`, só para esse banco: marca SoliTek e categoria criadas localmente, sem valor editorial. O fluxo completo passou pela CLI real e pelo Gateway Rails.

| Passo | Resultado |
|---|---|
| approve (aprovador) | run `635f34f5-886b-4892-9d97-949c77f2124e`, 30 pendentes, plano `cbffea14…` |
| apply pelo aprovador | recusado com `SEGREGATION_REQUIRED` (exit 2) |
| 2 lotes de 10 (operador) | 20 `created`; 10 pendentes (`partial`); lotes de 6 s e 9 s no Rails |
| Política comercial | 20 draft, preço nulo, `price_mode` hidden, `featured` false; 214 specs tipadas; 20 identidades |
| Replay (novo plano/execução `74d5749f…`) | 20 `already_applied`, **0** produtos novos |
| Alteração externa | 1 publicado + 1 editado |
| rollback (plano → apply) | 18 arquivados; `NOT_DRAFT` e `MODIFIED_EXTERNALLY` bloqueados; status `rollback_partial` |
| rollback repetido | no-op |
| Efeitos colaterais | 0 leads, 0 reviews, 0 vínculos de empresa; nenhum hard delete (20 produtos persistem) |
| Benchmark lote 100 (run `976d4f33…`) | 100 criados em **68 s** — meta ≤ 60 s **não atingida** neste ambiente |

Queda após commit e retomada (T12) e corrida concorrente (T10, via advisory lock) estão provadas em RSpec, não no piloto via container.

## 4. Matriz de testes
| Camada | Comando | Resultado |
|---|---|---|
| Python CLI | `pytest cli_anything/avalia/tests` | 306 passed |
| Rails ledger/policy/paridade/visibilidade | `rspec spec/services/solar_panel_ingestion spec/policies/solar_panel_ingestion_policy_spec.rb spec/models/product_specification_catalog_parity_spec.rb spec/requests/api/v1/catalog_ingestion_visibility_spec.rb` | 91 examples, 0 failures |
| Regressão sitemap/filtros | `rspec spec/requests/api/v1/sitemaps_spec.rb spec/requests/api/v1/products_filtering_spec.rb` (no mesmo run) | 138 examples, 0 failures |
| Migration | `db:migrate` → `db:rollback` → `db:migrate` em banco descartável | ok |
| RuboCop (arquivos novos) | `rubocop app/services/solar_panel_ingestion app/models/catalog_* app/policies/solar_panel_ingestion_policy.rb` | 0 ofensas |
| Brakeman | `brakeman -q -w2` | 18 avisos preexistentes, nenhum em arquivo novo |

Cobertura T01–T30:
- **Coberto:** T01, T02, T03, T04, T05, T07, T08, T09, T10, T11, T12, T13, T14, T15, T16, T17, T24 (busca MCP), T25 (parcial: marcadores e hash, sem MIME/scanner), T26 (parcial: dry-run real e lote 100), T27 (up/down) e T29 (piloto).
- **Não executado:** T18–T23 (frontend/E2E Playwright de superfícies), T28 (staging) e T30 (parcial: sem fuzzing de payload).

## 5. Bloqueadores e gaps (go/no-go: **NO-GO** para qualquer escrita fora de ambiente descartável)
1. **Decisões de marca e categoria:** nenhuma aprovada. As 1.342 entidades não têm correspondência entre as 3 marcas de produção. Exige curadoria humana, priorizada pelo Pareto.
2. **Famílias com faixa de potência (70% da base):** precisa de decisão editorial — dividir em variantes por potência ou modelar a família como produto. Hoje ficam bloqueadas.
3. **Templates estruturados ausentes em produção:** rodar `SolarPanelStructuredSeed` (agora com 17 templates, todos os atributos do dataset cobertos) em staging e produção é escrita e exige autorização.
4. **G11 — visibilidade:** `Product.visible` exige `featured IN (true, NULL)`. Um painel importado com `featured=false` não aparece nesse escopo mesmo depois de publicado. Precisa de decisão antes da publicação (não altera ranking).
5. **Performance (débito técnico P2, aceito para a V1.1):** lote de 100 em 68 s (meta original de 60 s). Hipótese não verificada: `Category#update_metrics!` por produto.
6. **Direitos:** proveniência e PDFs com direitos `pendente`. Publicar datasheets ou republicar a base exige aprovação.
7. **Sem staging no CLI:** ambientes `local` e `prod`. O piloto de 20 em staging (W6-02) depende de ambiente e de autorização.
8. **Ledger de decisões:** as decisões entram no plano por digest, mas ainda não há tabela de decisões auditável (W2-02 parcial).
9. **Sem E2E de frontend:** Playwright, quick filters, paridade visual e JSON-LD (W5-02 a W5-05) não foram exercitados nesta missão.

## 6. Próximas ações humanas
1. Revisar e fazer merge do PR. O merge em `main` dispara `cd-production` e aplica a migration aditiva do ledger, sem escrita de produtos.
2. Curar decisões de marca para as entidades classe A e decidir o tratamento de famílias com faixa de potência.
3. Autorizar o seed estruturado em staging e depois em produção.
4. Autorizar o piloto de 20 em staging, com backup e janela.
5. Aprovar direitos de base e datasheets antes de qualquer publicação.

## 7. Pacote de ingestão (pós-relatório)
Ver `PACOTE-INGESTAO.md`. O plano definitivo `b74f3c4e…` tem 2.280 aptos, 8.178 em revisão e 1.444 em quarentena. O lote de homologação tem 20 itens (SoliTek), seguido de 23 lotes progressivos. Comandos exatos em `documents/catalog-ingestion-package-v1-1-20261210/COMMANDS.md`.
