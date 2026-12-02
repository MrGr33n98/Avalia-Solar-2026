# Cron Scheduler (`MissionControl::CronScheduler`)

- Validação estrita de expressões cron de 5 campos e timezones (`CronParser`).
- Persistência em `mission_control_cron_jobs` (default `enabled: false`) e histórico em `mission_control_cron_runs`.
- Lock distribuído via Redis (`SET key pid NX EX 300`) com `lock_key` único no banco.
- Política de misfire (`skip`, `run_once`), limite de orçamento (`budget_limit_cents`) e **Kill Switch** (`kill_switch: true`, que desativa o job e bloqueia reabilitação ou execução).
- CLI: `avalia cron list|create|validate|enable|disable|run-now|history|next-run|kill-switch`.

