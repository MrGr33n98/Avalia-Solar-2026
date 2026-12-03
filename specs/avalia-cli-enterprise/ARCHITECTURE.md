# Arquitetura Enterprise — Avalia Solar Mission Control

## Camadas Reais Implementadas

1. **CLI / TUI / JSON API (`tools/avalia-cli/cli_anything/avalia/`)**
   - `avalia_cli.py`, `ui/mission.py`, `ui/mission_tui.py` (Command Center 20 módulos)
   - `ui/mission_tasks.py`, `ui/mission_agents.py`, `ui/mission_approvals.py`, `ui/mission_plans.py`, `ui/mission_execution.py`, `ui/mission_diagnostics.py`
   - `ui/mission_media.py`, `ui/mission_bulk.py`, `ui/mission_agents_mgmt.py`, `ui/mission_workflows.py`, `ui/mission_recovery.py`
   - `runtimes/` (`ClaudeCodeRuntime`, `AntigravityRuntime`, `InternalRuntime`)

2. **Governance, Risk & Security (`AB0-1-back/app/services/mission_control/`)**
   - `RiskPolicy` (`R0..R4`, `BLOCKED`)
   - `SecretRedactor` (redação recursiva de senhas, tokens, OTPs, JWTs)
   - `AuditLogger` (`MissionControlAuditLog` append-only com `correlation_id`)
   - `SafeJsonParser` (rejeita chaves duplicadas, profundidade > 3, controle e payload > 16KB)
   - `LocalOperatorMfa` (TOTP com replay guard em `admin_users.mission_control_otp_consumed_at`)

3. **Change Management & Domain Adapters (`AB0-1-back/app/services/mission_control/adapters/`)**
   - `Catalog`, `AuxiliaryCatalog`, `SchemaValidator`
   - `Handlers::CompaniesHandler`, `Handlers::CatalogHandler`, `Handlers::ModerationContentHandler`, `Handlers::CRMEcosystemHandler`, `Handlers::AuxiliaryHandler`
   - `BuildChangePlan`, `ApplyChangePlan`

4. **Engines de Escala, Orquestração e Confiabilidade**
   - `ResourceReader` (leitura segura de 87 recursos ActiveAdmin + hubs + Buyer Intent)
   - `MediaEngine` (`MissionControlMediaUpload` + Active Storage)
   - `BulkEngine` + `BulkBatchWorker` (`MissionControlBulkBatch`, `MissionControlBulkItem`)
   - `AgentOrchestrator` (`MissionControlAgent`, `MissionControlAgentRun`)
   - `WorkflowEngine` (`MissionControlWorkflow`, `MissionControlWorkflowRun`)
   - `CronScheduler` + `CronParser` (`MissionControlCronJob`, `MissionControlCronRun`)
   - `RecoveryEngine` (`MissionControlSnapshot`, `MissionControlCompensationPlan`, `MissionControlDeadLetter`)
   - `AdminParityMatrix`, `AdminRouteInventory`, `ReleaseReadiness`

