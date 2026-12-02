# Incremento 05 — Human Review

## Entrega
Fila de propostas submetidas, revisão textual aceita/rejeitada, persistência do ator humano, motivo, versão e SHA-256. Uma decisão por atribuição, gravada sob locks task -> assignment. Propostas revogadas, com versão alterada, digest diferente ou enviadas há mais de 24 horas são recusadas. A janela de revisão é independente do TTL de credencial de agente. Histórico append-only na aplicação, não contra DBA.

## Operação
- `avalia mission proposal-queue`: fila paginada do operador.
- `avalia mission agent-show ID`: proposta e digest.
- `avalia mission proposal-review ID --decision accepted --version V --digest HASH --reason "Revisado"`: exige terminal interativo, reconsulta, mostra conteúdo e exige confirmação do hash completo; rejected também disponível.
- `avalia mission open`: nova aba Propostas; R consulta a fila.
- Sem opção --yes ou revisão pelo modo JSON. A confirmação TUI não é uma fronteira de segurança: o servidor autoriza por JWT admin e binding de versão/digest. Não compartilhar token de operador com agentes; MFA/step-up e vinculação à pessoa autorizada ainda são requisitos antes de operações de negócio.
- O agente não tem rota de revisão, autorização nem execução. Aceitar texto não autoriza comando, publicação ou mudança de estado do catálogo. execution_authorized e execution_enabled sempre false.

## Gate
Flags MISSION_CONTROL_TASKS_ENABLED, MISSION_CONTROL_AGENTS_ENABLED e MISSION_CONTROL_REVIEWS_ENABLED precisam ser explicitamente habilitadas em ambiente autorizado; todas default-off. Executar migrations e regenerar schema via Rails. Testar permissões, locks e concorrência, expiração, redaction e host isolation. Não habilitar produção. A fila reflete propostas de versão atual e não revisadas; não é prova de integridade do payload (verificada na decisão).

## Pendências
Plano tipado por domínio, dry-run/diff de registros reais, autorização de execução separada e com expiração, execução idempotente, auditoria de efeitos, UI de aprovação de negócio, reatribuição, orquestração e skills. Não reutilizar revisão textual como aprovação de execução. Avaliar reaproveitamento de McpApprovalRequest/serviços de domínio quando houver contrato operacional tipado.
