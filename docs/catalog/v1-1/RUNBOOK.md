# Runbook — Ingestão de painéis V1.1

Comandos em `avalia products solar-panels`. R0 não escreve; R2 exige `--reason`, `--actor-email` e plano aprovado. Dataset, proveniência, PDFs e planos ficam fora do Git (`documents/`).

## 1. Validar a fonte (R0)
```bash
avalia --json products solar-panels validate --csv documents/dataset_apenas_specs.csv \
  --provenance-csv documents/Avalia_Solar_Proveniencia_SEM_PRECOS_INTERNA.csv
avalia --json products solar-panels preview --csv documents/dataset_apenas_specs.csv --limit 20
```

## 1b. Snapshot do catálogo do ambiente-alvo (R0, ADR-0014)
```bash
avalia --json [--env prod] products solar-panels snapshot-export --output documents/<snapshot-novo> \
  --page-size 500 [--confirm-prod-read-only]
avalia --json products solar-panels snapshot-verify --dir documents/<snapshot-novo>
```
Use o snapshot no `dry-run --snapshot-dir` somente se o manifesto tiver `complete: true`. Se uma entidade
sair `consistent: false`, houve escrita durante a leitura: repita a exportação.

## 2. Gerar o plano imutável (R0)
```bash
avalia --json products solar-panels dry-run \
  --csv documents/dataset_apenas_specs.csv \
  --provenance-csv documents/Avalia_Solar_Proveniencia_SEM_PRECOS_INTERNA.csv \
  --full-source documents/dataset_solar_completo.csv \
  --templates <spec_templates.jsonl do ambiente-alvo | contrato de seeds> \
  --snapshot-dir <snapshot R0 do ambiente-alvo> \
  --seed-contract AB0-1-back/spec/fixtures/files/catalog/solar_panel_seed_contract.json \
  --pdfs-dir documents/pdfs --decisions <decisões curadas> \
  --target-environment <local|staging|prod> --report-dir documents/<novo-diretório>
```
O comando gera 15 artefatos: `manifest.json`, `plan.json`, `plan_items.jsonl`, `blocked_items.csv`, `power_mismatches.csv`, `identity_conflicts.csv`, `entity_pareto.{json,csv}`, `brand_reconciliation.json`, `category_resolution.json`, `attribute_matrix.{json,csv}`, `spec_validation.json`, `datasheet_inventory.jsonl` e `quality_report.json`.

Decisões (`--decisions`): JSON com `category.category_id` e `brands[]` (`reported_entity`, `brand_id`, `reviewer`, `evidence`). Sem decisão, a linha fica bloqueada. Correspondência textual nunca aprova marca.

**Insumos e reprodutibilidade.** O `manifest.json` registra em `inputs` o nome do arquivo, o sha256 e o tamanho
de cada insumo: dataset, proveniência, fonte completa, templates, contrato de seeds, decisões e evidência de
variantes. Registra também o sha256 de cada arquivo do snapshot, a quantidade de PDFs, o
`target_environment` e o `normalizer_version`. Caminhos locais não entram, então o manifesto vale em
qualquer checkout. Os 15 artefatos são reprodutíveis byte a byte com os mesmos insumos, porque a duração da
execução fica só na saída do comando. Para conferir se os insumos atuais ainda são os do plano, use
`catalog_pipeline.verify_plan_inputs(plano, **insumos)`, que devolve os nomes divergentes.

**Produtos já existentes.** Com `products.jsonl` no snapshot, a verificação bloqueia para revisão, sem fundir
nem escolher:
- SKU igual: `existing_product_sku:<id>`;
- modelo compacto (pelo menos 5 caracteres) contido no nome ou igual ao SKU de um produto existente:
  `existing_product_model_review:<id>`.

O resultado fica em `existing_catalog_check`, no manifesto e no `quality_report.json`, com um destes status:
- `complete`: só quando o manifesto do snapshot comprova `complete: true`;
- `incomplete`: o snapshot existe, mas não comprova que está completo;
- `unavailable`: não há `products.jsonl`.

