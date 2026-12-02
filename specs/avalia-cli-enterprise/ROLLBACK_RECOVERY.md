# Rollback e Recovery Engine (`MissionControl::RecoveryEngine`)

- **Snapshots (`mission_control_snapshots`):** capturados atomicamente na execução (`ApplyChangePlan` e `BulkEngine`), registrando `before_state`, `after_state`, `reversibility` (`transactional`, `compensatable`, `irreversible_external`) e `recorded_updated_at`.
- **Planos de Compensação (`mission_control_compensation_plans`):**
  - `rollback_preview`: detecta se o registro foi alterado posteriormente (`stale_record_detected`) e bloqueia automaticamente efeitos `irreversible_external` (`status: 'blocked_irreversible'`).
  - `rollback_approve`: exige operador admin e digest exato.
  - `rollback_apply`: exige MFA (`LocalOperatorMfa.consume!`) e `acknowledge_stale: true` caso o registro tenha sofrido alteração concorrente; move a tarefa vinculada para `compensated` com trilha de eventos.
- **Dead Letter Queue (`mission_control_dead_letters`):** captura falhas isoladas com `retry_count`, `max_retries`, backoff exponencial e replay idempotente via `avalia mission retry <id>`.

