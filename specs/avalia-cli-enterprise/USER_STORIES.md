# User Stories e Critérios de Aceite (US-001..US-020)

| ID | Descrição | Pontos | Cobertura Implementada |
|---|---|---:|---|
| US-001 | Consultar todos os recursos administrativos pela CLI | 8 | `avalia resource list/show/hub` + `ResourceReader` (100% dos recursos) |
| US-002 | Cadastrar empresas sem ActiveAdmin gráfico | 8 | Adapter `company.create` + `company.update_profile` + `plan-build/apply` |
| US-003 | Cadastrar produtos individualmente e em massa | 13 | `product.create` + `avalia bulk` (CSV/JSON) |
| US-004 | Inspecionar diff antes de autorizar alterações | 5 | `plan-build`, `plan-show`, TUI Diff Inspector |
| US-005 | Atribuir tarefas ao Claude Code | 8 | `ClaudeCodeRuntime` (`claude -p --output-format json`) + `agent-assign` |
| US-006 | Atribuir tarefas ao Antigravity | 8 | `AntigravityRuntime` (Context Pack isolado + protocolo manual documentado) |
| US-007 | Aprovar operações sensíveis com MFA | 5 | `LocalOperatorMfa` + `ApplyChangePlan` + `RecoveryEngine` |
| US-008 | Consultar recibos de execução | 3 | `avalia mission execution-show` + `mission_control_executions` |
| US-009 | Recuperar tarefas interrompidas | 8 | `AgentOrchestrator.recover_expired_leases!` + `BulkEngine.resume!` + DLQ |
| US-010 | Enviar imagens e datasheets pela CLI | 13 | `avalia media validate/upload/attach` + `MediaEngine` |
| US-011 | Moderar avaliações com trilha de auditoria | 8 | Adapters `review.*` via `ReviewDecisionService` e `Reviews::WorkflowService` |
| US-012 | Criar e publicar artigos seguindo regras editoriais | 8 | `article.create_draft/update_content/publish/unpublish` com sanitização |
| US-013 | Administrar pipeline CRM | 8 | `chat_lead.*`, `creator_lead.*`, `sales_account.*`, `sales_opportunity.*`, `sales_task.*` |
| US-014 | Configurar workflows recorrentes | 13 | `avalia workflow` + `WorkflowEngine` (YAML + DAG) |
| US-015 | Configurar Cron Jobs com segurança | 8 | `avalia cron` + `CronScheduler` (lock distribuído + kill switch) |
| US-016 | Acompanhar agentes e jobs pelo Kanban | 8 | `MissionControlTask` (17 estados) + TUI Kanban + `avalia agents` |
| US-017 | Limitar custos e concorrência dos agentes | 8 | `MissionControlAgent` (`max_concurrency`, `budget_cents`, `daily_quota`) |
| US-018 | Recuperar alterações reversíveis | 13 | `MissionControlSnapshot` + `MissionControlCompensationPlan` + MFA |
| US-019 | Consultar métricas de saúde e incidentes | 8 | `avalia mission health/audit/parity` + `MissionControlObservabilityController` |
| US-020 | Utilizar CLI com segurança em staging e produção | 13 | Default-off flags, server RBAC, redação, TLS/origins fixas; staging/prod aguardam Gate F/G |

