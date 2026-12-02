# Observabilidade (`MissionControlObservabilityController` & `AuditLogger`)

- **Health Check:** `GET /api/v1/admin/mission_control_observability/health` (API, PostgreSQL, Redis/NullRedis, Sidekiq, contagens de tarefas abertas, agentes ativos, DLQ pendente, lotes em execução).
- **Métricas:** `GET /api/v1/admin/mission_control_observability/metrics` (distribuição de tarefas por status/departamento, custo acumulado de agentes, runs de workflow, cron jobs ativos, logs de auditoria).
- **Auditoria Persistente:** `GET /api/v1/admin/mission_control_observability/audit` (`MissionControlAuditLog` append-only com `correlation_id`, `actor_type`, `actor_id`, `action`, `risk_tier`, `details` redigidos via `SecretRedactor`).
- **Logs Estruturados:** eventos JSON (`event: "mission_control.audit"`) emitidos no `Rails.logger` com `correlation_id`.
- **CLI:** `avalia mission health`, `avalia mission audit`, `avalia mission parity`.

