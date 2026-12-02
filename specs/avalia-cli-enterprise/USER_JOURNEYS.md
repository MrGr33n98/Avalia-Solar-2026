# User Journeys E2E

## Journey 01 — Curadoria de Empresa
1. Operador abre `avalia mission open` e navega até `06 Companies` ou usa `avalia resource list companies`.
2. Cria tarefa em `companies` (`avalia mission task-create`) e atribui ao `jev-curator` (`avalia mission agent-assign`).
3. Agente consulta `agent-brief`, analisa dados e submete proposta JSON tipada (`agent-submit`).
4. Operador revisa proposta (`proposal-review`), gera diff (`plan-build`) e aplica com MFA (`plan-apply`).
5. Sistema grava `MissionControlExecution`, `MissionControlSnapshot`, `MissionControlAuditLog` e move tarefa para `done`.

## Journey 02 — Cadastro de Produtos / SEO em Massa
1. Operador valida arquivo local (`avalia bulk validate file.csv --format csv`).
2. Gera lote com deduplicação e diff (`avalia bulk preview file.csv --operation ...`).
3. Aprova lote pelo digest (`avalia bulk approve <id> --digest <sha256>`).
4. Executa em chunks (`avalia bulk execute <id>`); falhas isoladas vão para a Dead Letter Queue (`avalia mission failed` / `avalia mission retry`).

## Journey 03 — Moderação de Avaliações
1. Consulta fila via `avalia resource list reviews --q pending`.
2. Agente propõe `review.approve` ou `review.reject` com justificativa.
3. Operador aprova digest + MFA; backend delega a `ReviewDecisionService` (ou `Reviews::WorkflowService` para verificação).

## Journey 04 — SEO Recorrente (Workflow + Cron)
1. Operador cadastra workflow YAML (`avalia workflow create seo.yaml`) com passos `companies.audit` -> `mission.create_proposals`.
2. Agenda via `avalia cron create --name weekly-seo --cron "0 3 * * 1" --workflow-id 1`.
3. Tarefas de proposta aparecem no Kanban; nenhuma mutação é executada sem revisão e MFA.

## Journey 05 — Recuperação de Falha e Rollback
1. Operador inspeciona `avalia mission recovery` / `avalia mission failed`.
2. Reprocessa DLQ elegível (`avalia mission retry <dlq_id>`) ou gera plano compensatório (`avalia mission rollback-preview <exec_id>`).
3. Aprova e aplica rollback com MFA (`rollback-approve` -> `rollback-apply`), respeitando detecção de registro obsoleto (`stale_record_detected`) e bloqueio de efeitos externos irreversíveis.

## Journey 06 — Gestão de Agentes
1. Inicializa/registra agentes (`avalia agents list --seed` / `avalia agents register`).
2. Verifica runtimes (`avalia agents health`), quotas e custos (`avalia agents costs`, `avalia agents quotas`).
3. Pausa ou revoga agente imediatamente quando necessário (`avalia agents pause` / `avalia agents revoke`).

