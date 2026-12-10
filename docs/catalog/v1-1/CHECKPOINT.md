# Checkpoint — Catálogo de painéis V1.1 (pipeline offline + ledger)

> Arquivo de retomada. Atualize ao concluir cada etapa. Fonte de verdade do estado é o Git + CI; este arquivo só indica onde continuar.

- Branch: `feat/catalog-pipeline-v1-1` (base `origin/main` @ `b048cc7dc`, que contém #387–#391)
- Worktree local: `/tmp/avalia-catalog-engine-v1-1`
- Dados reais (fora do Git): `<repo principal>/documents/` — `dataset_solar_completo.csv`, `Avalia_Solar_Proveniencia_SEM_PRECOS_INTERNA.csv`, `pdfs/`, `catalog-dump-snapshot-20261210/` (snapshot R0 de produção, 13 templates)
- RSpec local: imagem `ab0-backend-test:latest`, rede `spec027-test`, Postgres `spec027-pg`, banco isolado `avalia_catalog_ledger_test`

## Etapas

| # | Etapa | Estado |
|---|---|---|
| 1 | Matriz dataset × seeds Rails × snapshot (17 atributos) | parcial — contrato dos seeds em `spec/fixtures/files/catalog/solar_panel_seed_contract.json`; falta cruzar com dataset e snapshot |
| 2 | Validação de tipos/unidades/precisão dos 17 atributos | parcial — tipos cobertos pela fixture de paridade; falta unidades/precisão por atributo |
| 3 | Equivalência Python × Rails (fixture compartilhada) | concluída — `spec_value_cases.json`; RSpec 58/58, pytest 292/292 (2026-12-10) |
| 4 | Integração dump/reconciliation/spec_validation/datasheets | pendente |
| 5 | 15 artefatos | pendente |
| 6 | 7 comandos CLI | pendente |
| 7 | Execução integral 11.902 | pendente |
| 8 | Pareto 1.342 entidades | pendente |
| 9 | Inventário de datasheets | pendente |
| 10 | Plano imutável não autorizado | pendente |
| 11 | Ledger Rails + idempotência + resume + rollback (ambiente isolado) | pendente |
| 12 | E2E + piloto local | pendente |
| 13 | Docs, commits, PR, CI | pendente |
| 14 | Piloto staging 20 produtos | bloqueado — exige aprovação humana dos gates |
