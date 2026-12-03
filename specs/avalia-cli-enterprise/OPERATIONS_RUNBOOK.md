# Runbook Operacional — Avalia Solar Mission Control

## 1. Saúde e Diagnóstico
```bash
avalia mission health
avalia mission readiness
avalia mission parity
avalia mission audit --risk R4
```

## 2. Parada de Emergência (Kill Switch)
- Desativar flag `MISSION_CONTROL_LOCAL_APPLY_ENABLED=false` no ambiente.
- Ativar kill switch em cron job suspeito: `avalia cron kill-switch <job_id>`.
- Pausar/revogar agente imediatamente: `avalia agents revoke <agent_id> --reason "Incidente"`.
- Pausar/cancelar lote em execução: `avalia bulk pause <batch_id>` ou `avalia bulk cancel <batch_id>`.

## 3. Recuperação de Falhas e Rollback
1. Consultar falhas na DLQ: `avalia mission failed`
2. Reprocessar item elegível (idempotente): `avalia mission retry <dlq_id>`
3. Gerar plano de compensação para execução reversível: `avalia mission rollback-preview <execution_id>`
4. Aprovar digest e aplicar com MFA: `avalia mission rollback-approve <plan_id> --digest <sha> --reason "..."` -> `avalia mission rollback-apply <plan_id> --digest <sha>`
5. Se `stale_record_detected == true`, inspecionar alteração concorrente antes de passar `--acknowledge-stale`.
6. Recuperar leases de agentes expirados: `POST /api/v1/admin/mission_control_agents/recover_leases`.

