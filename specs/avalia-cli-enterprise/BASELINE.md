# Baseline Verificado — Avalia Solar CLI Enterprise

**Data:** 2026-12-02  
**Branch:** `feat/avalia-cli-enterprise-completion` (`33f00e3a0`)

## Evidências de Ambiente e Testes

| Verificação | Resultado | Escopo |
|---|---|---|
| `bundle exec rails db:create db:schema:load db:migrate` | Aprovado | Stack isolada `avalia-mc-test` (PostgreSQL 14 + Redis 7), até `20261202040600` |
| `bundle exec rails zeitwerk:check` | Aprovado (`All is good!`) | Eager loading completo do Rails |
| `bundle exec rspec spec/requests/api/v1/admin/mission_control_*_spec.rb` | **48 examples, 0 failures** | `tasks`, `assignments`, `change_plans`, `diagnostics` |
| `pytest cli_anything/avalia/tests/test_mission_*.py test_spec035_ui_and_shell.py` | **60 passed** | 8 suítes offline do Mission Control + UI/Shell |
| `pytest cli_anything/avalia/tests/ --ignore=test_full_e2e.py` | **184 passed** | Suíte unitária completa da CLI Python |
| `AB0-1-back/db/schema.rb` | Versão `2026_12_02_040600` | Alinhado às migrations de Mission Control |

## Inventário Inicial de Componentes

- **TypedAdapters (`AB0-1-back/app/services/mission_control/typed_adapters.rb`):** 9 modelos (`Company`, `Product`, `Category`, `Article`, `Review`, `ChatLead`, `CompanyService`, `Brand`, `KnowledgeArticle`) e 17 operações tipadas.
- **Modelos Mission Control:** `MissionControlTask`, `MissionControlTaskEvent`, `MissionControlAssignment`, `MissionControlProposalReview`, `MissionControlChangePlan`, `MissionControlExecution`.
- **Estados atuais de `MissionControlTask`:** `backlog`, `planning`, `ready`, `blocked`, `cancelled`, `done`.
- **Departamentos atuais:** `companies`, `products`, `categories`, `reviews`, `crm`, `content`, `seo`, `media`, `analytics`, `localization`, `infrastructure`, `security`, `billing`, `other`.
- **ActiveAdmin (`AB0-1-back/app/admin/`):** 100 entradas (99 arquivos `.rb` no nível raiz + subdiretório `financing`).
- **Runtimes locais detectados no host:** `claude` (`2.1.334 (Claude Code)`), `codex` (`codex-cli 0.166.0`), `antigravity` (`/usr/local/bin/antigravity` — launcher Electron/IDE sem subcomando headless nativo).
- **CLI Python (`tools/avalia-cli`):** pacote `cli-anything-avalia==0.15.0` instalado em modo editável no venv `/home/felipe/.local/share/avalia-cli-venv`.