Antes de aplicar em um ambiente compartilhado, exija `complete`. No ledger, o
`SKU_EXISTS_WITHOUT_IDENTITY` continua sendo a última barreira.

## 2b. Empacotar (R0)
```bash
avalia --json products solar-panels package --plan <dir do plano> --output documents/<novo-diretório> \
  --category-id <id validado> --category-evidence "<evidência>"
```
Gera `ready/review/quarantine_items.csv`, `brand_inventory.csv`, a proposta de marcas, `batches/` (homologação de 20 e lotes de 100), os modelos de decisão e `SHA256SUMS`.

## 3. Aprovar (R2, aprovador)
```bash
avalia --json products solar-panels approve --plan <dir> --actor-email <admin aprovador> --reason "<motivo>"
```
A aprovação vale só para o ambiente atual e para o digest do plano. Qualquer mudança em arquivo, template, decisão ou ambiente gera `PLAN_STALE` ou `TEMPLATE_DRIFT`.

## 4. Aplicar e retomar (R2, operador ≠ aprovador)
```bash
avalia --json products solar-panels apply  --plan <dir> --reason "<motivo>" --limit 10            # dry-run: lotes previstos
avalia --json products solar-panels apply  --plan <dir> --run-id <uuid> --actor-email <operador> --reason "<motivo>" --limit 10 --apply
avalia --json products solar-panels resume --plan <dir> --run-id <uuid> --actor-email <operador> --reason "<motivo>" --limit 10 --apply
avalia --json products solar-panels status --run-id <uuid>
avalia --json products solar-panels audit  --run-id <uuid>
```
- **Lotes:** 20 no piloto, no máximo 100. A execução tem um único worker (advisory lock; uma segunda execução recebe `RUN_LOCKED`).
- **Queda no meio do lote:** o item em curso sofre rollback; os itens já commitados continuam `created`. O `resume` marca o lote órfão como `interrupted` e continua do primeiro item pendente.

### MFA e kill switch (ADR-0013)
Em staging e produção, `approve`, `apply`/`resume --apply` e `rollback --apply` exigem `--otp <6 dígitos>`
do próprio AdminUser. A senha vem de `AVALIA_ADMIN_PASSWORD` ou de um prompt oculto.
`CATALOG_INGESTION_KILL_SWITCH=true` suspende aprovação e aplicação. Rollback, status e auditoria
continuam disponíveis.

## 5. Rollback (R0 → R2)
```bash
avalia --json products solar-panels rollback --run-id <uuid> --actor-email <operador> --reason "<motivo>"          # plano
avalia --json products solar-panels rollback --run-id <uuid> --actor-email <operador> --reason "<motivo>" --apply  # arquiva
```
- Arquiva só drafts criados pela execução que continuam inalterados e sem dependências.
- Produtos publicados, editados, com review/favorito/vínculo de empresa ou de outra execução ficam como `rollback_blocked`.
- Não há hard delete. Repetir é no-op.

## 6. Transporte
- **Obrigatório:** `AVALIA_CATALOG_GATEWAY_CMD` (lista JSON) apontando para um container efêmero do backend, ex.: `["docker","run","--rm","-i",...,"bundle","exec","rails","runner","script/catalog_ingestion_gateway.rb"]`. Sem ele, a CLI recusa (fail-closed). Não há padrão com `docker exec` no container da aplicação.
- **`--env prod`:** sempre recusado pela CLI.
- **Produção no Rails:** só aceita escrita com `CATALOG_INGESTION_PRODUCTION_AUTHORIZED_PLAN=<plan_sha256>`, depois da autorização humana (W7).
- **Memória:** não rodar `rails runner` dentro do container `ab0-backend` de produção (risco de OOM registrado). Usar um container efêmero.

## 7. Gates antes de qualquer ambiente compartilhado
1. CI verde.
2. Migration ensaiada (up/down) com backup restaurável.
3. Templates estruturados presentes no alvo; o snapshot de produção de 10/12 tem só 13 dos 25.
4. Decisões de marca e categoria revisadas.
5. Direitos de datasheet e da base aprovados antes de qualquer publicação.
6. Piloto de 20 em staging.
7. Autorização expressa.
