# Task Engine — incremento 02

## Estado e escopo
API Rails de backlog persistente, protegida pelo controle administrativo existente e por MISSION_CONTROL_TASKS_ENABLED (desativado por padrão). Nenhuma credencial nova para agentes. Nenhum despacho, execução, aprovação ou acesso a shell. A restrição de banco admite apenas backlog nesta etapa, de modo que não haja falso estado de conclusão.

## Contrato e operação
- GET /api/v1/admin/mission_control_tasks: paginação, resumo sem descrição, execution_enabled=false.
- POST /api/v1/admin/mission_control_tasks: request_id UUID, título, área, prioridade, descrição opcional; criador determinado pelo servidor. Repetição do mesmo UUID pelo mesmo operador é idempotente; mudança de conteúdo retorna 409.
- CLI: avalia mission tasks; avalia mission task-create --request-id UUID --title "Auditar catálogo" --department products --priority p1.
- AVALIA_MISSION_OPERATOR_TOKEN deve ser utilizado somente em sessão isolada do operador; não compartilhar com agentes, logs ou arquivos versionados. Origens fixas, sem redirects/proxy. Não é uma credencial escopada para automação.

## Homologação
Executar migrations apenas em banco de teste/staging autorizado, regenerar schema.rb com Rails, rodar request specs e testes Python. O schema da base auditada estava em 2026_11_16_093000, anterior a migrations já presentes: não editar ou avançar manualmente a versão para esconder drift. Não ativar a flag antes de validar migrations, autenticação, CI, backup/rollback e capacidade.

## Próximos incrementos
1. Estado transacional, histórico imutável, leases, heartbeat, tentativas e cancelamento.
2. Identidades de agentes restritas por capacidade e API dedicada; não reutilizar operador admin.
3. Propostas e diff, vínculo com McpApprovalRequest e digest, revisão de identidade humana, execução idempotente e checagem de versões.
4. Kanban com tarefas persistentes em colunas, inspector, filtros e aprovações.
5. Adapters por domínio e auditor de paridade ação por ação.
6. Homologação Claude Code/Antigravity e implantação autorizada.
