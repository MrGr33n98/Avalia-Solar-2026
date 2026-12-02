# Avalia Solar CLI — Enterprise A+++ / Mission Control

**Versão:** 1.0  
**Classificação:** Enterprise Agent-Native Administration Platform  
**Branch de Integração:** `feat/avalia-cli-enterprise-completion`  

Este diretório consolida a especificação, arquitetura, matriz de paridade ActiveAdmin, contratos de segurança, evidências de testes e runbooks operacionais da plataforma **Avalia Solar CLI & Mission Control**.

## Índice Documental

- [PRD.md](PRD.md) — Visão de produto, North Star (`avalia mission open`) e escopo
- [ARCHITECTURE.md](ARCHITECTURE.md) — Arquitetura Enterprise Rails + Python CLI/TUI + Sidekiq + Redis + PostgreSQL
- [BRANCH_RECONCILIATION.md](BRANCH_RECONCILIATION.md) — Reconciliação das PRs #280–#284
- [BASELINE.md](BASELINE.md) — Baseline inicial verificada
- [REQUIREMENTS.md](REQUIREMENTS.md) — Requisitos Funcionais (RF-001..RF-010) e Não Funcionais
- [USER_JOURNEYS.md](USER_JOURNEYS.md) — Jornadas operacionais E2E
- [USER_STORIES.md](USER_STORIES.md) — User Stories e critérios de aceite
- [TASKLIST.md](TASKLIST.md) — Backlog executável MC-001..MC-180
- [ADAPTER_CONTRACTS.md](ADAPTER_CONTRACTS.md) — Catálogo fechado de adapters tipados e schemas
- [ACTIVEADMIN_PARITY_MATRIX.csv](ACTIVEADMIN_PARITY_MATRIX.csv) — Matriz automatizada de paridade (100% classificado)
- [COMMAND_INVENTORY.md](COMMAND_INVENTORY.md) — Inventário de grupos e comandos da CLI
- [AGENT_RUNTIME.md](AGENT_RUNTIME.md) — Agent Registry, Claude Code, Antigravity e Internal Runtime
- [WORKFLOW_ENGINE.md](WORKFLOW_ENGINE.md) — Engine de Workflows declarativos DAG
- [CRON_SCHEDULER.md](CRON_SCHEDULER.md) — Scheduler com lock distribuído e kill switch
- [MEDIA_ENGINE.md](MEDIA_ENGINE.md) — Upload seguro, validação MIME/dimensões, quarentena e Active Storage
- [BULK_OPERATIONS.md](BULK_OPERATIONS.md) — Importação CSV/JSON em massa, digest e DLQ
- [ROLLBACK_RECOVERY.md](ROLLBACK_RECOVERY.md) — Snapshots, compensação MFA e Dead Letter Queue
- [UI_UX_SPEC.md](UI_UX_SPEC.md) — Especificação TUI A+++ (20 módulos, IBM Carbon / Swiss Design)
- [SECURITY_MODEL.md](SECURITY_MODEL.md) — RBAC, Risk Policy R0..R4, MFA e isolamento de credenciais
- [THREAT_MODEL.md](THREAT_MODEL.md) — Modelo de ameaças e mitigações verificadas
- [TEST_STRATEGY.md](TEST_STRATEGY.md) — Estratégia de testes Rails + Python + Segurança + Paridade
- [OBSERVABILITY.md](OBSERVABILITY.md) — Logs estruturados, Correlation IDs, Health e Métricas
- [MIGRATION_PLAN.md](MIGRATION_PLAN.md) — Plano de migrations reversíveis (`20261202050000`–`050600`)
- [RELEASE_READINESS.md](RELEASE_READINESS.md) — Gates A–G e bloqueios reais para Staging/Produção
- [OPERATIONS_RUNBOOK.md](OPERATIONS_RUNBOOK.md) — Runbook operacional e recuperação de incidentes
- [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) — Estado consolidado de entrega e métricas separadas
- [EVIDENCE.md](EVIDENCE.md) — Evidências verificáveis de execução de testes e checks

