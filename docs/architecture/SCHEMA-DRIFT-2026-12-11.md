# Regularização do `schema.rb` e drift entre os caminhos de instalação (11/12/2026)

## O que foi regularizado

Na `main` (`473114448`), o `schema.rb` estava na versão `2026_12_02_050600`. Ele não tinha as migrations
mais recentes, entre elas o ledger de ingestão (#394) e as colunas de 2FA (#406). O CI compensava rodando
`db:create db:schema:load db:migrate`.

O novo `schema.rb` (versão `2026_12_11_130000`) é exatamente o resultado desse caminho do CI, gerado em
PostgreSQL 14, a mesma versão do CI e do `docker-compose.yml`, e normalizado por uma volta de
load/dump.

| Verificação | Resultado |
|---|---|
| `db:schema:load` + `db:migrate` em base limpa | OK, com 8 tabelas novas: ledger (5), `market_company_presences`, `product_specification_evidences` e `saved_product_comparisons`; mais as colunas de 2FA |
| Volta de load e dump do novo `schema.rb` | Ponto fixo: a segunda volta é idêntica byte a byte |
| `db:migrate` a partir de base vazia, sem schema | OK: 493 migrations, saída 0 |
| `db:rollback STEP=31` (todas as migrations desde 01/12) e `db:migrate` | OK. Estrutura idêntica à do schema regularizado, comparando tabela a tabela por conjuntos de linhas |
| Linhas "removidas" no diff (`check_constraint` e um índice) | Continuam presentes. O PostgreSQL normaliza a expressão quando a constraint é recriada a partir do `schema.rb` (`ARRAY[...]::text[]` vira `ARRAY['x'::character varying::text, ...]`); a semântica não muda |

## Drift pré-existente, ainda não resolvido

Uma base criada **só por migrations** e uma base criada pelo **`schema.rb`** não são iguais. A diferença
existia antes deste PR e não é causada por ele:

| Área | Diferença |
|---|---|
| `platform_events` | As partições mensais são criadas pela migration conforme a data em que ela roda (`y2026m11` a `y2027m06` hoje, contra `y2026m07` a `y2026m10` no schema), e o `id` aparece como `bigint` em um caminho e `bigserial` no outro |
| `sales_activities` | Só pelas migrations: `duration_seconds`, `log_status` e dois índices |
| `sales_opportunity_competitors` | Só pelas migrations: `lost_to` e `won_against` |
| `sales_stage_histories` | Só pelas migrations: `company_id` e o índice correspondente |
| `sales_accounts`, `sales_opportunities` | Índices que só as migrations criam |
| `review_aggregates` | `nps_score` e `recommendation_rate` com precisão 5 pelas migrations e 4 pelo schema |
| Foreign keys | `conversation_proposal_links` tem `on_delete` e nomes diferentes; vários FKs de `sales_*` existem só de um lado |

**Por que não foi corrigido aqui.** Decidir qual lado é o correto exige comparar com o schema real de
produção. Isso pede uma leitura autorizada e read-only (`pg_dump --schema-only` ou `db:schema:dump`, fora
do container `ab0-backend`). Essa leitura não foi feita. Alterar migrations antigas ou o `schema.rb` sem
essa evidência seria inventar a verdade.

**BLOCKED_EXTERNAL:** dump do schema de produção, read-only e autorizado. Com ele em mãos, o próximo PR
traz migrations corretivas idempotentes para o lado divergente.
