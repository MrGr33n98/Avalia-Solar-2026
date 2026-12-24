# Checkpoint — Catálogo de painéis V1.1 (pipeline offline + ledger)

> Arquivo de retomada. Atualize ao concluir cada etapa. Fonte de verdade do estado é o Git + CI; este arquivo só indica onde continuar.

- Branch: `feat/catalog-pipeline-v1-1` (base `origin/main` @ `b048cc7dc`, que contém #387–#391)
- Worktree local: `/tmp/avalia-catalog-engine-v1-1`
- Dados reais (fora do Git): `<repo principal>/documents/` — `dataset_apenas_specs.csv` (11.902), `dataset_solar_completo.csv` (fonte bruta de potência/eficiência), `Avalia_Solar_Proveniencia_SEM_PRECOS_INTERNA.csv`, `pdfs/`, `catalog-dump-snapshot-20261210/`
- RSpec local: imagem `ab0-backend-test:latest`, rede `spec027-test`, Postgres `spec027-pg`, banco isolado `avalia_catalog_ledger_test`
- "7 comandos" = validate, preview, dry-run, apply, status, audit, rollback (+ approve/resume). "15 artefatos" = `catalog_pipeline.ARTIFACTS` + manifest.json.

## Etapas

| # | Etapa | Estado |
|---|---|---|
| 1 | Matriz dataset × seeds Rails × snapshot | concluída no pipeline (`attribute_matrix.*`) |
| 2 | Tipos/unidades/precisão | concluída (`spec_validation.json`); achado: 8.375 potências são faixa de família |
| 3 | Equivalência Python × Rails | concluída (valores + digest de templates) |
| 4 | Integração dump/reconciliation/spec_validation/datasheets | concluída (`catalog_pipeline.build_plan`) |
| 5 | 15 artefatos | concluída — `documents/catalog-plan-v1-1-20261210-prod/` |
| 6 | 7 comandos CLI | concluída (validate, preview, dry-run, apply, status, audit, rollback + approve/resume) |
| 7 | Execução integral 11.902 | concluída — plano prod `09c1ad1b…` (52 s sem PDFs, 243 s com PDFs) |
| 8 | Pareto 1.342 entidades | concluída (`entity_pareto.*`) |
| 9 | Inventário de datasheets | concluída — 5.359 válidos, 13 rejeitados, 14 órfãos |
| 10 | Plano imutável não autorizado | concluída — 0 elegíveis (sem decisões), `import_authorized=false` |
| 11 | Ledger Rails + idempotência + resume + rollback | concluída, commit 8d94def58, RSpec 87/87 |
| 12 | E2E + piloto local | concluída — `avalia_catalog_pilot`, ver RELATORIO.md §3 |
| 13 | Docs, commits, PR, CI | concluída — PR #394 |
| 14 | Piloto staging de 20 | BLOQUEADO — isolamento não comprovado (ver STAGING-BLOQUEIO.md); nenhuma escrita |

## Fase operacional (10/12/2026)
- Curadoria de 501 marcas: pacote em documents/catalog-brand-curation-v1-1-20261210 (validado no BulkEngine, não executado).
- ADR-09 famílias/variantes implementado; plano v2 7e2aa623… (7.740 aptos).
- Correções: reset-password (token no fragmento) e status de brand.create/update_aliases.
