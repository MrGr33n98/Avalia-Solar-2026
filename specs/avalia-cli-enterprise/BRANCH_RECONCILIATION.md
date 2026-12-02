# Reconciliação de Branches — Avalia Solar CLI Enterprise

**Data:** 2026-12-02  
**Branch de integração dedicada:** `feat/avalia-cli-enterprise-completion`  
**Base consolidada:** `origin/feat/mission-control-proposal-review` (`9536fd680bf060b2f3f49f087f173c6cf8f0d96f`)  
**Commit cherry-picked da PR #282:** `be2bb0a86692c7104980c2a4f5d7865f87cfe293` (`origin/feat/mission-control-typed-plans`)  
**Commit reconciliado:** `33f00e3a0`

## Estado Remoto Verificado

| Referência | SHA | Descrição |
|---|---|---|
| `origin/main` | `5f15499c7` | PR #280 (consolidado; árvore idêntica a `feb3c6b72`) |
| `origin/feat/mission-control-proposal-review` | `9536fd680` | Inclui #280, #281 (`9cc279a68`), #283 (`fe67c57e6`) e #284 (`9536fd680`) |
| `origin/feat/mission-control-typed-plans` | `be2bb0a86` | Inclui #280, #281 e PR #282 (`be2bb0a86`) |
| `origin/feat/mission-control-release-readiness` | `4f2173ca8` | Origem da PR #282 |
| `origin/feat/mission-control-local-execution` | `eb50c62ef` | Origem da PR #283 |
| `origin/feat/mission-control-typed-adapters` | `dba71f356` | Origem da PR #284 |

## Preservação de Trabalho Local

Antes da troca de branch, as alterações locais rastreadas em `feat/product-intelligence-enterprise-20261201` foram preservadas em `git stash` (`wip: preserve local changes on feat/product-intelligence-enterprise-20261201`), sem sobrescrever branches compartilhadas ou usar `force push`.

## Conflitos Resolvidos no Cherry-Pick (`be2bb0a86`)

- `.github/workflows/ci-mission-control.yml`: unificados os testes de `test_mission_execution.py` (PR #283) e `test_mission_diagnostics.py` (PR #282).
- `AB0-1-back/config/routes.rb`: mantidos `get 'agent/brief'`, `post 'apply'`, `get 'receipt'` (PR #283) e adicionados `get 'mission_control_diagnostics/readiness'` e `get 'mission_control_diagnostics/inventory'` (PR #282).
- `tools/avalia-cli/cli_anything/avalia/ui/mission.py`: preservados o comando/aba `Execuções` (PR #283) e o registro de `register_diagnostics_commands` (PR #282).
- `.github/workflows/ci-mission-control-rails.yml`: preservadas todas as specs de `mission_control_*_spec.rb` incluindo `mission_control_diagnostics_spec.rb`.

