# Estratégia de Testes — Mission Control Enterprise

## Suítes Automatizadas
1. **Rails Request, Contract, Parity & Security Specs (`AB0-1-back/spec/requests/api/v1/admin/`):**
   - `mission_control_tasks_spec.rb` (Kanban, versionamento, concorrência)
   - `mission_control_assignments_spec.rb` (leases, tokens, revogação, review queue)
   - `mission_control_change_plans_spec.rb` (diff, digests, MFA, replay, 17 adapters piloto)
   - `mission_control_diagnostics_spec.rb` (readiness fail-closed, route inventory)
   - `mission_control_enterprise_adapters_spec.rb` (descoberta de capacidades, multi-campo, ciclos, R4)
   - `mission_control_engines_spec.rb` (Media, Bulk, Agents, Workflows, Cron, Recovery/Rollback, Observability)
   - `mission_control_parity_spec.rb` (Gate CI de 100% de paridade ActiveAdmin + DAG + ResourceReader)
   - `mission_control_security_spec.rb` (isolamento de token, stale rollback, bulk pause/resume, cross-dept, SQL block)
2. **Python CLI, Runtimes & TUI Tests (`tools/avalia-cli/cli_anything/avalia/tests/`):**
   - `test_mission_*.py`, `test_spec035_ui_and_shell.py`, `test_enterprise_mission.py`, `test_core.py`, etc.
3. **CI Gates:** `.github/workflows/ci-mission-control-rails.yml` e `.github/workflows/ci-mission-control.yml`.

