# Plano de Migrations — Enterprise Mission Control

Todas as migrations abaixo são **100% reversíveis** e foram validadas com `rails db:migrate -> rails db:rollback STEP=7 -> rails db:migrate` e `rails db:schema:dump` na stack isolada `avalia-mc-test`:

1. `20261202050000_evolve_mission_control_tasks_enterprise.rb` — 17 estados enterprise, `parent_task_id`, `owner_id`, `due_at`, `sla_minutes`, `retry_count`, `max_retries`, `locked_by`, `locked_at`, `metadata`, `mission_control_task_dependencies`.
2. `20261202050100_create_mission_control_agents.rb` — `mission_control_agents` e `mission_control_agent_runs`.
3. `20261202050200_create_mission_control_media_uploads.rb` — `mission_control_media_uploads`.
4. `20261202050300_create_mission_control_bulk_batches.rb` — `mission_control_bulk_batches` e `mission_control_bulk_items`.
5. `20261202050400_create_mission_control_workflows_and_crons.rb` — `mission_control_workflows`, `mission_control_workflow_runs`, `mission_control_cron_jobs`, `mission_control_cron_runs`.
6. `20261202050500_create_mission_control_recovery_and_audit.rb` — `mission_control_snapshots`, `mission_control_compensation_plans`, `mission_control_dead_letters`, `mission_control_audit_logs`.
7. `20261202050600_expand_mission_control_change_plans_and_executions.rb` — colunas `risk_tier`, `mfa_required`, `reversibility`, `correlation_id`, `side_effects`.

